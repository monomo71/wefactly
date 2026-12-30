"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormSection, SelectField, SwitchField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { ImageField } from "@/components/template/image-field";
import { SearchPreview, SharePreview } from "@/components/template/link-preview";
import type { FormResult } from "@/lib/form-result";
import { MAX_DESCRIPTION, MAX_TITLE, searchDescription, searchTitle } from "@/lib/website/search-result";
import { isFixedSlug, type Words } from "@/lib/website/shared";
import type { SitePageRow } from "@/lib/website/store";

import { savePageSettings } from "./actions";

export type Kind = "page" | "article" | "post";
export type SiteInfo = { words: Words; host: string };

/** Hoe een pagina, artikel of bericht in de teksten heet. */
export const nouns: Record<Kind, { one: string; many: string; new: string; this: string }> = {
  page: { one: "Pagina", many: "pagina's", new: "Nieuwe pagina", this: "Deze pagina" },
  article: { one: "Artikel", many: "artikelen", new: "Nieuw artikel", this: "Dit artikel" },
  post: { one: "Bericht", many: "berichten", new: "Nieuw bericht", this: "Dit bericht" },
};

type PanelProps = { open: boolean; onOpenChange: (open: boolean) => void; page?: SitePageRow; categories: { id: string; name: string }[]; site: SiteInfo };

/** Naam, adres en hoe een pagina in Google en bij delen staat. Geef een nieuwe `key` bij elke keer openen. */
export function PageSettingsPanel({ open, onOpenChange, page, categories, site }: PanelProps) {
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const [texts, setTexts] = useState({ title: page?.title ?? "", summary: page?.summary ?? "", seoTitle: page?.seoTitle ?? "", seoDescription: page?.seoDescription ?? "" });
  const errors = result.ok ? {} : (result.errors ?? {});
  const kind = (page?.kind ?? "page") as Kind;
  const isPage = kind === "page";
  const title = searchTitle(texts, site.words);
  const description = searchDescription(texts, site.words);
  const bind = (name: keyof typeof texts) => ({ name, value: texts[name], error: errors[name], onChange: (event: { target: { value: string } }) => setTexts((current) => ({ ...current, [name]: event.target.value })) });

  function save(data: FormData) {
    if (!page) return;
    startTransition(async () => {
      const next = await savePageSettings(page.id, data);
      setResult(next);
      if (!next.ok) return;
      toast.success("Opgeslagen");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel open={open} onOpenChange={onOpenChange} title="Instellingen" description={page?.title ?? ""} pending={pending} error={result.ok ? undefined : result.message} onSubmit={save}>
      {page && (
        <>
          <FormSection title={nouns[kind].one}>
            <TextField {...bind("title")} label={isPage ? "Naam" : "Titel"} required maxLength={100} />
            {(!isPage || !isFixedSlug(page.slug)) && <TextField name="slug" label="Adres" required defaultValue={page.slug} description="Verander je dit, dan stuurt het oude adres bezoekers door." error={errors.slug} />}
            {kind === "article" && <SelectField name="categoryId" label="Rubriek" options={[{ value: "", label: "Geen rubriek" }, ...categories.map(({ id, name }) => ({ value: id, label: name }))]} defaultValue={page.categoryId ?? ""} />}
            {kind === "post" && <TextField name="postedOn" label="Datum" type="date" defaultValue={page.postedOn ?? ""} description="Laat leeg voor de dag van publiceren." error={errors.postedOn} />}
            {kind === "post" && <TextField name="authorName" label="Geschreven door" maxLength={100} defaultValue={page.authorName} description="Mag leeg blijven." error={errors.authorName} />}
            {!isPage && <TextareaField {...bind("summary")} label="Samenvatting" maxLength={300} rows={3} description="Staat boven de tekst, in het overzicht en in Google." />}
          </FormSection>
          {kind === "post" && (
            <FormSection title="Omslag">
              <ImageField name="cover" label="Afbeelding" current={page.coverId ? `/api/website/${page.coverId}` : undefined} error={errors.cover} />
              <TextField name="coverAlt" label="Wat is er te zien?" wide maxLength={200} defaultValue={page.coverAlt ?? ""} description="Voor blinde bezoekers en Google." error={errors.coverAlt} />
            </FormSection>
          )}
          <FormSection title="In Google">
            <SearchPreview host={site.host} path={page.path} title={title} description={description} />
            <TextField {...bind("seoTitle")} label="Titel" wide maxLength={120} description={`${title.length} van ${MAX_TITLE} tekens. [prijs] en [gratis] worden vanzelf ingevuld.`} />
            <TextareaField {...bind("seoDescription")} label="Omschrijving" wide maxLength={300} rows={3} description={`${description.length} van ${MAX_DESCRIPTION} tekens.${isPage ? "" : " Laat leeg om de samenvatting te gebruiken."}`} />
            <SwitchField name="isHidden" label="Verbergen voor zoekmachines" description="Handig voor een landingspagina die alleen bij een advertentie hoort." defaultChecked={page.isHidden} />
          </FormSection>
          <FormSection title="Bij delen">
            <SharePreview host={site.host} image={page.sharePath} title={title} description={description} />
            <ImageField name="shareImage" label="Eigen afbeelding" current={page.shareImage ? `/api/website/${page.shareImage.id}` : undefined} error={errors.shareImage} />
            <TextField name="shareImageAlt" label="Wat is er te zien?" wide maxLength={200} defaultValue={page.shareImage?.alt ?? ""} description={`Zonder eigen afbeelding gebruikt weFactly ${kind === "post" ? "de omslag, of " : ""}een afbeelding met de titel. Het voorbeeld verandert na opslaan.`} />
          </FormSection>
        </>
      )}
    </FormPanel>
  );
}
