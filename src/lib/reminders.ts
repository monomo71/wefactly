import { addDays } from "@/lib/dates";
import { type Due, type DueTerm, roundEuros } from "@/lib/invoice";

/** De regels voor herinneringen en aanmaningen, zonder database. Zo rekenen de pagina, de mail en de automaat hetzelfde. */

export const reminderSteps = ["reminder1", "reminder2", "notice1", "notice2", "collection"] as const;
export type ReminderStep = (typeof reminderSteps)[number];
/** Ter incasso gaat altijd met de hand. */
export type TimedStep = Exclude<ReminderStep, "collection">;
export const reminderLabels: Record<ReminderStep, string> = {
  reminder1: "1e herinnering",
  reminder2: "2e herinnering",
  notice1: "1e aanmaning",
  notice2: "Laatste aanmaning",
  collection: "Ter incasso",
};

export type CustomerKind = "business" | "consumer";
export type ReminderSettings = {
  automatic: boolean;
  sendHour: number;
  reminder1Days: number | null;
  reminder2Days: number | null;
  notice1Days: number | null;
  notice2Days: number | null;
  reminder2Costs: number;
  notice1Costs: number;
  notice2Costs: number;
  quotesAutomatic: boolean;
  quoteDaysBefore: number;
};
export const defaultReminderSettings: ReminderSettings = {
  automatic: false,
  sendHour: 9,
  reminder1Days: 3,
  reminder2Days: 10,
  notice1Days: 17,
  notice2Days: 31,
  reminder2Costs: 0,
  notice1Costs: 0,
  notice2Costs: 0,
  quotesAutomatic: false,
  quoteDaysBefore: 3,
};

export type SentReminder = { term: DueTerm; step: ReminderStep; sentOn: string; channel: "mail" | "other" };

/** Betaaltijd die in een herinnering wordt gegeven. De laatste aanmaning heeft wettelijk 14 dagen nodig. */
export const payWithinDays: Record<ReminderStep, number> = { reminder1: 7, reminder2: 7, notice1: 7, notice2: 14, collection: 3 };
/** 14 dagen vanaf de dag na ontvangst, met een dag speling. */
export const COLLECTION_WAIT_DAYS = 16;

const daysOf = (settings: ReminderSettings, step: TimedStep) => settings[`${step}Days`];
const rank = (step: ReminderStep) => reminderSteps.indexOf(step);

/** De verst gezette stap voor deze termijn. */
export function lastReminder<Item extends SentReminder>(history: Item[], term: DueTerm): Item | null {
  return history
    .filter((item) => item.term === term)
    .reduce<Item | null>((last, item) => (!last || rank(item.step) > rank(last.step) || (item.step === last.step && item.sentOn > last.sentOn) ? item : last), null);
}

/**
 * De volgende stap en vanaf welke dag die mag. Er gaat altijd één stap tegelijk, met genoeg tijd ertussen:
 * een factuur die al maanden openstaat begint dus ook met de eerste herinnering.
 */
export function getNextStep(due: Due, history: SentReminder[], settings: ReminderSettings): { step: ReminderStep; from: string } | null {
  const last = lastReminder(history, due.term);
  if (last?.step === "collection") return null;
  const next = reminderSteps.find((step): step is TimedStep => step !== "collection" && daysOf(settings, step) !== null && (!last || rank(step) > rank(last.step)));
  if (!next) return last && { step: "collection", from: addDays(last.sentOn, COLLECTION_WAIT_DAYS) };
  const days = daysOf(settings, next) ?? 0;
  const planned = addDays(due.dueDate, days);
  if (!last) return { step: next, from: planned };
  const gap = Math.max(1, days - (daysOf(settings, last.step as TimedStep) ?? 0));
  const earliest = addDays(last.sentOn, Math.min(gap, 60));
  return { step: next, from: planned > earliest ? planned : earliest };
}

export type Advice = "remind" | "notice" | "collect" | "call" | "wait" | "collection";
export const adviceLabels: Record<Advice, string> = {
  remind: "Herinneren",
  notice: "Aanmanen",
  collect: "Ter incasso geven",
  call: "Bellen",
  wait: "Afwachten",
  collection: "Ligt bij incasso",
};

export function getAdvice(due: Due, history: SentReminder[], settings: ReminderSettings, today: string): Advice {
  const last = lastReminder(history, due.term);
  if (last?.step === "collection") return "collection";
  const next = getNextStep(due, history, settings);
  if (next && next.from <= today) return next.step === "collection" ? "collect" : next.step.startsWith("notice") ? "notice" : "remind";
  // Twee herinneringen zonder resultaat: een telefoontje werkt dan vaak beter dan wachten.
  return last && rank(last.step) >= rank("reminder2") ? "call" : "wait";
}

/** Wettelijke incassokosten over een hoofdsom, zonder btw (Besluit vergoeding voor buitengerechtelijke incassokosten). */
export function legalCollectionCosts(amount: number) {
  const tiers: [size: number, rate: number][] = [[2_500, 0.15], [2_500, 0.1], [5_000, 0.05], [190_000, 0.01], [Infinity, 0.005]];
  let rest = amount;
  let costs = 0;
  for (const [size, rate] of tiers) {
    costs += Math.min(rest, size) * rate;
    rest = Math.max(0, rest - size);
  }
  return roundEuros(Math.min(6_775, Math.max(40, costs)));
}

/**
 * Hoeveel kosten er bij deze stap bij mogen. Een particulier betaalt nooit herinnerings- of aanmaningskosten, en incassokosten
 * pas als de laatste aanmaning is gemaild en de 14 dagen voorbij zijn. Null betekent: geen wettelijke grens.
 */
export function maxCosts(kind: CustomerKind, step: ReminderStep, due: Due, history: SentReminder[], today: string): number | null {
  if (kind === "business") return null;
  if (step !== "collection") return 0;
  const isWarned = history.some((item) => item.term === due.term && item.step === "notice2" && item.channel === "mail" && addDays(item.sentOn, COLLECTION_WAIT_DAYS) <= today);
  return isWarned ? legalCollectionCosts(due.amount) : 0;
}

/** Voorstel voor de kosten, volgens de instellingen en nooit boven wat mag. */
export function suggestCosts(kind: CustomerKind, step: ReminderStep, due: Due, history: SentReminder[], settings: ReminderSettings, today: string) {
  const wanted = step === "collection" ? legalCollectionCosts(due.amount) : step === "reminder1" ? 0 : settings[`${step}Costs`];
  return Math.min(wanted, maxCosts(kind, step, due, history, today) ?? Infinity);
}
