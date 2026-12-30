"use client";

import { FormSection, SwitchField } from "@/components/template/form";
import { Notice } from "@/components/template/notice";
import { SettingsForm } from "@/components/template/settings-form";
import { CONSENT_TEXT } from "@/lib/newsletter-rules";

import { saveNewsletter } from "./actions";

export function NewsletterSettings({ email, status }: { email: string; status: "active" | "waiting" | "none" }) {
  return (
    <SettingsForm title="Nieuwsbrief" description="Alleen voor jou, niet voor je collega's" canEdit action={saveNewsletter}>
      {() => (
        <>
          {status === "waiting" && <div className="mb-12"><Notice tone="neutral" title="Kijk in je mail">{`We hebben een link gestuurd naar ${email}. Klik erop, dan ben je aangemeld.`}</Notice></div>}
          <FormSection title={email}>
            <SwitchField name="newsletter" label={CONSENT_TEXT} description="Mails over je account, je pakket en je facturen krijg je altijd." defaultChecked={status === "active"} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
