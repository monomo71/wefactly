"use client";

import { useId, useState } from "react";

import { Field, FieldDescription, FieldError, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** Blok met velden onder een kopje, in twee kolommen. */
export function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <FieldSet className="not-last:mb-12">
      <legend className="type-label mb-6 w-full border-b pb-3">{title}</legend>
      <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">{children}</div>
    </FieldSet>
  );
}

type FieldShellProps = {
  name: string;
  label: string;
  required?: boolean;
  description?: string;
  error?: string;
  /** Veld over beide kolommen. */
  wide?: boolean;
};

function useFieldShell({ label, required, description, error, wide }: Omit<FieldShellProps, "name">) {
  const id = useId();
  const messageId = `${id}-melding`;

  return {
    control: {
      id,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error || description ? messageId : undefined,
      "aria-required": required || undefined,
    },
    wrap: (control: React.ReactNode) => (
      <Field data-invalid={error ? true : undefined} className={cn("gap-1", wide && "sm:col-span-2")}>
        <FieldLabel htmlFor={id} className="type-label text-muted-foreground">
          {label}
          {required && <span aria-hidden>*</span>}
        </FieldLabel>
        {control}
        {error ? (
          <FieldError id={messageId}>{error}</FieldError>
        ) : (
          description && <FieldDescription id={messageId} className="text-xs">{description}</FieldDescription>
        )}
      </Field>
    ),
  };
}

type TextFieldProps = FieldShellProps & Omit<React.ComponentProps<"input">, "name" | "required" | "id">;

export function TextField({ name, label, required, description, error, wide, ...props }: TextFieldProps) {
  const { control, wrap } = useFieldShell({ label, required, description, error, wide });
  return wrap(<Input name={name} {...control} {...props} />);
}

type TextareaFieldProps = FieldShellProps & Omit<React.ComponentProps<"textarea">, "name" | "required" | "id">;

export function TextareaField({ name, label, required, description, error, wide = true, ...props }: TextareaFieldProps) {
  const { control, wrap } = useFieldShell({ label, required, description, error, wide });
  return wrap(<Textarea name={name} {...control} {...props} />);
}

type SelectFieldProps = FieldShellProps & {
  options: { value: string; label: string }[];
  /** Startwaarde. Gebruik `value` als de pagina de keuze zelf bijhoudt. */
  defaultValue?: string;
  value?: string;
  disabled?: boolean;
  onValueChange?: (value: string) => void;
};

export function SelectField({ name, label, required, description, error, wide, options, defaultValue, value, disabled, onValueChange }: SelectFieldProps) {
  // Na opslaan komt er een nieuwe startwaarde binnen; de keuzelijst heeft die keuze dan al.
  const [initialValue] = useState(defaultValue);
  const { control, wrap } = useFieldShell({ label, required, description, error, wide });
  return wrap(
    <Select name={name} items={options} defaultValue={initialValue} value={value} disabled={disabled} onValueChange={(next) => onValueChange?.(next ?? "")}>
      <SelectTrigger {...control} className="w-full">
        <SelectValue placeholder={options.find((option) => option.value === "")?.label ?? "Maak een keuze"} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>,
  );
}

type SwitchFieldProps = {
  name: string;
  label: string;
  description?: string;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
};

/** Aan/uit-schakelaar over de volle breedte. In FormData staat de naam alleen als hij aanstaat. */
export function SwitchField({ name, label, description, defaultChecked, onCheckedChange }: SwitchFieldProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-6 border-b pb-6 sm:col-span-2">
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {description && <p id={`${id}-uitleg`} className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <Switch id={id} name={name} defaultChecked={defaultChecked} onCheckedChange={onCheckedChange} aria-describedby={description ? `${id}-uitleg` : undefined} />
    </div>
  );
}

type ColorFieldProps = FieldShellProps & { value: string; onValueChange: (value: string) => void };

/** Kleur kiezen met het vakje, of de code van de huisstijl intypen. */
export function ColorField({ name, label, required, description, error, wide, value, onValueChange }: ColorFieldProps) {
  const { control, wrap } = useFieldShell({ label, required, description, error, wide });
  return wrap(
    <div className="flex items-center gap-3">
      <input
        type="color"
        aria-label={`${label} kiezen`}
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
        onChange={(event) => onValueChange(event.target.value)}
        className="size-9 shrink-0 cursor-pointer border bg-transparent p-1 focus-visible:outline-2 focus-visible:outline-offset-2"
      />
      <Input name={name} {...control} value={value} maxLength={7} spellCheck={false} autoComplete="off" onChange={(event) => onValueChange(event.target.value)} />
    </div>,
  );
}
