export type AssignableRole = "owner" | "administrator" | "support" | "content" | "none";

export interface RoleDecision {
  allowed: boolean;
  code: string;
  message: string;
}

export function canAssignRole(input: {
  callerRole: string | null;
  callerUid: string;
  targetUid: string;
  targetCurrentRole: string | null;
  newRole: AssignableRole;
}): RoleDecision {
  const { callerRole, callerUid, targetUid, targetCurrentRole, newRole } = input;
  const isOwnerCaller = callerRole === "owner";
  const targetIsOwner = targetCurrentRole === "owner";

  if (targetIsOwner && !isOwnerCaller) {
    return {
      allowed: false,
      code: "owner-only",
      message: "Only an owner can change the role of an existing owner."
    };
  }
  if (newRole === "owner" && !isOwnerCaller) {
    return {
      allowed: false,
      code: "owner-only",
      message: "Only an owner can grant, revoke or transfer the owner role."
    };
  }
  if (callerUid === targetUid && newRole !== "owner") {
    return {
      allowed: false,
      code: "self-demotion-guard",
      message: "Use a second owner account before changing your own role."
    };
  }
  return { allowed: true, code: "ok", message: "" };
}
