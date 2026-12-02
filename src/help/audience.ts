/**
 * Who may read which guide (dependency-free: tests and the docs script use it).
 * Staff and administrators may read every guide: they help the people who call.
 */
import type { HelpAudience, HelpGuide } from "./types.ts";

/** App roles as in src/contexts/AuthContext (kept as strings so Node can load this file). */
export type HelpRole =
  | "farmer"
  | "lead_farmer"
  | "buyer"
  | "officer"
  | "extension_officer"
  | "county_officer"
  | "staff"
  | "admin"
  | "aggregation_manager"
  | "input_provider"
  | "transport_provider"
  | "unknown";

export function audiencesFor(role: HelpRole | null | undefined): Set<HelpAudience> {
  const set = new Set<HelpAudience>(["public"]);
  if (!role || role === "unknown") return set;
  set.add("everyone");
  switch (role) {
    case "farmer":
      set.add("farmer");
      break;
    case "lead_farmer":
      set.add("farmer");
      set.add("lead_farmer");
      break;
    case "buyer":
      set.add("buyer");
      break;
    case "aggregation_manager":
      set.add("centre");
      break;
    case "transport_provider":
      set.add("transporter");
      break;
    case "input_provider":
      set.add("input");
      break;
    case "officer":
    case "extension_officer":
    case "county_officer":
      set.add("officer");
      break;
    case "staff":
    case "admin":
      for (const a of ["farmer", "lead_farmer", "buyer", "centre", "transporter", "input", "officer", "staff", "admin"] as HelpAudience[]) set.add(a);
      break;
  }
  return set;
}

export function canRead(role: HelpRole | null | undefined, guide: HelpGuide): boolean {
  const mine = audiencesFor(role);
  return guide.audience.some((a) => mine.has(a));
}

export const isDeskRole = (role: HelpRole | null | undefined) => role === "staff" || role === "admin";

/** The audiences that make a guide "for my work" (what the help index shows first). */
export function ownAudiences(role: HelpRole | null | undefined): Set<HelpAudience> {
  if (role === "staff") return new Set(["staff", "everyone"]);
  if (role === "admin") return new Set(["staff", "admin", "everyone"]);
  return audiencesFor(role);
}

/** Groups staff and admins can switch between on the help index. */
export const GUIDE_GROUPS = ["mine", "farmer", "lead", "ussd", "buyer", "centre", "transporter", "input", "officer"] as const;
export type GuideGroup = (typeof GUIDE_GROUPS)[number];

export function inGroup(guide: HelpGuide, group: GuideGroup, role: HelpRole | null | undefined): boolean {
  switch (group) {
    case "mine": {
      const own = ownAudiences(role);
      return guide.audience.some((a) => own.has(a));
    }
    case "farmer":
      return guide.audience.includes("farmer") && guide.category !== "ussd";
    case "lead":
      return guide.audience.includes("lead_farmer");
    case "ussd":
      return guide.category === "ussd" || guide.id === "ussd-trouble";
    case "buyer":
      return guide.audience.includes("buyer");
    case "centre":
      return guide.audience.includes("centre");
    case "transporter":
      return guide.audience.includes("transporter");
    case "input":
      return guide.audience.includes("input");
    case "officer":
      return guide.audience.includes("officer");
  }
}

/** Suggested searches (help.suggestions.<key>) for a role. */
export function suggestionKey(role: HelpRole | null | undefined): string {
  switch (role) {
    case "farmer":
      return "farmer";
    case "lead_farmer":
      return "lead";
    case "buyer":
      return "buyer";
    case "aggregation_manager":
      return "centre";
    case "transport_provider":
      return "transporter";
    case "input_provider":
      return "input";
    case "officer":
    case "extension_officer":
    case "county_officer":
      return "officer";
    case "staff":
    case "admin":
      return "staff";
    default:
      return "public";
  }
}
