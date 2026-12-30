"use client";

import { useState } from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { sendFeedback } from "@/lib/website/feedback";

const button = "min-h-11 min-w-18 border border-foreground px-5 text-base transition-colors hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-4";

/** Vraagt of een artikel of antwoord hielp. */
export function Feedback({ kind, id, className }: { kind: "article" | "question"; id: string; className?: string }) {
  const [answer, setAnswer] = useState<boolean | null>(null);
  function send(helped: boolean) {
    setAnswer(helped);
    // De bezoeker heeft niets aan een foutmelding als het tellen niet lukt.
    void sendFeedback(kind, id, helped).catch(() => {});
  }
  return (
    <div role="group" aria-label="Heeft dit geholpen?" className={cn("flex min-h-11 flex-wrap items-center gap-x-5 gap-y-3 text-base", className)}>
      {answer === null && <><p>Heeft dit geholpen?</p><div className="flex gap-2"><button type="button" className={button} onClick={() => send(true)}>Ja</button><button type="button" className={button} onClick={() => send(false)}>Nee</button></div></>}
      <p role="status">{answer === true && "Fijn, bedankt voor je antwoord."}{answer === false && <>Jammer. <Link href="/hulp" className="underline underline-offset-4">Stel je vraag aan ons</Link>, dan helpen we je verder.</>}</p>
    </div>
  );
}
