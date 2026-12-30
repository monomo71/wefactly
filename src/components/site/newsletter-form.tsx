"use client";

import { useId, useState, useTransition } from "react";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { subscribe, type SubscribeResult } from "@/lib/newsletter-actions";
import { CONSENT_TEXT } from "@/lib/newsletter-rules";

/** Aanmelden voor de nieuwsbrief. Daarna volgt een mail met een link om te bevestigen. */
export function NewsletterForm({ className }: { className?: string }) {
  const id = useId();
  const page = usePathname();
  const [result, setResult] = useState<SubscribeResult | null>(null);
  const [pending, startTransition] = useTransition();

  function send(data: FormData) {
    data.set("page", page);
    startTransition(async () => setResult(await subscribe(data).catch(() => ({ ok: false as const, message: "Dat lukt nu niet. Probeer het later opnieuw." }))));
  }

  if (result?.ok) {
    return (
      <div role="status" className={cn("border-l-4 border-[#ff2f74] py-1 pl-5", className)}>
        <p className="text-lg font-medium">Kijk in je mail</p>
        <p className="mt-1 text-muted-foreground">We hebben je een link gestuurd. Klik erop, dan ben je aangemeld. Niets gezien? Kijk ook bij ongewenste mail.</p>
      </div>
    );
  }
  return (
    <form noValidate className={className} onSubmit={(event) => { event.preventDefault(); send(new FormData(event.currentTarget)); }}>
      <label htmlFor={id} className="text-[0.9375rem] font-medium">E-mailadres</label>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:gap-0">
        <input id={id} name="email" type="email" autoComplete="email" required aria-invalid={result ? true : undefined} aria-describedby={`${id}-uitleg`} className="h-13 min-w-0 flex-1 border border-foreground bg-background px-5 text-base outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring" />
        <button type="submit" disabled={pending} className="h-13 border border-foreground bg-foreground px-7 text-base font-medium text-background outline-offset-4 transition-colors hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60">{pending ? "Bezig..." : "Aanmelden"}</button>
      </div>
      {/* Voor robots die alles invullen. Mensen zien dit veld niet. */}
      <div aria-hidden className="absolute -left-[9999px]"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <div id={`${id}-uitleg`} className="mt-3 text-sm text-muted-foreground">
        <p role="alert" className="text-foreground empty:hidden">{result && !result.ok && result.message}</p>
        <p>{CONSENT_TEXT}</p>
      </div>
    </form>
  );
}
