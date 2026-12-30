import type { Tone } from "@/components/template/status-pill";

/** Soorten en statussen van tickets, voor het bedrijf en voor Beheer. */

export const ticketKinds = {
  question: { label: "Vraag", tone: "blue" },
  problem: { label: "Probleem", tone: "red" },
  idea: { label: "Idee", tone: "purple" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type TicketKind = keyof typeof ticketKinds;

export const ticketStatuses = {
  new: { label: "Nieuw", tone: "blue" },
  open: { label: "In behandeling", tone: "amber" },
  waiting: { label: "Wacht op klant", tone: "purple" },
  solved: { label: "Opgelost", tone: "green" },
  review: { label: "Bekijken", tone: "blue" },
  planned: { label: "Gepland", tone: "amber" },
  done: { label: "Gemaakt", tone: "green" },
  declined: { label: "Niet", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type TicketStatus = keyof typeof ticketStatuses;

const customerLabels: Partial<Record<TicketStatus, string>> = { new: "Verstuurd", waiting: "Wacht op jou", review: "Wordt bekeken", declined: "Doen we niet" };
/** Hoe het bedrijf zelf de status leest. */
export const customerStatusLabel = (status: TicketStatus) => customerLabels[status] ?? ticketStatuses[status].label;

export const statusesOf = (kind: TicketKind): TicketStatus[] => (kind === "idea" ? ["review", "planned", "done", "declined"] : ["new", "open", "waiting", "solved"]);
export const firstStatus = (kind: TicketKind): TicketStatus => (kind === "idea" ? "review" : "new");
export const isFinished = (status: TicketStatus) => status === "solved" || status === "done" || status === "declined";

/** De status na een bericht van de beheerder, als die zelf niets kiest. */
export function nextStatus(kind: TicketKind, current: TicketStatus, hasReply: boolean): TicketStatus {
  if (kind === "idea") return statusesOf("idea").includes(current) ? current : "review";
  if (hasReply) return "waiting";
  return current === "new" || !statusesOf(kind).includes(current) ? "open" : current;
}
