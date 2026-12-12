import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment
} from "@firebase/rules-unit-testing";

let testEnv: RulesTestEnvironment;
let emulatorAvailable = false;

async function checkEmulator(): Promise<boolean> {
  try {
    const response = await fetch("http://127.0.0.1:9000/.json?shallow=true");
    return response.ok || response.status === 401;
  } catch {
    return false;
  }
}

beforeAll(async () => {
  emulatorAvailable = await checkEmulator();
  if (!emulatorAvailable) return;
  testEnv = await initializeTestEnvironment({
    projectId: "rules-test",
    database: {
      rules: readFileSync("firebase/database.rules.json", "utf8"),
      host: "127.0.0.1",
      port: 9000
    }
  });
});

beforeEach(async () => {
  if (emulatorAvailable) await testEnv.clearDatabase();
});

afterAll(async () => {
  if (emulatorAvailable) await testEnv.cleanup();
});

const ALICE = "alice-uid";
const BOB = "bob-uid";

const alice = () => testEnv.authenticatedContext(ALICE).database();
const bob = () => testEnv.authenticatedContext(BOB).database();
const anonymous = () => testEnv.unauthenticatedContext().database();
const staff = () =>
  testEnv
    .authenticatedContext("staff-uid", { admin: true, role: "administrator" })
    .database();

