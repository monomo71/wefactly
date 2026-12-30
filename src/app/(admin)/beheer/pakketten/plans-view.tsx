"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { PackageOpenIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { Page } from "@/components/template/page";
import { Panel } from "@/components/template/panel";
import { StatusPill } from "@/components/template/status-pill";
import { SummaryList } from "@/components/template/summary-list";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { addonModules } from "@/lib/modules";
import { countInvoices } from "@/lib/invoice-quota";
import { formatEuro } from "@/lib/price";

import { deletePlan, setPlansEnabled } from "./actions";
import { PlanPanel } from "./plan-panel";

export type PlanRow = {
  id: string;
  kind: "free" | "basic" | "bundle" | "all" | "custom";
  name: string;
  description: string;
  yearPrice: number;
  quarterPrice: number;
  monthPrice: number;
  invoiceLimit: number | null;
  minModules: number;
  freeModules: number;
  modules: string[];
  isPublic: boolean;
};
type Gift = { organizationId: string; organizationName: string; planId: string; until: string | null; note: string; givenByName: string; hasEnded: boolean };

/** `amount` is de volgende betaling, exclusief btw. Leeg als het pakket is opgezegd. */
type Paid = { organizationId: string; organizationName: string; planId: string; description: string; amount: number | null };

function describeModules(row: PlanRow) {
  if (row.kind === "free") return "Geen modules";
  if (row.kind === "basic") return "Los erbij te kiezen";
  if (row.kind === "bundle") return `Vanaf ${row.minModules}, waarvan ${row.freeModules} gratis`;
  if (row.kind === "all") return "Alle modules";
  return addonModules.filter((item) => row.modules.includes(item.key)).map((item) => item.name).join(", ") || "Geen modules";
}

/** Bij het pakket Alles betekent nul dat de prijs nog moet komen. */
const showPrice = (row: PlanRow, cents: number) => (row.kind === "all" && row.yearPrice === 0 ? "Nog geen prijs" : formatEuro(cents / 100));

