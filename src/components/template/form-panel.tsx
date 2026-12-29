"use client";

import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

type FormPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel?: string;
  /** Zet op true tijdens het opslaan. */
  pending?: boolean;
  /** Algemene fout, die niet bij één veld hoort. */
  error?: string;
  /** Tweede knop die ook opslaat, bijvoorbeeld "Opslaan en versturen". Enter gebruikt altijd de gewone knop. */
  extraSubmitLabel?: string;
  /** `isExtra` is true als de tweede knop is gebruikt. */
  onSubmit: (data: FormData, isExtra: boolean) => void;
  children: React.ReactNode;
};

/** Paneel van 60% vanaf rechts, voor al het toevoegen en bewerken. */
export function FormPanel({
  open,
  onOpenChange,
  title,
  description,
  submitLabel = "Opslaan",
  extraSubmitLabel,
  pending = false,
  error,
  onSubmit,
  children,
}: FormPanelProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        showCloseButton={false}
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:lg:w-[60vw]"
      >
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            const { submitter } = event.nativeEvent as SubmitEvent;
            onSubmit(new FormData(event.currentTarget), submitter?.dataset.extra === "true");
          }}
        >
          <div className="flex items-start justify-between gap-4 border-b px-6 py-6 lg:px-10">
            <div className="flex flex-col gap-2">
              <SheetTitle className="type-title">{title}</SheetTitle>
              <SheetDescription className="type-label">{description}</SheetDescription>
            </div>
            <SheetClose render={<Button variant="ghost" size="icon-sm" aria-label="Sluiten" />}>
              <XIcon />
            </SheetClose>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-8 lg:px-10">
            {error && <FieldError className="mb-8 border border-destructive p-4">{error}</FieldError>}
            {children}
          </div>
          <div className="flex flex-wrap justify-end gap-3 border-t bg-muted px-6 py-4 lg:px-10">
            <SheetClose render={<Button variant="outline" size="sm" />}>Annuleren</SheetClose>
            <Button type="submit" size="sm" variant={extraSubmitLabel ? "outline" : "default"} disabled={pending}>{pending ? "Bezig..." : submitLabel}</Button>
            {extraSubmitLabel && <Button type="submit" size="sm" data-extra="true" disabled={pending}>{extraSubmitLabel}</Button>}
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
