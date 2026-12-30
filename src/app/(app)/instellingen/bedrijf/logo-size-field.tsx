"use client";

import { useState } from "react";
import { EyeIcon } from "lucide-react";

import { DocumentViewer } from "@/components/template/document-viewer";
import { SelectField } from "@/components/template/form";
import { Button } from "@/components/ui/button";
import { type LogoSize, logoSizes } from "@/lib/invoice";

const options = (Object.entries(logoSizes) as [LogoSize, string][]).map(([value, label]) => ({ value, label }));

/** Grootte van het logo, met een voorbeeldfactuur waarin je de maten kunt vergelijken. */
export function LogoSizeField({ defaultValue, error }: { defaultValue: LogoSize; error?: string }) {
  const [size, setSize] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  return (
    <>
      <SelectField name="logoSize" label="Grootte op offertes en facturen" options={options} value={size} onValueChange={(next) => setSize(next as LogoSize)} error={error} />
      <div className="flex items-end">
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
          <EyeIcon data-icon="inline-start" /> Voorbeeldfactuur
        </Button>
      </div>
      <DocumentViewer
        open={open}
        onOpenChange={setOpen}
        title="Voorbeeldfactuur"
        description="Met je opgeslagen logo en gegevens"
        url={`/api/voorbeeldfactuur?logo=${size}`}
        extraActions={
          <div role="group" aria-label="Grootte van het logo" className="mr-auto flex gap-2">
            {options.map((option) => (
              <Button key={option.value} type="button" size="sm" variant={option.value === size ? "default" : "outline"} aria-pressed={option.value === size} onClick={() => setSize(option.value)}>{option.label}</Button>
            ))}
          </div>
        }
      />
    </>
  );
}