export function PlansView({ isEnabled, plans, subscriptions, gifts }: { isEnabled: boolean; plans: PlanRow[]; subscriptions: Paid[]; gifts: Gift[] }) {
  const [panel, setPanel] = useState<{ open: boolean; key: number; plan: PlanRow | null }>({ open: false, key: 0, plan: null });
  const [removing, setRemoving] = useState<PlanRow | null>(null);
  const [switching, setSwitching] = useState(false);
  const [pending, startTransition] = useTransition();
  const free = plans.find((item) => item.kind === "free");
  const edit = (plan: PlanRow | null) => setPanel((current) => ({ open: true, key: current.key + 1, plan }));

  const columns: Column<PlanRow>[] = [
    { id: "name", header: "Naam", cell: (row) => <span className="font-medium">{row.name}</span>, sortValue: (row) => row.name },
    { id: "status", header: "Zichtbaar", cell: (row) => (row.kind === "custom" ? <StatusPill tone="purple">Eigen pakket</StatusPill> : row.isPublic ? <StatusPill tone="green">Voor klanten</StatusPill> : <StatusPill tone="neutral">Verborgen</StatusPill>) },
    { id: "invoices", header: "Facturen", cell: (row) => (row.invoiceLimit === null ? "Onbeperkt" : `${row.invoiceLimit} per maand`) },
    { id: "modules", header: "Modules", cell: describeModules },
    { id: "year", header: "Per jaar", cell: (row) => showPrice(row, row.yearPrice), sortValue: (row) => row.yearPrice, align: "right" },
    { id: "quarter", header: "Per kwartaal", cell: (row) => showPrice(row, row.quarterPrice), align: "right" },
    { id: "month", header: "Per maand", cell: (row) => showPrice(row, row.monthPrice), align: "right" },
  ];

  function remove() {
    if (!removing) return;
    const { id } = removing;
    setRemoving(null);
    startTransition(async () => {
      const result = await deletePlan(id);
      if (result.ok) toast.success("Pakket verwijderd");
      else toast.error(result.message);
    });
  }

  function toggle() {
    setSwitching(false);
    startTransition(async () => {
      const result = await setPlansEnabled(!isEnabled);
      if (result.ok) toast.success(isEnabled ? "Pakketten staan uit" : "Pakketten staan aan");
      else toast.error(result.message);
    });
  }

  return (
    <Page
      title="Pakketten"
      description={isEnabled ? "Prijzen exclusief btw en zonder losse modules" : "Pakketten staan uit: elk bedrijf factureert zonder limiet"}
      actions={
        <>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => setSwitching(true)}>{isEnabled ? "Pakketten uitzetten" : "Pakketten aanzetten"}</Button>
          <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/beheer/pakketten/instellingen" />}>Prijzen en toeslagen</Button>
          <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/beheer/pakketten/betalen" />}>Betalen instellen</Button>
          <Button size="sm" onClick={() => edit(null)}><PlusIcon />Eigen pakket</Button>
        </>
      }
    >
      <DataTable
        rows={plans}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.name}
        getSearchText={(row) => `${row.name} ${row.description}`}
        searchPlaceholder="Zoek pakketten"
        rowActions={[
          { label: "Bewerken", icon: PencilIcon, onClick: edit },
          { label: "Verwijderen", icon: Trash2Icon, isVisible: (row) => row.kind === "custom", onClick: setRemoving },
        ]}
        emptyState={<EmptyState icon={PackageOpenIcon} title="Geen pakketten gevonden" description="Pas je zoekopdracht aan." />}
      />
      <Panel title="Betaalde pakketten" hint="Volgende betaling, exclusief btw">
        <SummaryList
          items={subscriptions.map((row) => ({
            id: row.organizationId,
            title: row.organizationName,
            detail: row.description,
            badge: <StatusPill tone="green">{plans.find((item) => item.id === row.planId)?.name ?? ""}</StatusPill>,
            value: row.amount === null ? "Geen" : formatEuro(row.amount / 100),
          }))}
          empty="Er heeft nog geen bedrijf een betaald pakket."
        />
      </Panel>
      <Panel title="Weggegeven pakketten" hint="Een pakket geef je weg bij Bedrijven">
        <SummaryList
          items={gifts.map((gift) => ({
            id: gift.organizationId,
            title: gift.organizationName,
            detail: [`Gekregen van ${gift.givenByName}`, gift.note].filter(Boolean).join(". "),
            badge: <StatusPill tone={gift.hasEnded ? "neutral" : "purple"}>{plans.find((item) => item.id === gift.planId)?.name ?? ""}</StatusPill>,
            value: gift.until === null ? "Zonder einddatum" : `${gift.hasEnded ? "Afgelopen op" : "Tot en met"} ${formatDate(gift.until, "long")}`,
          }))}
          empty="Er heeft nog geen bedrijf een pakket gekregen."
        />
      </Panel>
      <PlanPanel key={panel.key} open={panel.open} onOpenChange={(open) => setPanel((current) => ({ ...current, open }))} plan={panel.plan} />
      <ConfirmDialog
        open={switching}
        onOpenChange={setSwitching}
        title={isEnabled ? "Pakketten uitzetten?" : "Pakketten aanzetten?"}
        description={
          isEnabled
            ? "Elk bedrijf kan daarna weer zonder limiet factureren. De pagina Pakket verdwijnt bij de instellingen van bedrijven. Weggegeven pakketten en prijzen blijven bewaard."
            : `Elk bedrijf zonder weggegeven pakket krijgt ${free?.name ?? "Gratis"}, met ${countInvoices(free?.invoiceLimit ?? 0)} per maand. Alleen het bedrijf dat je kiest bij Betalen instellen heeft geen limiet. Facturen die deze maand al definitief zijn gemaakt, tellen mee.`
        }
        confirmLabel={isEnabled ? "Uitzetten" : "Aanzetten"}
        destructive={isEnabled}
        onConfirm={toggle}
      />
      <ConfirmDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)} title="Pakket verwijderen?" description={`${removing?.name ?? "Dit pakket"} wordt verwijderd. Dat kan alleen als geen bedrijf het heeft.`} confirmLabel="Verwijderen" onConfirm={remove} />
    </Page>
  );
}
