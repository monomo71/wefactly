"use client";

import { useState, useTransition } from "react";
import { BlocksIcon, Building2Icon } from "lucide-react";
import { toast } from "sonner";

import { DataTable, type Column } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { FormSection, SwitchField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Page } from "@/components/template/page";
import { StatTiles } from "@/components/template/stat-tiles";
import { addonModules } from "@/lib/modules";

import { setOrganizationModules } from "./actions";

type Organization = {
  id: string;
  name: string;
  createdAt: number;
  createdLabel: string;
  memberCount: number;
  modules: string[];
};

const columns: Column<Organization>[] = [
  { id: "name", header: "Naam", cell: (row) => <span className="font-medium">{row.name}</span>, sortValue: (row) => row.name },
  { id: "members", header: "Gebruikers", cell: (row) => row.memberCount, sortValue: (row) => row.memberCount },
  {
    id: "modules",
    header: "Modules",
    cell: (row) => addonModules.filter((item) => row.modules.includes(item.key)).map((item) => item.name).join(", ") || "-",
    sortValue: (row) => row.modules.length,
  },
  { id: "createdAt", header: "Sinds", cell: (row) => row.createdLabel, sortValue: (row) => row.createdAt },
];

export function OrganizationsView({ organizations, userCount, lastBackup }: { organizations: Organization[]; userCount: number; lastBackup: string }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Organization | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function save(data: FormData) {
    if (!selected) return;
    const modules = addonModules.filter((item) => data.has(item.key)).map((item) => item.key);
    startTransition(async () => {
      const result = await setOrganizationModules(selected.id, modules);
      if (!result.ok) return setError(result.message);
      toast.success("Modules opgeslagen");
      setOpen(false);
    });
  }

  return (
    <Page title="Organisaties" description="Alle klanten van weFactly">
      <StatTiles
        stats={[
          { label: "Organisaties", value: organizations.length },
          { label: "Gebruikers", value: userCount },
          { label: "Actieve modules", value: organizations.reduce((total, item) => total + item.modules.length, 0) },
          { label: "Laatste goede back-up", value: lastBackup },
        ]}
      />
      <DataTable
        rows={organizations}
        columns={columns}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.name}
        getSearchText={(row) => row.name}
        searchPlaceholder="Zoek organisaties"
        rowActions={[
          {
            label: "Modules beheren",
            icon: BlocksIcon,
            onClick: (row) => {
              setSelected(row);
              setError(undefined);
              setOpen(true);
            },
          },
        ]}
        emptyState={<EmptyState icon={Building2Icon} title="Nog geen organisaties" description="Ze verschijnen hier zodra iemand zich registreert." />}
      />
      <FormPanel
        open={open}
        onOpenChange={setOpen}
        title={selected?.name ?? "Organisatie"}
        description="Modules aan of uit"
        pending={pending}
        error={error}
        onSubmit={save}
      >
        <FormSection title="Modules">
          {addonModules.map((item) => (
            <SwitchField
              key={item.key}
              name={item.key}
              label={item.name}
              description={`${item.description}. Nog niet gebouwd.`}
              defaultChecked={selected?.modules.includes(item.key)}
            />
          ))}
        </FormSection>
      </FormPanel>
    </Page>
  );
}
