"use client";

import { ExternalLinkIcon } from "lucide-react";

import { ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";

type DocumentViewerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** Adres van de pdf. */
  url: string;
  /** Knoppen voor Pdf openen, bijvoorbeeld om iets te wisselen. */
  extraActions?: React.ReactNode;
};

/** Toont een offerte of factuur precies zoals de klant hem krijgt. */
export function DocumentViewer({ open, onOpenChange, title, description, url, extraActions }: DocumentViewerProps) {
  return (
    <ViewPanel
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      flush
      actions={
        <>
          {extraActions}
          <Button variant="outline" size="sm" nativeButton={false} render={<a href={url} target="_blank" rel="noreferrer" />}>
            <ExternalLinkIcon data-icon="inline-start" /> Pdf openen
          </Button>
        </>
      }
    >
      {url && <iframe src={`${url}#toolbar=0&navpanes=0&view=FitH`} title={title} className="size-full bg-muted" />}
    </ViewPanel>
  );
}
