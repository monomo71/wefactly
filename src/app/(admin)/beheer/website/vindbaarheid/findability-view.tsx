"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PencilIcon, SearchCheckIcon, SettingsIcon } from "lucide-react";

import { DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { Page } from "@/components/template/page";
import { StatusPill } from "@/components/template/status-pill";
import type { SitePageRow } from "@/lib/website/store";

import { type Kind, nouns, PageSettingsPanel, type SiteInfo } from "../page-settings-panel";

type Row = SitePageRow & { issues: string[] };

/** Alle pagina's bij elkaar, met wat er beter kan voor Google. */
export function FindabilityView({ pages, categories, site }: { pages: Row[]; categories: { id: string; name: string }[]; site: SiteInfo }) {
  const router = useRouter();
  const [settings, setSettings] = useState<{ open: boolean; key: number; page?: Row }>({ open: false, key: 0 });
  return (
    <Page title="Controle" description="Hoe elke pagina in Google en bij delen staat">
      <DataTable
        rows={pages}
        columns={[
          { id: "title", header: "Pagina", cell: (page) => <span className="font-medium">{page.title}</span>, sortValue: (page) => page.title },
          { id: "kind", header: "Soort", cell: (page) => nouns[page.kind as Kind].one, sortValue: (page) => page.kind },
          {
            id: "issues",
            header: "Wat kan beter",
            cell: (page) => (page.isHidden ? <StatusPill tone="neutral">Verborgen</StatusPill> : page.issues.length === 0 ? <StatusPill tone="green">In orde</StatusPill> : page.issues.map((issue) => <span key={issue} className="block">{issue}</span>)),
            sortValue: (page) => -page.issues.length,
          },
        ]}
        getRowId={(page) => page.id}
        getRowLabel={(page) => page.title}
        getSearchText={(page) => `${page.title} ${page.path} ${page.issues.join(" ")}`}
        searchPlaceholder="Zoek pagina's"
        rowActions={[
          { label: "Instellingen", icon: SettingsIcon, onClick: (page) => setSettings(({ key }) => ({ open: true, key: key + 1, page })) },
          { label: "Bewerken", icon: PencilIcon, onClick: (page) => router.push(`/beheer/website/${page.id}`) },
        ]}
        emptyState={<EmptyState icon={SearchCheckIcon} title="Geen pagina's gevonden" description="Pas je zoekwoord aan." />}
      />
      <PageSettingsPanel key={settings.key} open={settings.open} onOpenChange={(open) => setSettings((current) => ({ ...current, open }))} page={settings.page} categories={categories} site={site} />
    </Page>
  );
}
