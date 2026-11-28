import { isLead, normalizeRole, ROLES, type Role } from "./roles";

/** Rows that still count as Lead, including the older teacher and admin words. */
export const STORED_LEAD_ROLES = ["lead", "teacher", "admin"] as const;

export type PromoteReason = "forbidden" | "self" | "last_lead" | "same" | "invalid";

export type PromoteDecision =
  | { ok: true; role: Role }
  | { ok: false; reason: PromoteReason };

export function decidePromotion(input: {
  actorRole: string;
  actorId: string;
  targetId: string;
  targetRole: string;
  nextRole: string;
  leadCount: number;
}): PromoteDecision {
  if (!isLead(input.actorRole)) return { ok: false, reason: "forbidden" };
  const next = input.nextRole.trim().toLowerCase();
  if (!(ROLES as readonly string[]).includes(next)) return { ok: false, reason: "invalid" };
  const role = next as Role;
  if (input.actorId === input.targetId) return { ok: false, reason: "self" };
  if (normalizeRole(input.targetRole) === role) return { ok: false, reason: "same" };
  if (normalizeRole(input.targetRole) === "lead" && role !== "lead" && input.leadCount <= 1) {
    return { ok: false, reason: "last_lead" };
  }
  return { ok: true, role };
}

export type RoleChoice = {
  role: Role;
  label: string;
  confirm: boolean;
  warning: string;
};

/** Buttons a Lead can show. The current role is left off. Demotions ask first. */
export function roleChoices(currentRole: string): RoleChoice[] {
  const current = normalizeRole(currentRole);
  const leavingLead = current === "lead";
  const choices: RoleChoice[] = [
    {
      role: "mentor",
      label: "Make Mentor",
      confirm: leavingLead,
      warning: "They will do one-on-ones. They will not be able to change roles.",
    },
    {
      role: "instructor",
      label: "Make Instructor",
      confirm: leavingLead,
      warning: "They will teach classes. They will not be able to change roles.",
    },
    {
      role: "lead",
      label: "Make Lead",
      confirm: false,
      warning: "",
    },
    {
      role: "student",
      label: "Make Student",
      confirm: true,
      warning: "They will lose the staff view and land on Programs after login.",
    },
  ];
  return choices.filter((choice) => choice.role !== current);
}