describe.runIf(emulatorAvailable)("Realtime Database security rules", () => {
  it("denies unauthenticated reads of user profiles", async () => {
    await assertFails(anonymous().ref("users/alice-uid").get());
  });

  it("allows a user to read and create their own profile", async () => {
    await assertSucceeds(
      alice().ref("users/alice-uid").set({ displayName: "Alice", email: "alice@example.com", accountStatus: "active" })
    );
    await assertSucceeds(alice().ref("users/alice-uid").get());
  });

  it("denies a user changing their own accountStatus", async () => {
    await testEnv.withSecurityRulesDisabled(async (env) => {
      await env.database().ref("users/alice-uid").set({
        displayName: "Alice",
        email: "alice@example.com",
        accountStatus: "active"
      });
    });
    await assertFails(alice().ref("users/alice-uid").update({ accountStatus: "active" }));
  });

  it("denies users reading other users' consent history", async () => {
    await assertFails(bob().ref("consents/alice-uid").get());
  });

  it("allows consent records to be created but never overwritten or deleted", async () => {
    await assertSucceeds(
      alice()
        .ref("consents/alice-uid/record1")
        .set({ category: "terms", status: "acknowledged", policyVersion: "1.0.0", at: 1 })
    );
    await assertFails(alice().ref("consents/alice-uid/record1").remove());
  });

  it("denies users writing their own security events", async () => {
    await assertFails(alice().ref("securityEvents/alice-uid/event1").set({ type: "login", at: 1 }));
  });

  it("denies users reading or writing lockout records", async () => {
    await assertFails(alice().ref("loginProtection/whatever").get());
    await assertFails(alice().ref("loginProtection/whatever").set({ count: 0 }));
  });

  it("lets anyone read a published project but not a draft", async () => {
    await testEnv.withSecurityRulesDisabled(async (env) => {
      await env.database().ref("projects/published").set({ title: "Live", slug: "live", status: "published" });
      await env.database().ref("projects/draft").set({ title: "Hidden", slug: "hidden", status: "draft" });
    });
    await assertSucceeds(anonymous().ref("projects/published").get());
    await assertFails(anonymous().ref("projects/draft").get());
  });

  it("denies unauthenticated writes to content", async () => {
    await assertFails(anonymous().ref("projects/new").set({ title: "X", slug: "x", status: "draft" }));
  });

  it("allows staff to write content and slug index", async () => {
    await assertSucceeds(
      staff().ref("projects/new").set({ title: "New", slug: "new", status: "published" })
    );
    await assertSucceeds(staff().ref("slugIndex/projects/new").set("new"));
  });

  it("prevents a user writing into another user's ticket conversation", async () => {
    await testEnv.withSecurityRulesDisabled(async (env) => {
      await env.database().ref("tickets/t1").set({ uid: ALICE, status: "open", priority: "low" });
    });
    await assertFails(
      bob()
        .ref("ticketMessages/t1/m1")
        .set({ uid: BOB, role: "user", body: "intrusion", at: 1 })
    );
    await assertSucceeds(
      alice()
        .ref("ticketMessages/t1/m1")
        .set({ uid: ALICE, role: "user", body: "message from owner", at: 1 })
    );
  });

  it("blocks users from reading internal ticket notes", async () => {
    await testEnv.withSecurityRulesDisabled(async (env) => {
      await env.database().ref("ticketNotes/t1/n1").set({ uid: "staff-uid", role: "internal", body: "note", at: 1 });
    });
    await assertFails(alice().ref("ticketNotes/t1").get());
    await assertSucceeds(staff().ref("ticketNotes/t1").get());
  });

  it("keeps client assignments isolated per client", async () => {
    await testEnv.withSecurityRulesDisabled(async (env) => {
      await env
        .database()
        .ref("clientAssignments/a1")
        .set({ clientUid: ALICE, projectId: "p1", title: "Site", status: "active" });
    });
    await assertSucceeds(alice().ref("clientAssignments/a1").get());
    await assertFails(bob().ref("clientAssignments/a1").get());
  });

  it("prevents users promoting themselves by writing role data", async () => {
    await assertFails(alice().ref("users/alice-uid").set({ displayName: "A", email: "a@b.co", role: "owner" }));
    await assertFails(alice().ref("adminAuditLogs/x").set({ actorUid: ALICE, action: "self-promote" }));
  });

  it("allows a user to create their own ticket with status open", async () => {
    await assertSucceeds(
      alice()
        .ref("tickets/t-create")
        .set({
          ticketId: "t-create",
          uid: ALICE,
          email: "alice@example.com",
          category: "technical",
          subject: "Login issue",
          description: "I cannot sign in.",
          priority: "low",
          status: "open",
          createdAt: 1,
          updatedAt: 1
        })
    );
  });

  it("denies a user creating a ticket owned by another uid", async () => {
    await assertFails(
      bob()
        .ref("tickets/t-forge")
        .set({
          ticketId: "t-forge",
          uid: ALICE,
          email: "alice@example.com",
          category: "technical",
          subject: "Spoofed ticket",
          description: "Written by bob but owned by alice.",
          priority: "low",
          status: "open",
          createdAt: 1,
          updatedAt: 1
        })
    );
  });

  it("denies users changing ticket status or priority after creation, allows staff", async () => {
    await testEnv.withSecurityRulesDisabled(async (env) => {
      await env
        .database()
        .ref("tickets/t-status")
        .set({ uid: ALICE, email: "alice@example.com", status: "open", priority: "low", subject: "S" });
    });
    await assertFails(alice().ref("tickets/t-status").update({ status: "closed" }));
    await assertFails(alice().ref("tickets/t-status").update({ priority: "high" }));
    await assertFails(alice().ref("tickets/t-status").update({ uid: BOB }));
    await assertSucceeds(staff().ref("tickets/t-status").update({ status: "in-progress", priority: "high" }));
  });

  it("allows the ticket owner and staff to create messages, denies updates and other users", async () => {
    await testEnv.withSecurityRulesDisabled(async (env) => {
      await env.database().ref("tickets/t-msg").set({ uid: ALICE, status: "open", priority: "low" });
    });
    await assertSucceeds(
      alice().ref("ticketMessages/t-msg/m1").set({ uid: ALICE, role: "user", body: "owner reply", at: 1 })
    );
    await assertFails(
      bob()
        .ref("ticketMessages/t-msg/m2")
        .set({ uid: BOB, role: "user", body: "intruder reply", at: 1 })
    );
    await assertSucceeds(staff().ref("ticketMessages/t-msg/m3").set({ uid: "staff-uid", role: "admin", body: "staff reply", at: 1 }));
    await assertFails(alice().ref("ticketMessages/t-msg/m1").update({ body: "edited" }));
    await assertFails(alice().ref("ticketMessages/t-msg/m1").remove());
  });

  it("denies all client writes to session records", async () => {
    await assertFails(
      alice()
        .ref("sessions/alice-uid/s1")
        .set({ sessionId: "s1", device: "Chrome", ip: "1.2.3.4", createdAt: 1, lastSeen: 1 })
    );
    await assertFails(alice().ref("sessions/alice-uid/s1").update({ lastSeen: 2 }));
    await assertFails(alice().ref("sessions/alice-uid/s1").remove());
  });

  it("denies suspended and pending-guardian-consent users access to their own protected data", async () => {
    await testEnv.withSecurityRulesDisabled(async (env) => {
      await env.database().ref("users/suspended-uid").set({ displayName: "S", email: "s@x.co", accountStatus: "suspended" });
      await env.database().ref("users/pending-uid").set({ displayName: "P", email: "p@x.co", accountStatus: "pending-guardian-consent" });
      await env.database().ref("sessions/suspended-uid/s1").set({ sessionId: "s1", createdAt: 1 });
      await env.database().ref("securityEvents/suspended-uid/e1").set({ type: "login", at: 1 });
      await env.database().ref("consents/suspended-uid/c1").set({ category: "terms", status: "acknowledged", policyVersion: "1", at: 1 });
      await env.database().ref("tickets/t-owner-pending").set({ uid: "pending-uid", status: "open", priority: "low" });
    });
    const suspended = () => testEnv.authenticatedContext("suspended-uid").database();
    const pending = () => testEnv.authenticatedContext("pending-uid").database();

    await assertFails(suspended().ref("sessions/suspended-uid").get());
    await assertFails(suspended().ref("securityEvents/suspended-uid").get());
    await assertFails(suspended().ref("consents/suspended-uid").get());
    await assertFails(suspended().ref("consents/suspended-uid/c2").set({ category: "terms", status: "acknowledged", policyVersion: "1" }));
    await assertFails(suspended().ref("tickets/t-new-suspended").set({ uid: "suspended-uid", email: "s@x.co", status: "open", priority: "low", subject: "S" }));
    await assertFails(pending().ref("tickets/t-new-pending").set({ uid: "pending-uid", email: "p@x.co", status: "open", priority: "low", subject: "S" }));
    await assertFails(pending().ref("ticketMessages/t-owner-pending/m1").set({ uid: "pending-uid", role: "user", body: "hello", at: 1 }));

    await assertSucceeds(staff().ref("users/suspended-uid").get());
    await assertSucceeds(staff().ref("tickets/t-owner-pending").get());
  });

  it("denies client writes to adminAuditLogs and setupState, allows admin to read setupState", async () => {
    await testEnv.withSecurityRulesDisabled(async (env) => {
      await env.database().ref("setupState/owner").set({ email: "owner@example.com", provisionedAt: 1 });
    });
    await assertFails(alice().ref("adminAuditLogs/forged").set({ actorUid: ALICE, action: "user.role" }));
    await assertFails(staff().ref("adminAuditLogs/forged").set({ actorUid: "staff-uid", action: "user.role" }));
    await assertFails(alice().ref("setupState/owner").set({ email: "attacker@example.com" }));
    await assertFails(alice().ref("setupState/owner").remove());
    await assertFails(staff().ref("setupState/owner").set({ email: "staff@example.com" }));
    await assertSucceeds(staff().ref("setupState/owner").get());
    await assertFails(alice().ref("setupState/owner").get());
  });
});
