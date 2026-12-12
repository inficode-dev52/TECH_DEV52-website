import type { TicketCategory, TicketPriority } from "../../types";

export const TICKET_CATEGORIES: { value: TicketCategory; label: string }[] = [
  { value: "technical", label: "Technical problem" },
  { value: "account", label: "Login or account issue" },
  { value: "bug", label: "Website bug" },
  { value: "feature", label: "Feature request" },
  { value: "project-enquiry", label: "Project enquiry" },
  { value: "privacy", label: "Privacy or data request" },
  { value: "general", label: "General question" }
];

export const TICKET_PRIORITIES: { value: TicketPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" }
];

export const TICKET_STATUS_LABELS: Record<string, string> = {
  open: "Open",
  "in-progress": "In Progress",
  "waiting-user": "Waiting for User",
  resolved: "Resolved",
  closed: "Closed"
};

export const TICKET_STATUS_TONES: Record<string, "neutral" | "success" | "warning" | "danger" | "info"> = {
  open: "info",
  "in-progress": "warning",
  "waiting-user": "neutral",
  resolved: "success",
  closed: "neutral"
};
