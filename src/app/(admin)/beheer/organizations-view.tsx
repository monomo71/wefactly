"use client";

import { useState, useTransition } from "react";
import { BlocksIcon, Building2Icon, EyeIcon, GiftIcon, LockKeyholeIcon, LogInIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { type Column, DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { ExportPanel } from "@/components/template/export-panel";
import { FormSection, SwitchField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { GroupFilter } from "@/components/template/group-filter";
import { Page } from "@/components/template/page";
import { Panel } from "@/components/template/panel";
import { StatTiles } from "@/components/template/stat-tiles";
import { StatusPill, type Tone } from "@/components/template/status-pill";
import { type SummaryItem, SummaryList } from "@/components/template/summary-list";
import { Button } from "@/components/ui/button";
import { accessLabels, type Restriction, restrictionLabels } from "@/lib/access";
import { addonModules } from "@/lib/modules";
import type { OrganizationDetails } from "@/lib/organizations";

import { AccessPanel } from "./access-panel";
import { cancelOrganizationDeletion, downloadOrganization, keepOrganization, loadOrganization, setOrganizationModules } from "./actions";
import { AnnounceDeletionPanel, DeleteForGoodPanel } from "./deletion-panels";
import { GiftPanel, type PlanOption } from "./gift-panel";
import { formatDay, OrganizationCard } from "./organization-card";
import { InactivityPanel } from "./inactivity-panel";
import { RegistrationPanel } from "./registration-panel";
import { ResetLoginPanel } from "./reset-login-panel";
import { VisitPanel } from "./visit-panel";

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
  /** Naam van het pakket dat nu geldt. */
  planName: string;
  /** Hoe het betaalde pakket ervoor staat. */
  paidPlan: string | null;
  /** Modules die bij het pakket horen. */
  planModules: string[];
  /** De mail over lang niet gebruiken is verstuurd en er is nog niet gereageerd. */
  inactivity: { noticedLabel: string; respondByLabel: string; isOverdue: boolean } | null;
  gift: { planId: string; until: string | null; note: string; hasEnded: boolean } | null;
};

const MONTH = 30 * 24 * 60 * 60 * 1000;
const activities = {
  new: { label: "Nieuw", tone: "blue" },
  active: { label: "Actief", tone: "green" },
  quiet: { label: "Stil", tone: "amber" },
  unanswered: { label: "Geen reactie", tone: "red" },
  paused: { label: accessLabels.paused, tone: "purple" },
  blocked: { label: accessLabels.blocked, tone: "red" },
  closing: { label: restrictionLabels.closing, tone: "red" },
} satisfies Record<string, { label: string; tone: Tone }>;

/** Een gepauzeerd of geblokkeerd bedrijf heeft alleen die status. Nieuw is de eerste 30 dagen. Daarna telt of er de laatste 30 dagen iemand bezig is geweest. */
function getActivity(row: Organization, now: number): keyof typeof activities {
  if (row.restriction) return row.restriction.kind;
  if (row.inactivity?.isOverdue) return "unanswered";
  if (now - row.createdAt < MONTH) return "new";
  return row.lastActiveAt !== null && now - row.lastActiveAt < MONTH ? "active" : "quiet";
}

type OrganizationsViewProps = {
  organizations: Organization[];
  /** Al verwijderde bedrijven, het laatste eerst. */
  deleted: SummaryItem[];
  now: number;
  today: string;
  defaultDeleteOn: string;
  lastBackup: string;
  plans: PlanOption[];
  freePlanId: string;
  inactivity: { months: number; days: number };
  isRegistrationOpen: boolean;
};

export function OrganizationsView({ organizations, deleted, now, today, defaultDeleteOn, lastBackup, plans, freePlanId, inactivity, isRegistrationOpen }: OrganizationsViewProps) {
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isViewing, setIsViewing] = useState(false);
  const [details, setDetails] = useState<{ id: string; data: OrganizationDetails } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [accessPanel, setAccessPanel] = useState({ open: false, key: 0 });
  const [giftPanel, setGiftPanel] = useState({ open: false, key: 0 });
  const [registrationPanel, setRegistrationPanel] = useState({ open: false, key: 0 });
  const [inactivityPanel, setInactivityPanel] = useState({ open: false, key: 0 });
  const [visitPanel, setVisitPanel] = useState({ open: false, key: 0 });
  const [resetPanel, setResetPanel] = useState({ open: false, key: 0 });
  const [exportPanel, setExportPanel] = useState({ open: false, key: 0 });
  const [deletionPanel, setDeletionPanel] = useState<{ open: boolean; key: number; step: "announce" | "delete" }>({ open: false, key: 0, step: "announce" });
  const [isCanceling, setIsCanceling] = useState(false);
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
    { id: "plan", header: "Pakket", cell: (row) => row.planName, sortValue: (row) => row.planName },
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

  function editPlan(row: Organization) {
    setSelectedId(row.id);
    setIsViewing(false);
    setGiftPanel((current) => ({ open: true, key: current.key + 1 }));
  }

  function visit(row: Organization) {
    setSelectedId(row.id);
    setIsViewing(false);
    setVisitPanel((current) => ({ open: true, key: current.key + 1 }));
  }

  function download(row: Organization) {
    setSelectedId(row.id);
    setIsViewing(false);
    setExportPanel((current) => ({ open: true, key: current.key + 1 }));
  }

  function openDeletion(row: Organization, step: "announce" | "delete") {
    setSelectedId(row.id);
    setIsViewing(false);
    setDeletionPanel((current) => ({ open: true, key: current.key + 1, step }));
  }

  function keep(row: Organization) {
    setIsViewing(false);
    startTransition(async () => {
      const result = await keepOrganization(row.id);
      if (result.ok) toast.success(`${row.name} blijft bewaard`);
      else toast.error(result.message);
    });
  }

  function cancelDeletion() {
    if (!selected) return;
    setIsCanceling(false);
    startTransition(async () => {
      const result = await cancelOrganizationDeletion(selected.id);
      if (!result.ok) toast.error(result.message);
      else if (result.mail === "failed") toast.warning("Teruggedraaid, maar de mail aan de eigenaar is niet verstuurd. Controleer E-mail in Beheer.");
      else toast.success("Teruggedraaid. De eigenaar heeft een mail gekregen.");
    });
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
    <Page title="Bedrijven" description="Alle bedrijven die weFactly gebruiken" actions={
      <>
        <Button size="sm" variant="outline" onClick={() => setRegistrationPanel(({ key }) => ({ open: true, key: key + 1 }))}>{isRegistrationOpen ? "Registreren is open" : "Registreren is dicht"}</Button>
        <Button size="sm" variant="outline" onClick={() => setInactivityPanel(({ key }) => ({ open: true, key: key + 1 }))}>Lang niet gebruikt</Button>
      </>
    }>
      <RegistrationPanel key={`registreren-${registrationPanel.key}`} open={registrationPanel.open} onOpenChange={(open) => setRegistrationPanel((current) => ({ ...current, open }))} isRegistrationOpen={isRegistrationOpen} />
      <InactivityPanel key={`inactief-${inactivityPanel.key}`} open={inactivityPanel.open} onOpenChange={(open) => setInactivityPanel((current) => ({ ...current, open }))} months={inactivity.months} days={inactivity.days} />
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
          { label: "Inloggen bij bedrijf", icon: LogInIcon, onClick: visit },
          { label: "Modules beheren", icon: BlocksIcon, onClick: edit },
          { label: "Pakket weggeven", icon: GiftIcon, isVisible: (row) => row.restriction?.kind !== "closing", onClick: editPlan },
          { label: "Pauzeren of blokkeren", icon: LockKeyholeIcon, isVisible: (row) => row.restriction?.kind !== "closing", onClick: editAccess },
          { label: "Verwijderen", icon: Trash2Icon, isVisible: (row) => row.restriction?.kind !== "closing", onClick: (row) => openDeletion(row, "announce") },
        ]}
        emptyState={<EmptyState icon={Building2Icon} title="Geen bedrijven" description="Ze verschijnen hier zodra iemand zich registreert." />}
      />
      <OrganizationCard open={isViewing} onOpenChange={setIsViewing} organization={selected} details={details && details.id === selectedId ? details.data : null} onEdit={edit} onEditPlan={editPlan} onEditAccess={editAccess} onDownload={download} onVisit={visit} onKeep={keep}
        onResetLogin={() => {
          setIsViewing(false);
          setResetPanel((current) => ({ open: true, key: current.key + 1 }));
        }}
        onAnnounceDeletion={(row) => openDeletion(row, "announce")}
        onCancelDeletion={(row) => {
          setSelectedId(row.id);
          setIsViewing(false);
          setIsCanceling(true);
        }}
        onDeleteForGood={(row) => openDeletion(row, "delete")}
      />
      <AccessPanel key={accessPanel.key} open={accessPanel.open} onOpenChange={(open) => setAccessPanel((current) => ({ ...current, open }))} organization={selected} />
      {selected && <GiftPanel key={`pakket-${giftPanel.key}`} open={giftPanel.open} onOpenChange={(open) => setGiftPanel((current) => ({ ...current, open }))} organization={selected} plans={plans} freePlanId={freePlanId} today={today} />}
      {selected && details?.id === selectedId && <ResetLoginPanel key={`herstellen-${resetPanel.key}`} open={resetPanel.open} onOpenChange={(open) => setResetPanel((current) => ({ ...current, open }))} organization={selected} users={details.data.users} />}
      {selected && <VisitPanel key={`inloggen-${visitPanel.key}`} open={visitPanel.open} onOpenChange={(open) => setVisitPanel((current) => ({ ...current, open }))} organization={selected} />}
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
      {selected && deletionPanel.step === "announce" && (
        <AnnounceDeletionPanel key={`aankondigen-${deletionPanel.key}`} open={deletionPanel.open} onOpenChange={(open) => setDeletionPanel((current) => ({ ...current, open }))} organization={selected} today={today} defaultDate={defaultDeleteOn} />
      )}
      {selected && deletionPanel.step === "delete" && details?.id === selected.id && details.data.deletion && (
        <DeleteForGoodPanel
          key={`verwijderen-${deletionPanel.key}`}
          open={deletionPanel.open}
          onOpenChange={(open) => setDeletionPanel((current) => ({ ...current, open }))}
          organization={selected}
          orphans={details.data.deletion.orphans}
          hasDownloaded={details.data.deletion.hasDownloaded}
        />
      )}
      <ConfirmDialog
        open={isCanceling}
        onOpenChange={setIsCanceling}
        title="Verwijderen terugdraaien?"
        description={`${selected?.name} kan daarna meteen weer alles gebruiken. De eigenaars krijgen een mail.`}
        confirmLabel="Terugdraaien"
        destructive={false}
        onConfirm={cancelDeletion}
      />
      {deleted.length > 0 && (
        <Panel title="Verwijderde bedrijven" hint="Van een verwijderd bedrijf blijven alleen deze gegevens over">
          <SummaryList items={deleted} empty="" />
        </Panel>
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
