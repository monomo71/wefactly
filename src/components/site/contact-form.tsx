"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";

import type { FormResult } from "@/lib/form-result";
import { cn } from "@/lib/utils";
import { sendContactMessage } from "@/lib/website/contact-actions";

export type ContactFormProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; /** Er is een mailadres en weFactly kan mailen. */ isOpen: boolean; hasPrivacy: boolean };

const control = "mt-3 w-full border border-foreground bg-background px-5 text-base outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring";

/** Contactformulier. Het bericht komt per mail bij het adres uit de bedrijfsgegevens. */
export function ContactForm({ anchor, title, text, isOpen, hasPrivacy }: ContactFormProps) {
  const [result, setResult] = useState<FormResult | null>(null);
  const [pending, startTransition] = useTransition();
  if (!isOpen) return null;

  const errors = result && !result.ok ? (result.errors ?? {}) : {};
  const send = (data: FormData) => startTransition(async () => setResult(await sendContactMessage(data).catch(() => ({ ok: false as const, message: "Dat lukt nu niet. Probeer het later opnieuw." }))));

  return (
    <section id={anchor || undefined} className="site-section bg-muted">
      <div className="site-shell grid items-start gap-x-16 gap-y-10 lg:grid-cols-2">
        <div>
          <h2 className="site-heading">{title}</h2>
          <p className="site-lead mt-6 max-w-[32rem] text-muted-foreground">{text}</p>
        </div>
        {result?.ok ? (
          <div role="status" className="border-l-4 border-[#ff2f74] py-1 pl-5">
            <p className="text-lg font-medium">Je bericht is verstuurd</p>
            <p className="mt-1 text-muted-foreground">Bedankt. We antwoorden per mail.</p>
          </div>
        ) : (
          <form noValidate className="flex flex-col gap-7" onSubmit={(event) => { event.preventDefault(); send(new FormData(event.currentTarget)); }}>
            <Field label="Je naam" error={errors.name}>{(props) => <input {...props} name="name" autoComplete="name" className={cn(control, "h-13")} />}</Field>
            <Field label="Je e-mailadres" error={errors.email}>{(props) => <input {...props} name="email" type="email" autoComplete="email" className={cn(control, "h-13")} />}</Field>
            <Field label="Je bericht" error={errors.message}>{(props) => <textarea {...props} name="message" rows={7} maxLength={5000} className={cn(control, "block resize-y py-4 leading-relaxed")} />}</Field>
            {/* Voor robots die alles invullen. Mensen zien dit veld niet. */}
            <div aria-hidden className="absolute -left-[9999px]"><input name="website" tabIndex={-1} autoComplete="off" /></div>
            <div>
              <p role="alert" className="mb-4 font-medium empty:hidden">{result && !result.ok && (result.message ?? "Controleer wat je hebt ingevuld.")}</p>
              <button type="submit" disabled={pending} className="h-13 w-full border border-foreground bg-foreground px-7 text-base font-medium text-background outline-offset-4 transition-colors hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60 sm:w-auto">{pending ? "Bezig..." : "Versturen"}</button>
              <p className="mt-4 text-sm text-muted-foreground">We gebruiken je gegevens alleen om te antwoorden.{hasPrivacy && <> Lees de <Link href="/privacy" className="text-foreground underline underline-offset-4">privacyverklaring</Link>.</>}</p>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

type ControlProps = { id: string; required: true; "aria-invalid": true | undefined; "aria-describedby": string | undefined };

function Field({ label, error, children }: { label: string; error?: string; children: (props: ControlProps) => React.ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-[0.9375rem] font-medium">{label}</label>
      {children({ id, required: true, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-fout` : undefined })}
      {error && <p id={`${id}-fout`} className="mt-2 text-sm font-medium text-[#b3123f]">{error}</p>}
    </div>
  );
}
