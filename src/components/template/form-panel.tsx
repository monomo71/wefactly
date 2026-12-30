"use client";

import { PanelHeader, panelStyle } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Sheet, SheetClose, SheetContent } from "@/components/ui/sheet";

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
  /** De gewone knop blijft dan de belangrijkste, en dus ook die van Enter. */
  extraIsSecondary?: boolean;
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
  extraIsSecondary = false,
  pending = false,
  error,
  onSubmit,
  children,
}: FormPanelProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent showCloseButton={false} className={panelStyle}>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            const { submitter } = event.nativeEvent as SubmitEvent;
            onSubmit(new FormData(event.currentTarget), submitter?.dataset.extra === "true");
          }}
        >
          <PanelHeader title={title} description={description} />
          <div className="flex-1 overflow-y-auto px-6 py-8 lg:px-10">
            {error && <FieldError className="mb-8 border border-destructive p-4">{error}</FieldError>}
            {children}
          </div>
          <div className="flex flex-wrap justify-end gap-3 border-t bg-muted px-6 py-4 lg:px-10">
            <SheetClose render={<Button variant="outline" size="sm" />}>Annuleren</SheetClose>
            <Button type="submit" size="sm" variant={extraSubmitLabel && !extraIsSecondary ? "outline" : "default"} disabled={pending}>{pending ? "Bezig..." : submitLabel}</Button>
            {extraSubmitLabel && <Button type="submit" size="sm" variant={extraIsSecondary ? "outline" : "default"} data-extra="true" disabled={pending}>{extraSubmitLabel}</Button>}
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
