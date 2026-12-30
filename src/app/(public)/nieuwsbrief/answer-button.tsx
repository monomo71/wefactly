"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { confirmNewsletter, leaveNewsletter } from "@/lib/newsletter-actions";

/** Een knop, omdat mailprogramma's links soms zelf openen om ze te controleren. */
export function AnswerButton({ token, kind }: { token: string; kind: "confirm" | "leave" }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function answer() {
    startTransition(async () => {
      const isDone = await (kind === "confirm" ? confirmNewsletter(token) : leaveNewsletter(token)).catch(() => false);
      if (isDone) router.refresh();
      else toast.error("Dat lukt nu niet. Vernieuw de pagina en probeer het opnieuw.");
    });
  }
  return <Button disabled={pending} onClick={answer}>{pending ? "Bezig..." : kind === "confirm" ? "Ja, meld mij aan" : "Afmelden"}</Button>;
}
