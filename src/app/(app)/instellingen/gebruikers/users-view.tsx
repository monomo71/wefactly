"use client";

import { useState, useTransition } from "react";
import { KeyRoundIcon, LinkIcon, MailIcon, PencilIcon, PlusIcon, Trash2Icon, UsersIcon } from "lucide-react";
import { toast } from "sonner";

import { AccountPanel } from "@/components/template/account-panel";
import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { DataTable, type Column } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, SelectField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Page } from "@/components/template/page";
import { Panel } from "@/components/template/panel";
import { type SummaryItem, SummaryList } from "@/components/template/summary-list";
import { UserAvatar } from "@/components/template/user-avatar";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { canManageOrganization, organizationRoles, roleLabel } from "@/lib/roles";

import { cancelInvitation, changeRole, inviteUser, mailInvitation, mailPasswordReset, removeUser } from "./actions";

type Member = { id: string; userId: string; name: string; email: string; avatarId: string | null; role: string };
type Invitation = { id: string; email: string; role: string; expiresAt: string };
type Removal = { kind: "member" | "invitation"; id: string; label: string };

const memberColumns: Column<Member>[] = [
  {
    id: "name",
    header: "Naam",
    cell: (row) => (
      <span className="flex items-center gap-3">
        <UserAvatar name={row.name} avatarId={row.avatarId} />
        <span className="font-medium">{row.name}</span>
      </span>
    ),
    sortValue: (row) => row.name,
  },
  { id: "email", header: "E-mail", cell: (row) => row.email, sortValue: (row) => row.email },
  { id: "role", header: "Rol", cell: (row) => roleLabel(row.role), sortValue: (row) => roleLabel(row.role) },
];

const invitationColumns: Column<Invitation>[] = [
  { id: "email", header: "Uitgenodigd", cell: (row) => <span className="font-medium">{row.email}</span>, sortValue: (row) => row.email },
  { id: "role", header: "Rol", cell: (row) => roleLabel(row.role), sortValue: (row) => roleLabel(row.role) },
  { id: "expiresAt", header: "Geldig tot", cell: (row) => row.expiresAt },
];

async function copyLink(invitationId: string) {
  try {
    await navigator.clipboard.writeText(`${window.location.origin}/uitnodiging/${invitationId}`);
    toast.success("Link gekopieerd");
  } catch {
    toast.error("Kopiëren lukte niet.");
  }
}

type UsersViewProps = { members: Member[]; invitations: Invitation[]; currentUserId: string; currentRole: string; canMail: boolean; visits: SummaryItem[] };

