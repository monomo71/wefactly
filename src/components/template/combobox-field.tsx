"use client";

import { useId } from "react";

import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { InputGroupAddon } from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

export type ComboboxOption = { value: string; label: string };

type ComboboxFieldProps = {
  label: string;
  options: ComboboxOption[];
  /** Leeg betekent: niets gekozen. */
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  description?: string;
  error?: string;
  wide?: boolean;
};

/** Keuzelijst waarin je kunt zoeken, voor lange lijsten zoals klanten en producten. */
export function ComboboxField({ label, options, value, onValueChange, placeholder, required, disabled, description, error, wide }: ComboboxFieldProps) {
  const id = useId();
  const messageId = `${id}-melding`;

  return (
    <Field data-invalid={error ? true : undefined} className={cn("gap-1", wide && "sm:col-span-2")}>
      <FieldLabel htmlFor={id} className="type-label text-muted-foreground">
        {label}
        {required && <span aria-hidden>*</span>}
      </FieldLabel>
      <Combobox
        items={options}
        value={options.find((option) => option.value === value) ?? null}
        onValueChange={(option: ComboboxOption | null) => onValueChange(option?.value ?? "")}
        disabled={disabled}
        limit={50}
        autoHighlight
      >
        <ComboboxInput
          id={id}
          className="w-full"
          placeholder={placeholder}
          disabled={disabled}
          showTrigger={false}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || description ? messageId : undefined}
        >
          <InputGroupAddon align="inline-end">
            <ComboboxTrigger aria-label={`${label}: toon lijst`} disabled={disabled} />
          </InputGroupAddon>
        </ComboboxInput>
        <ComboboxContent>
          <ComboboxEmpty>Niets gevonden.</ComboboxEmpty>
          <ComboboxList>
            {(option: ComboboxOption) => (
              <ComboboxItem key={option.value} value={option}>{option.label}</ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {error ? (
        <FieldError id={messageId}>{error}</FieldError>
      ) : (
        description && <FieldDescription id={messageId} className="text-xs">{description}</FieldDescription>
      )}
    </Field>
  );
}
