"use client";

import { SummaryList } from "@/components/template/summary-list";
import { TrendChart } from "@/components/template/trend-chart";
import { DetailList, DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
import { restrictionLabels } from "@/lib/access";
import { formatDate } from "@/lib/dates";
import { addonModules } from "@/lib/modules";
import type { OrganizationDetails } from "@/lib/organizations";
import { roleLabel } from "@/lib/roles";

import type { Organization } from "./organizations-view";

const dayFormat = new Intl.DateTimeFormat("nl-NL", { dateStyle: "medium", timeZone: "Europe/Amsterdam" });
export const formatDay = (time: number | null) => (time === null ? "Onbekend" : dayFormat.format(time));

type OrganizationCardProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization: Organization | null;
  /** Null tijdens het laden. */
  details: OrganizationDetails | null;
  onEdit: (organization: Organization) => void;
  onEditPlan: (organization: Organization) => void;
  onEditAccess: (organization: Organization) => void;
  onDownload: (organization: Organization) => void;
  onVisit: (organization: Organization) => void;
  onResetLogin: (organization: Organization) => void;
  onKeep: (organization: Organization) => void;
  onAnnounceDeletion: (organization: Organization) => void;
  onCancelDeletion: (organization: Organization) => void;
  onDeleteForGood: (organization: Organization) => void;
};

