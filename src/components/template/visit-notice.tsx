"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Notice } from "@/components/template/notice";
import { Button } from "@/components/ui/button";
import { stopVisit } from "@/lib/visit-actions";

const CHECK_MS = 15_000;

/** Ververst de pagina zodra een beheerder van weFactly bij het bedrijf inlogt of stopt. */
export function VisitWatch({ current }: { current: string | null }) {
  const router = useRouter();
  useEffect(() => {
    let active = true;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/bezoek");
        // Na uitloggen, of als de tijd voorbij is, komt hier een andere pagina terug.
        const id = response.redirected ? undefined : ((await response.json()) as { id: string | null }).id;
        if (active && id !== current) router.refresh();
      } catch {
        // Geen verbinding: de volgende keer opnieuw.
      }
    };
    const timer = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [current, router]);
  return null;
}

/** Wat de beheerder zelf ziet tijdens het meekijken. */
export function VisitorNotice({ organizationName, canEdit, untilLabel }: { organizationName: string; canEdit: boolean; untilLabel: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Notice
      title={`Je bent als beheerder ingelogd bij ${organizationName}`}
      action={<Button size="sm" disabled={pending} onClick={() => startTransition(() => stopVisit())}>Stoppen</Button>}
    >
      {`${canEdit ? "Let op: wat je wijzigt of verstuurt is echt." : "Je kunt alles bekijken, maar niets wijzigen of versturen."} Het bedrijf ziet dat je bent ingelogd. Dit stopt vanzelf om ${untilLabel}.`}
    </Notice>
  );
}
