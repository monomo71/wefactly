"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { ImageIcon, Trash2Icon, UploadIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { IMAGE_ERROR, IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/image-rules";

type ImageFieldProps = {
  /** Naam van het bestand in FormData. Bij verwijderen wordt `${name}Removed` meegestuurd. */
  name: string;
  label: string;
  /** Adres van de huidige afbeelding. */
  current?: string;
  error?: string;
  /** Er is iets anders gekozen, dus een eerdere melding van de server geldt niet meer. */
  onChange?: () => void;
};

export function ImageField({ name, label, current, error, onChange }: ImageFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string>();
  const [removed, setRemoved] = useState(false);
  const [localError, setLocalError] = useState<string>();
  const source = preview ?? (removed ? undefined : current);
  const message = localError ?? error;

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function choose(file: File | undefined) {
    if (!file) return;
    onChange?.();
    if (file.size > MAX_IMAGE_BYTES || !IMAGE_TYPES.split(",").includes(file.type)) {
      if (input.current) input.current.value = "";
      setPreview(undefined);
      setLocalError(IMAGE_ERROR);
      return;
    }
    setLocalError(undefined);
    setPreview(URL.createObjectURL(file));
  }

  function clear() {
    onChange?.();
    if (input.current) input.current.value = "";
    setPreview(undefined);
    setLocalError(undefined);
    setRemoved(true);
  }

  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <label htmlFor={id} className="type-label text-muted-foreground">{label}</label>
      <div className="flex items-center gap-6">
        <div className="relative flex size-32 shrink-0 items-center justify-center border bg-muted">
          {source ? (
            <Image src={source} alt="Voorbeeld van de afbeelding" fill unoptimized className="object-contain" />
          ) : (
            <ImageIcon aria-hidden className="size-6 text-muted-foreground" />
          )}
        </div>
        <div className="flex flex-col items-start gap-3">
          <input
            ref={input}
            id={id}
            name={name}
            type="file"
            accept={IMAGE_TYPES}
            className="sr-only"
            tabIndex={-1}
            aria-invalid={message ? true : undefined}
            aria-describedby={`${id}-melding`}
            onChange={(event) => choose(event.target.files?.[0])}
          />
          {removed && !preview && <input type="hidden" name={`${name}Removed`} value="on" />}
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
              <UploadIcon data-icon="inline-start" /> {source ? "Vervangen" : "Afbeelding kiezen"}
            </Button>
            {source && (
              <Button type="button" variant="ghost" size="sm" onClick={clear}>
                <Trash2Icon data-icon="inline-start" /> Verwijderen
              </Button>
            )}
          </div>
          {message ? (
            <FieldError id={`${id}-melding`}>{message}</FieldError>
          ) : (
            <p id={`${id}-melding`} className="text-xs text-muted-foreground">JPG, PNG of WebP, maximaal 10 MB.</p>
          )}
        </div>
      </div>
    </div>
  );
}
