"use client";

import { useId, useRef, useState, useTransition } from "react";
import type { CustomField } from "@puckeditor/core";
import { FieldLabel } from "@puckeditor/core";

import { Button } from "@/components/ui/button";
import { IMAGE_ERROR, IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/image-rules";
import type { SitePicture } from "@/lib/website/shared";

import { loadImages, uploadImage } from "../../../../(admin)/beheer/website/actions";

const input = "w-full border bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

/** Adres van een link, met de eigen pagina's als voorstel. */
export function linkField(label: string, paths: string[]): CustomField<string> {
  return { type: "custom", label, render: ({ value, onChange }) => <LinkInput label={label} paths={paths} value={value ?? ""} onChange={onChange} /> };
}

function LinkInput({ label, paths, value, onChange }: { label: string; paths: string[]; value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <FieldLabel label={label}>
      <input list={id} value={value} onChange={(event) => onChange(event.target.value)} placeholder="/prijzen of https://" className={input} />
      <datalist id={id}>{[...paths, "/registreren", "/inloggen"].map((path) => <option key={path} value={path} />)}</datalist>
    </FieldLabel>
  );
}

/** Een afbeelding uploaden of er een kiezen die je eerder gebruikte. */
export function imageField(label: string): CustomField<SitePicture | null> {
  return { type: "custom", label, render: ({ value, onChange }) => <ImageInput label={label} value={value ?? null} onChange={onChange} /> };
}

type Stored = Awaited<ReturnType<typeof loadImages>>[number];

function ImageInput({ label, value, onChange }: { label: string; value: SitePicture | null; onChange: (value: SitePicture | null) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [stored, setStored] = useState<Stored[] | null>(null);
  const [pending, startTransition] = useTransition();

  function upload(chosen: File | undefined) {
    if (!chosen) return;
    if (chosen.size > MAX_IMAGE_BYTES || !IMAGE_TYPES.split(",").includes(chosen.type)) return setError(IMAGE_ERROR);
    setError(undefined);
    startTransition(async () => {
      const data = new FormData();
      data.set("image", chosen);
      const result = await uploadImage(data);
      if (result.ok) onChange({ ...result.image, alt: value?.alt ?? "" });
      else setError(result.message);
      if (file.current) file.current.value = "";
    });
  }

  return (
    <div className="flex flex-col gap-3 text-sm">
      <FieldLabel label={label} el="div">
        {/* eslint-disable-next-line @next/next/no-img-element -- klein voorbeeld in de editor */}
        {value && <img src={`/api/website/${value.id}`} alt="" className="max-h-40 w-full border bg-muted object-contain" />}
      </FieldLabel>
      <input ref={file} type="file" accept={IMAGE_TYPES} aria-label={`${label} uploaden`} className="sr-only" tabIndex={-1} onChange={(event) => upload(event.target.files?.[0])} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="xs" variant="outline" disabled={pending} onClick={() => file.current?.click()}>{pending ? "Bezig..." : "Uploaden"}</Button>
        <Button type="button" size="xs" variant="outline" disabled={pending} onClick={() => (stored ? setStored(null) : startTransition(async () => setStored(await loadImages())))}>Eerder gebruikt</Button>
        {value && <Button type="button" size="xs" variant="ghost" onClick={() => onChange(null)}>Weghalen</Button>}
      </div>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {stored && (
        <ul className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto">
          {stored.length === 0 && <li className="col-span-3 text-muted-foreground">Je hebt nog niets geüpload.</li>}
          {stored.map(({ id, name, width, height }) => (
            <li key={id}>
              <button type="button" aria-label={`Kies ${name}`} title={name} onClick={() => { onChange({ id, width, height, alt: value?.alt ?? "" }); setStored(null); }} className="block aspect-square w-full border bg-muted outline-offset-2 hover:border-foreground focus-visible:outline-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- klein voorbeeld in de editor */}
                <img src={`/api/website/${id}`} alt="" loading="lazy" className="size-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {value && (
        <FieldLabel label="Wat is er te zien?">
          <input value={value.alt} maxLength={200} onChange={(event) => onChange({ ...value, alt: event.target.value })} placeholder="Voor blinde bezoekers en Google" className={input} />
        </FieldLabel>
      )}
    </div>
  );
}
