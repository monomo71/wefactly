"use client";

import { FormSection, SwitchField, TextField } from "@/components/template/form";
import { SettingsForm } from "@/components/template/settings-form";
import type { SearchSettings } from "@/lib/website/addresses";

import { saveSearchEngines } from "../findability-actions";

export function SearchEnginesForm({ settings, sitemapUrl }: { settings: SearchSettings; sitemapUrl: string }) {
  return (
    <SettingsForm title="Zoekmachines" description="Google, Bing en AI" canEdit action={saveSearchEngines}>
      {(errors) => (
        <>
          <FormSection title="Aanmelden">
            <TextField name="googleCode" label="Code van Google" defaultValue={settings.googleCode} description="Maak een account bij Google Search Console, kies HTML-tag en plak de hele regel hier." error={errors.googleCode} />
            <TextField name="bingCode" label="Code van Bing" defaultValue={settings.bingCode} description="Bij Bing Webmaster Tools. Kies HTML Meta Tag en plak de hele regel hier." error={errors.bingCode} />
            <TextField name="sitemap" label="Lijst met alle pagina's" wide readOnly value={sitemapUrl} description="Geef dit adres op bij Google en Bing als sitemap. De lijst werkt zichzelf bij." />
          </FormSection>
          <FormSection title="AI">
            <SwitchField name="allowsAiTraining" label="AI-modellen mogen leren van de website" description="Zo kunnen ChatGPT, Claude en andere weFactly beter kennen. Ook als dit uit staat, kunnen AI-zoekmachines de website vinden en ernaar verwijzen." defaultChecked={settings.allowsAiTraining} />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}
