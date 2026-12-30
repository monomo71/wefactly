"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { LayoutDashboardIcon } from "lucide-react";
import { toast } from "sonner";

import { Page } from "@/components/template/page";
import { TileGrid } from "@/components/template/tile-grid";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { dashboardTiles, defaultLayout, type TileId, type TilePlacement } from "@/lib/dashboard";

import { saveLayout } from "./actions";

const titles = Object.fromEntries(dashboardTiles.map((tile) => [tile.id, tile.title])) as Record<TileId, string>;

type DashboardViewProps = { company: string; layout: TilePlacement[]; contents: Partial<Record<TileId, React.ReactNode>> };

export function DashboardView({ company, layout, contents }: DashboardViewProps) {
  /** De indeling waar je mee bezig bent, of null als je niet aan het wijzigen bent. */
  const [draft, setDraft] = useState<TilePlacement[] | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    if (!draft) return;
    startTransition(async () => {
      const result = await saveLayout(draft);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success("Indeling bewaard");
      startTransition(() => setDraft(null));
    });
  }

  return (
    <Page
      title="Dashboard"
      description={draft ? "Versleep de tegels met het handvat" : company}
      actions={
        draft ? (
          <>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setDraft(defaultLayout)}>Standaard herstellen</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => setDraft(null)}>Annuleren</Button>
            <Button size="sm" disabled={pending} onClick={save}>Opslaan</Button>
          </>
        ) : (
          <>
            <Tooltip>
              <TooltipTrigger render={<Button size="icon-sm" variant="ghost" aria-label="Indeling wijzigen" onClick={() => setDraft(layout)} />}><LayoutDashboardIcon /></TooltipTrigger>
              <TooltipContent>Indeling wijzigen</TooltipContent>
            </Tooltip>
            <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/offertes" />}>Offertes</Button>
            <Button size="sm" nativeButton={false} render={<Link href="/facturen" />}>Facturen</Button>
          </>
        )
      }
    >
      <TileGrid layout={draft ?? layout} titles={titles} contents={contents} editing={draft !== null} onLayoutChange={setDraft} />
    </Page>
  );
}
