"use client";

import { useId } from "react";

import { Field, FieldDescription, FieldError, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  defaultValue?: string;
  disabled?: boolean;
};

export function SelectField({ name, label, required, description, error, wide, options, defaultValue, disabled }: SelectFieldProps) {
  const { control, wrap } = useFieldShell({ label, required, description, error, wide });
  return wrap(
    <Select name={name} items={options} defaultValue={defaultValue} disabled={disabled}>
      <SelectTrigger {...control} className="w-full">
        <SelectValue placeholder="Maak een keuze" />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>,
  );
}
