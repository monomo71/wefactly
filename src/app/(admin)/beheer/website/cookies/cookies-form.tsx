"use client";

import { FormSection, TextField } from "@/components/template/form";
import { Notice } from "@/components/template/notice";
import { SettingsForm } from "@/components/template/settings-form";
import { inUse, type Trackers } from "@/lib/website/cookies";

import { saveCookies } from "../newsletter-actions";

export function CookiesForm({ trackers, hasPage }: { trackers: Trackers; hasPage: boolean }) {
  const isAsking = inUse(trackers).length > 0;
  return (
    <SettingsForm title="Cookies" description="Bezoekers en advertenties meten" canEdit action={saveCookies}>
      {(errors) => (
        <>
          <div className="mb-12">
            <Notice tone="neutral" title={isAsking ? "Bezoekers zien een cookiemelding" : "Er is geen cookiemelding nodig"}>
              {isAsking ? "Er laadt pas iets als iemand het toestaat. Zet je er een dienst bij, dan krijgt iedereen de vraag opnieuw." : "De website gebruikt nu geen cookies waarvoor je toestemming moet vragen. Vul je hieronder iets in, dan verschijnt de melding vanzelf."}
              {isAsking && !hasPage && " Publiceer ook de pagina Cookies, met uitleg per cookie."}
            </Notice>
          </div>
          <FormSection title="Statistieken">
            <TextField name="analytics" label="Google Analytics" placeholder="G-AB12CD34EF" defaultValue={trackers.analytics} description="Meet-ID van je website. Leeg is uit." error={errors.analytics} />
          </FormSection>
          <FormSection title="Marketing">
            <TextField name="ads" label="Google Ads" placeholder="AW-123456789" defaultValue={trackers.ads} description="Leeg is uit." error={errors.ads} />
            <TextField name="meta" label="Meta-pixel" placeholder="1234567890123456" defaultValue={trackers.meta} description="Voor Facebook en Instagram. Leeg is uit." error={errors.meta} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
