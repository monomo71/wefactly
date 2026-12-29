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
  onSubmit: (data: FormData) => void;
  children: React.ReactNode;
};

/** Paneel van 60% vanaf rechts, voor al het toevoegen en bewerken. */
export function FormPanel({
  open,
  onOpenChange,
  title,
  description,
  submitLabel = "Opslaan",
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
            onSubmit(new FormData(event.currentTarget));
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
          <div className="flex justify-end gap-3 border-t bg-muted px-6 py-4 lg:px-10">
            <SheetClose render={<Button variant="outline" size="sm" />}>Annuleren</SheetClose>
            <Button type="submit" size="sm" disabled={pending}>{pending ? "Bezig..." : submitLabel}</Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