/** Eén bedrijf dat weFactly gebruikt: contact, gebruik en gebruikers. Zonder bedragen of klantgegevens. */
export function OrganizationCard({ open, onOpenChange, organization, details, onEdit, onEditPlan, onEditAccess, onDownload, onVisit, onResetLogin, onKeep, onAnnounceDeletion, onCancelDeletion, onDeleteForGood }: OrganizationCardProps) {
  const contact = details?.contact;
  const isClosing = organization?.restriction?.kind === "closing";
  return (
    <ViewPanel
      open={open}
      onOpenChange={onOpenChange}
      title={organization?.name ?? ""}
      description={organization ? `Sinds ${formatDay(organization.createdAt)}` : ""}
      actions={
        organization && (
          <>
            {isClosing ? (
              <>
                <Button size="sm" variant="outline" onClick={() => onCancelDeletion(organization)}>Verwijderen terugdraaien</Button>
                <Button size="sm" variant="destructive" disabled={!details?.deletion?.isDue} onClick={() => onDeleteForGood(organization)}>Definitief verwijderen</Button>
              </>
            ) : (
              <>
                {organization.inactivity && <Button size="sm" variant="outline" onClick={() => onKeep(organization)}>Bewaren</Button>}
                <Button size="sm" variant="outline" onClick={() => onAnnounceDeletion(organization)}>Verwijderen</Button>
                <Button size="sm" variant="outline" onClick={() => onEditAccess(organization)}>{organization.restriction ? "Toegang wijzigen" : "Pauzeren of blokkeren"}</Button>
                <Button size="sm" variant="outline" onClick={() => onEditPlan(organization)}>Pakket weggeven</Button>
              </>
            )}
            <Button size="sm" variant="outline" disabled={!details} onClick={() => onDownload(organization)}>Administratie downloaden</Button>
            <Button size="sm" variant="outline" onClick={() => onEdit(organization)}>Modules beheren</Button>
            <Button size="sm" onClick={() => onVisit(organization)}>Inloggen bij bedrijf</Button>
          </>
        )
      }
    >
      {organization && !details && <p role="status" className="text-sm text-muted-foreground">Gegevens ophalen...</p>}
      {organization && details && (
        <>
          {isClosing && details.deletion && (
            <DetailSection title="Wordt verwijderd">
              <DetailList
                items={[
                  { label: "Einddatum", value: `${details.deletion.deleteOnLabel}${details.deletion.isDue ? ". Je kunt het bedrijf nu verwijderen" : ""}` },
                  { label: "Aangekondigd", value: `${formatDay(details.deletion.announcedAt)} door ${details.deletion.announcedByName}` },
                  { label: "Administratie gedownload", value: details.deletion.hasDownloaded ? "Ja, na de aankondiging" : "Nog niet" },
                  { label: "Reden", value: organization.restriction?.reason ?? null, wide: true },
                ]}
              />
            </DetailSection>
          )}
          {organization.restriction && !isClosing && (
            <DetailSection title="Toegang">
              <DetailList items={[{ label: "Nu", value: restrictionLabels[organization.restriction.kind] }, { label: "Reden", value: organization.restriction.reason, wide: true }]} />
            </DetailSection>
          )}
          {organization.inactivity && !isClosing && (
            <DetailSection title="Lang niet gebruikt">
              <DetailList
                items={[
                  { label: "Mail verstuurd", value: organization.inactivity.noticedLabel },
                  { label: "Kan reageren tot en met", value: organization.inactivity.respondByLabel },
                  { label: "Nu", value: organization.inactivity.isOverdue ? "Niemand heeft ingelogd. Kies Bewaren of Verwijderen." : "We wachten op een reactie.", wide: true },
                ]}
              />
            </DetailSection>
          )}
          <DetailSection title="Pakket">
            <DetailList
              items={[
                { label: "Nu", value: organization.planName },
                { label: "Betaald", value: organization.paidPlan ?? "Nee" },
                { label: "Weggegeven", value: !organization.gift ? "Nee" : organization.gift.until === null ? "Ja, zonder einddatum" : `${organization.gift.hasEnded ? "Afgelopen op" : "Ja, tot en met"} ${formatDate(organization.gift.until, "long")}` },
                { label: "Modules", value: addonModules.filter((item) => organization.modules.includes(item.key) || organization.planModules.includes(item.key)).map((item) => item.name).join(", ") || "Geen" },
                { label: "Notitie", value: organization.gift?.note || null, wide: true },
              ]}
            />
          </DetailSection>
          <DetailSection title="Facturen per maand">
            <TrendChart label="Aantal facturen per maand" kind="bar" unit="count" points={details.months} />
          </DetailSection>
          <DetailSection title="Gebruik">
            <DetailList
              items={[
                { label: "Laatst actief", value: formatDay(organization.lastActiveAt) },
                { label: "Facturen in totaal", value: details.totals.invoices },
                { label: "Klanten", value: details.totals.customers },
                { label: "Producten", value: details.totals.products },
                { label: "Offertes", value: details.totals.quotes },
              ]}
            />
          </DetailSection>
          <DetailSection title="Gebruikers">
            <SummaryList
              items={details.users.map((item) => ({ id: item.id, title: item.name, detail: `${item.email} (${roleLabel(item.role).toLowerCase()})`, value: item.lastActiveAt ? `Actief op ${formatDay(item.lastActiveAt.getTime())}` : "Nog niet actief" }))}
              empty="Geen gebruikers."
            />
            {details.users.length > 0 && <Button className="mt-6" size="sm" variant="outline" onClick={() => onResetLogin(organization)}>Inloggen herstellen</Button>}
          </DetailSection>
          {details.restrictions.length > 0 && (
            <DetailSection title="Toegang tot nu toe">
              <SummaryList
                items={details.restrictions.map((item) => ({
                  id: item.id,
                  title: item.reason,
                  detail: `${restrictionLabels[item.kind]} door ${item.startedByName}${item.endedAt ? `, beëindigd door ${item.endedByName}` : ""}`,
                  value: `${formatDay(item.startedAt.getTime())} t/m ${item.endedAt ? formatDay(item.endedAt.getTime()) : "nu"}`,
                }))}
                empty=""
              />
            </DetailSection>
          )}
          {details.exports.length > 0 && (
            <DetailSection title="Administratie gedownload door Beheer">
              <SummaryList items={details.exports.map((item) => ({ id: item.id, title: item.reason, detail: `${item.createdByName}, periode: ${item.period.toLowerCase()}`, value: item.createdLabel }))} empty="" />
            </DetailSection>
          )}
          {details.visits.length > 0 && (
            <DetailSection title="Ingelogd door Beheer">
              <SummaryList items={details.visits.map((item) => ({ id: item.id, title: item.reason, detail: `${item.adminName}, ${item.canEdit ? "kon ook iets wijzigen" : "alleen bekijken"}`, value: formatDay(item.startedAt.getTime()) }))} empty="" />
            </DetailSection>
          )}
          <DetailSection title="Bedrijfsgegevens">
            <DetailList
              items={[
                { label: "Bedrijfsnaam", value: contact?.companyName || organization.name },
                { label: "Plaats", value: contact?.city ?? null },
                { label: "E-mailadres", value: contact?.email ?? null, href: contact?.email ? `mailto:${contact.email}` : undefined },
                { label: "Telefoonnummer", value: contact?.phone || contact?.mobile || null },
                { label: "Website", value: contact?.website ?? null },
                { label: "KVK-nummer", value: contact?.cocNumber ?? null },
              ]}
            />
          </DetailSection>
        </>
      )}
    </ViewPanel>
  );
}
