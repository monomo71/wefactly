"use client";

import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** Elk paneel is 60% breed op een groot scherm, anders het hele scherm, en schuift rustig vanaf de rand naar binnen. */
export const panelStyle = [
  "data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:lg:w-[60vw]",
  "duration-450 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:duration-300 motion-reduce:transition-none",
  "data-starting-style:opacity-100 data-ending-style:opacity-100",
  "data-[side=right]:data-starting-style:translate-x-full data-[side=right]:data-ending-style:translate-x-full",
  // Ook voor een paneel dat met een nieuwe `key` meteen open begint; daar zet Base UI geen data-starting-style.
  "data-[side=right]:starting:translate-x-full",
].join(" ");

export function PanelHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b px-6 py-6 lg:px-10">
      <div className="flex min-w-0 flex-col gap-2">
        <SheetTitle className="type-title wrap-anywhere">{title}</SheetTitle>
        <SheetDescription className="type-label">{description}</SheetDescription>
      </div>
      <SheetClose render={<Button variant="ghost" size="icon-sm" aria-label="Sluiten" />}>
        <XIcon />
      </SheetClose>
    </div>
  );
}

type ViewPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** Knoppen onderin, bijvoorbeeld Bewerken. */
  actions?: React.ReactNode;
  /** Zonder marge, voor een pdf die het hele paneel vult. */
  flush?: boolean;
  children: React.ReactNode;
};

/** Paneel vanaf rechts om iets te bekijken. Sluit met het kruisje, Escape of een klik ernaast. */
export function ViewPanel({ open, onOpenChange, title, description, actions, flush = false, children }: ViewPanelProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent showCloseButton={false} className={`${panelStyle} gap-0`}>
        <PanelHeader title={title} description={description} />
        {/* Met tabIndex is ook met het toetsenbord te scrollen. */}
        <div
          tabIndex={flush ? undefined : 0}
          className={flush ? "min-h-0 flex-1" : "flex-1 overflow-y-auto px-6 py-8 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset lg:px-10"}
        >
          {children}
        </div>
        {actions && <div className="flex flex-wrap justify-end gap-3 border-t bg-muted px-6 py-4 lg:px-10">{actions}</div>}
      </SheetContent>
    </Sheet>
  );
}

/** Blok met gegevens onder een kopje, in twee kolommen. */
export function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="not-last:mb-12">
      <h3 className="type-label mb-6 border-b pb-3">{title}</h3>
      {children}
    </section>
  );
}

export type Detail = { label: string; value: string | number | null; href?: string; wide?: boolean };

export function DetailList({ items }: { items: Detail[] }) {
  return (
    <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
      {items.map(({ label, value, href, wide }) => (
        <div key={label} className={wide ? "flex min-w-0 flex-col gap-1 sm:col-span-2" : "flex min-w-0 flex-col gap-1"}>
          <dt className="type-label text-muted-foreground">{label}</dt>
          <dd className="text-sm wrap-anywhere whitespace-pre-line">
            {value === null || value === "" ? "-" : href ? <a href={href} className="underline underline-offset-4">{value}</a> : value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
