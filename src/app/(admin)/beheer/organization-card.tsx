"use client";

import { SummaryList } from "@/components/template/summary-list";
import { TrendChart } from "@/components/template/trend-chart";
import { DetailList, DetailSection, ViewPanel } from "@/components/template/view-panel";
import { Button } from "@/components/ui/button";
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
};

/** Eén bedrijf dat weFactly gebruikt: contact, gebruik en gebruikers. Zonder bedragen of klantgegevens. */
export function OrganizationCard({ open, onOpenChange, organization, details, onEdit }: OrganizationCardProps) {
  const contact = details?.contact;
  return (
    <ViewPanel
      open={open}
      onOpenChange={onOpenChange}
      title={organization?.name ?? ""}
      description={organization ? `Sinds ${formatDay(organization.createdAt)}` : ""}
      actions={organization && <Button size="sm" onClick={() => onEdit(organization)}>Modules beheren</Button>}
    >
      {organization && !details && <p role="status" className="text-sm text-muted-foreground">Gegevens ophalen...</p>}
      {organization && details && (
        <>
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
                { label: "Modules", value: addonModules.filter((item) => organization.modules.includes(item.key)).map((item) => item.name).join(", ") },
              ]}
            />
          </DetailSection>
          <DetailSection title="Gebruikers">
            <SummaryList
              items={details.users.map((item) => ({ id: item.id, title: item.name, detail: `${item.email} (${roleLabel(item.role).toLowerCase()})`, value: item.lastActiveAt ? `Actief op ${formatDay(item.lastActiveAt.getTime())}` : "Nog niet actief" }))}
              empty="Geen gebruikers."
            />
          </DetailSection>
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
