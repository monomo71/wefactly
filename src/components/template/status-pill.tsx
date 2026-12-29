import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-tone-neutral text-tone-neutral-foreground",
  blue: "bg-tone-blue text-tone-blue-foreground",
  green: "bg-tone-green text-tone-green-foreground",
  amber: "bg-tone-amber text-tone-amber-foreground",
  red: "bg-tone-red text-tone-red-foreground",
  purple: "bg-tone-purple text-tone-purple-foreground",
};
export type Tone = keyof typeof tones;

/** Status in een zachte kleur. De kleuren staan in globals.css. */
export function StatusPill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={cn("inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone])}>{children}</span>;
}
