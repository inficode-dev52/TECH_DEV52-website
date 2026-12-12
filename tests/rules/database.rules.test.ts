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
});