export function UsersView({ members, invitations, currentUserId, currentRole, canMail, visits }: UsersViewProps) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [error, setError] = useState<string>();
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [account, setAccount] = useState({ open: false, key: 0 });
  const [reset, setReset] = useState<{ open: boolean; member: Member | null }>({ open: false, member: null });
  const [pending, startTransition] = useTransition();

  const canManage = canManageOrganization(currentRole);
  const isOwner = currentRole === "owner";
  const roles = isOwner ? organizationRoles : organizationRoles.filter((role) => role.value !== "owner");
  const self = members.find((row) => row.userId === currentUserId);
  const canEdit = (row: Member) => canManage && row.userId !== currentUserId && (isOwner || row.role !== "owner");

  function openPanel(member: Member | null) {
    setEditing(member);
    setError(undefined);
    setPanelOpen(true);
  }

  function askRemoval(next: Removal) {
    setRemoval(next);
    setRemoveOpen(true);
  }

  function save(data: FormData) {
    const role = String(data.get("role"));
    startTransition(async () => {
      if (editing) {
        const result = await changeRole(editing.id, role);
        if (!result.ok) return setError(result.message);
        toast.success("Rol gewijzigd");
      } else {
        const result = await inviteUser({ email: String(data.get("email")), role });
        if (!result.ok) return setError(result.message);
        const id = result.invitationId;
        if (result.mailed) toast.success("Uitnodiging gemaild");
        else {
          toast.success("Uitnodiging gemaakt. Stuur de link zelf door.", {
            description: result.mailError && `Mailen lukte niet: ${result.mailError}`,
            duration: 15000,
            action: id ? { label: "Kopieer link", onClick: () => copyLink(id) } : undefined,
          });
        }
      }
      setPanelOpen(false);
    });
  }

  function resend(row: Invitation) {
    if (pending) return;
    startTransition(async () => {
      const result = await mailInvitation(row.id);
      if (result.ok) toast.success(`Uitnodiging gemaild naar ${row.email}`);
      else toast.error(result.message, { duration: 15_000 });
    });
  }

  function sendReset() {
    const target = reset.member;
    if (!target || pending) return;
    startTransition(async () => {
      const result = await mailPasswordReset(target.id);
      setReset((current) => ({ ...current, open: false }));
      if (result.ok) toast.success(`De mail aan ${target.email} is onderweg`);
      else toast.error(result.message, { duration: 15_000 });
    });
  }

  function remove() {
    if (!removal) return;
    startTransition(async () => {
      const result: ActionResult =
        removal.kind === "member" ? await removeUser(removal.id) : await cancelInvitation(removal.id);
      setRemoveOpen(false);
      if (result.ok) toast.success(removal.kind === "member" ? "Gebruiker verwijderd" : "Uitnodiging ingetrokken");
      else toast.error(result.message);
    });
  }

  return (
    <Page
      title="Gebruikers"
      description="Toegang en rechten"
      actions={
        canManage && (
          <Button size="sm" onClick={() => openPanel(null)}>
            <PlusIcon data-icon="inline-start" /> Gebruiker uitnodigen
          </Button>
        )
      }
    >
      <DataTable
        rows={members}
        columns={memberColumns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.name}
        getSearchText={(row) => `${row.name} ${row.email} ${roleLabel(row.role)}`}
        searchPlaceholder="Zoek gebruikers"
        rowActions={[
          {
            label: "Mijn account wijzigen",
            icon: PencilIcon,
            onClick: () => setAccount((current) => ({ open: true, key: current.key + 1 })),
            isVisible: (row) => row.userId === currentUserId,
          },
          { label: "Rol wijzigen", icon: PencilIcon, onClick: openPanel, isVisible: canEdit },
          { label: "Nieuw wachtwoord laten instellen", icon: KeyRoundIcon, onClick: (row) => setReset({ open: true, member: row }), isVisible: canEdit },
          {
            label: "Verwijderen",
            icon: Trash2Icon,
            onClick: (row) => askRemoval({ kind: "member", id: row.id, label: row.name }),
            isVisible: canEdit,
          },
        ]}
        emptyState={<EmptyState icon={UsersIcon} title="Geen gebruikers" description="Nodig iemand uit om samen te werken." />}
      />

      {invitations.length > 0 && (
        <DataTable
          rows={invitations}
          columns={invitationColumns}
          getRowId={(row) => row.id}
          getRowLabel={(row) => row.email}
          getSearchText={(row) => row.email}
          searchPlaceholder="Zoek uitnodigingen"
          filters={<h2 className="type-label">Openstaande uitnodigingen</h2>}
          rowActions={[
            { label: "Opnieuw mailen", icon: MailIcon, onClick: resend, isVisible: () => canMail },
            { label: "Link kopiëren", icon: LinkIcon, onClick: (row) => copyLink(row.id) },
            {
              label: "Intrekken",
              icon: Trash2Icon,
              onClick: (row) => askRemoval({ kind: "invitation", id: row.id, label: row.email }),
            },
          ]}
          emptyState={null}
        />
      )}

      {visits.length > 0 && (
        <Panel title="Ingelogd door weFactly" hint="Keren dat een beheerder van weFactly bij je bedrijf heeft meegekeken">
          <SummaryList items={visits} empty="" />
        </Panel>
      )}

      <FormPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        title={editing ? editing.name : "Gebruiker uitnodigen"}
        description={editing ? editing.email : canMail ? "De uitnodiging wordt gemaild" : "Je krijgt een link om door te sturen"}
        submitLabel={editing ? "Opslaan" : "Uitnodigen"}
        pending={pending}
        error={error}
        onSubmit={save}
      >
        <FormSection title="Toegang">
          {!editing && <TextField name="email" label="E-mailadres" type="email" required />}
          <SelectField name="role" label="Rol" required options={roles} defaultValue={editing?.role ?? "member"} />
        </FormSection>
      </FormPanel>

      {self && <AccountPanel key={account.key} open={account.open} onOpenChange={(open) => setAccount((current) => ({ ...current, open }))} user={self} />}

      <ConfirmDialog
        open={reset.open}
        onOpenChange={(open) => setReset((current) => ({ ...current, open }))}
        title="Nieuw wachtwoord laten instellen?"
        description={`${reset.member?.name ?? "Deze gebruiker"} krijgt een mail met een link die één uur werkt. Het oude wachtwoord blijft geldig tot er een nieuw is gekozen.`}
        confirmLabel="Mail versturen"
        destructive={false}
        onConfirm={sendReset}
      />

      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title={removal?.kind === "invitation" ? "Uitnodiging intrekken?" : "Gebruiker verwijderen?"}
        description={
          removal?.kind === "invitation"
            ? `De link voor ${removal.label} werkt daarna niet meer.`
            : `${removal?.label ?? "Deze gebruiker"} heeft daarna geen toegang meer tot deze organisatie.`
        }
        confirmLabel={removal?.kind === "invitation" ? "Intrekken" : "Verwijderen"}
        onConfirm={remove}
      />
    </Page>
  );
}
