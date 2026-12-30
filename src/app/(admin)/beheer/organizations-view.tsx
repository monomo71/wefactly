"use client";

import { useState, useTransition } from "react";
import { BlocksIcon, Building2Icon, EyeIcon, LockKeyholeIcon } from "lucide-react";
import { toast } from "sonner";

import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { ExportPanel } from "@/components/template/export-panel";
import { FormSection, SwitchField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { GroupFilter } from "@/components/template/group-filter";
import { Page } from "@/components/template/page";
import { StatTiles } from "@/components/template/stat-tiles";
import { StatusPill, type Tone } from "@/components/template/status-pill";
import { accessLabels, type Restriction } from "@/lib/access";
import { addonModules } from "@/lib/modules";
import type { OrganizationDetails } from "@/lib/organizations";

import { AccessPanel } from "./access-panel";
import { downloadOrganization, loadOrganization, setOrganizationModules } from "./actions";
import { formatDay, OrganizationCard } from "./organization-card";

export type Organization = {
  id: string;
  name: string;
  createdAt: number;
  lastActiveAt: number | null;
  users: number;
  invoicesThisMonth: number;
  invoicesThisYear: number;
  modules: string[];
  restriction: Restriction | null;
};

const MONTH = 30 * 24 * 60 * 60 * 1000;
const activities = {
  new: { label: "Nieuw", tone: "blue" },
  active: { label: "Actief", tone: "green" },
  quiet: { label: "Stil", tone: "amber" },
  paused: { label: accessLabels.paused, tone: "purple" },
  blocked: { label: accessLabels.blocked, tone: "red" },
} satisfies Record<string, { label: string; tone: Tone }>;

/** Een gepauzeerd of geblokkeerd bedrijf heeft alleen die status. Nieuw is de eerste 30 dagen. Daarna telt of er de laatste 30 dagen iemand bezig is geweest. */
function getActivity(row: Organization, now: number): keyof typeof activities {
  if (row.restriction) return row.restriction.kind;
  if (now - row.createdAt < MONTH) return "new";
  return row.lastActiveAt !== null && now - row.lastActiveAt < MONTH ? "active" : "quiet";
}

export function OrganizationsView({ organizations, now, lastBackup }: { organizations: Organization[]; now: number; lastBackup: string }) {
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isViewing, setIsViewing] = useState(false);
  const [details, setDetails] = useState<{ id: string; data: OrganizationDetails } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [accessPanel, setAccessPanel] = useState({ open: false, key: 0 });
  const [exportPanel, setExportPanel] = useState({ open: false, key: 0 });
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const selected = organizations.find((item) => item.id === selectedId) ?? null;
  const rows = filter ? organizations.filter((item) => getActivity(item, now) === filter) : organizations;

  const columns: Column<Organization>[] = [
    { id: "name", header: "Naam", cell: (row) => <span className="font-medium">{row.name}</span>, sortValue: (row) => row.name },
    {
      id: "activity",
      header: "Status",
      cell: (row) => {
        const { label, tone } = activities[getActivity(row, now)];
        return <StatusPill tone={tone}>{label}</StatusPill>;
      },
      sortValue: (row) => activities[getActivity(row, now)].label,
    },
    { id: "month", header: "Facturen deze maand", cell: (row) => row.invoicesThisMonth, sortValue: (row) => row.invoicesThisMonth, align: "right" },
    { id: "year", header: "Laatste 12 maanden", cell: (row) => row.invoicesThisYear, sortValue: (row) => row.invoicesThisYear, align: "right" },
    { id: "users", header: "Gebruikers", cell: (row) => row.users, sortValue: (row) => row.users, align: "right" },
    { id: "lastActive", header: "Laatst actief", cell: (row) => formatDay(row.lastActiveAt), sortValue: (row) => row.lastActiveAt ?? 0 },
    { id: "createdAt", header: "Sinds", cell: (row) => formatDay(row.createdAt), sortValue: (row) => row.createdAt },
  ];

  function view(row: Organization) {
    setSelectedId(row.id);
    setIsViewing(true);
    startTransition(async () => {
      const result = await loadOrganization(row.id);
      if (result.ok) setDetails({ id: row.id, data: result.details });
      else toast.error(result.message);
    });
  }

  function edit(row: Organization) {
    setSelectedId(row.id);
    setError(undefined);
    setIsViewing(false);
    setIsEditing(true);
  }

  function editAccess(row: Organization) {
    setSelectedId(row.id);
    setIsViewing(false);
    setAccessPanel((current) => ({ open: true, key: current.key + 1 }));
  }

  function download(row: Organization) {
    setSelectedId(row.id);
    setIsViewing(false);
    setExportPanel((current) => ({ open: true, key: current.key + 1 }));
  }

  function save(data: FormData) {
    if (!selected) return;
    const modules = addonModules.filter((item) => data.has(item.key)).map((item) => item.key);
    startTransition(async () => {
      const result = await setOrganizationModules(selected.id, modules);
      if (!result.ok) return setError(result.message);
      toast.success("Modules opgeslagen");
      setIsEditing(false);
    });
  }

  return (
    <Page title="Bedrijven" description="Alle bedrijven die weFactly gebruiken">
      <StatTiles
        stats={[
          { label: "Bedrijven", value: organizations.length, hint: `${organizations.filter((item) => now - item.createdAt < MONTH).length} nieuw in de laatste 30 dagen` },
          { label: "In gebruik", value: organizations.filter((item) => item.lastActiveAt !== null && now - item.lastActiveAt < MONTH).length, hint: "Actief in de laatste 30 dagen" },
          { label: "Facturen deze maand", value: organizations.reduce((total, item) => total + item.invoicesThisMonth, 0), hint: "Van alle bedrijven samen" },
          { label: "Laatste goede back-up", value: lastBackup },
        ]}
      />
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.name}
        getSearchText={(row) => row.name}
        searchPlaceholder="Zoek bedrijven"
        filters={<GroupFilter label="Status" allLabel="Alle bedrijven" groups={Object.entries(activities).map(([id, { label }]) => ({ id, name: label }))} value={filter} onValueChange={setFilter} />}
        rowActions={[
          { label: "Bekijken", icon: EyeIcon, onClick: view },
          { label: "Modules beheren", icon: BlocksIcon, onClick: edit },
          { label: "Pauzeren of blokkeren", icon: LockKeyholeIcon, onClick: editAccess },
        ]}
        emptyState={<EmptyState icon={Building2Icon} title="Geen bedrijven" description="Ze verschijnen hier zodra iemand zich registreert." />}
      />
      <OrganizationCard open={isViewing} onOpenChange={setIsViewing} organization={selected} details={details && details.id === selectedId ? details.data : null} onEdit={edit} onEditAccess={editAccess} onDownload={download} />
      <AccessPanel key={accessPanel.key} open={accessPanel.open} onOpenChange={(open) => setAccessPanel((current) => ({ ...current, open }))} organization={selected} />
      {selected && (
        <ExportPanel
          key={`download-${exportPanel.key}`}
          open={exportPanel.open}
          onOpenChange={(open) => setExportPanel((current) => ({ ...current, open }))}
          title={selected.name}
          years={details?.id === selected.id ? details.data.exportYears : []}
          needsReason
          action={(input) => downloadOrganization(selected.id, input)}
          onStarted={() => {}}
        />
      )}
      <FormPanel open={isEditing} onOpenChange={setIsEditing} title={selected?.name ?? "Bedrijf"} description="Modules aan of uit" pending={pending} error={error} onSubmit={save}>
        <FormSection title="Modules">
          {addonModules.map((item) => (
            <SwitchField key={item.key} name={item.key} label={item.name} description={`${item.description}. Nog niet gebouwd.`} defaultChecked={selected?.modules.includes(item.key)} />
          ))}
        </FormSection>
      </FormPanel>
    </Page>
  );
}
