"use client";

import { useState, useTransition } from "react";
import { CornerDownRightIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { Page } from "@/components/template/page";
import type { RedirectRow } from "@/lib/website/addresses";

import { deleteRedirect } from "../findability-actions";

export function RedirectsView({ redirects }: { redirects: RedirectRow[] }) {
  const [chosen, setChosen] = useState<RedirectRow | null>(null);
  const [, startTransition] = useTransition();
  return (
    <Page title="Oude adressen" description="Sturen bezoekers door naar het nieuwe adres">
      <DataTable
        rows={redirects}
        columns={[
          { id: "path", header: "Oud adres", cell: (row) => <span className="font-medium">/{row.path}</span>, sortValue: (row) => row.path },
          { id: "target", header: "Gaat nu naar", cell: (row) => `/${row.target}`, sortValue: (row) => row.target },
          { id: "moved", header: "Sinds", cell: (row) => row.movedLabel, sortValue: (row) => row.movedAt },
        ]}
        getRowId={(row) => row.id}
        getRowLabel={(row) => `/${row.path}`}
        getSearchText={(row) => `${row.path} ${row.target} ${row.title}`}
        searchPlaceholder="Zoek adressen"
        rowActions={[{ label: "Verwijderen", icon: Trash2Icon, onClick: setChosen }]}
        emptyState={<EmptyState icon={CornerDownRightIcon} title="Geen oude adressen" description="Verander je het adres van een pagina die online heeft gestaan, dan komt het oude adres hier vanzelf bij." />}
      />
      <ConfirmDialog
        open={chosen !== null}
        onOpenChange={(open) => !open && setChosen(null)}
        title="Niet meer doorsturen?"
        description={`Wie /${chosen?.path ?? ""} nog opent of heeft bewaard, krijgt een melding dat de pagina niet bestaat.`}
        confirmLabel="Verwijderen"
        destructive
        onConfirm={() => {
          if (!chosen) return;
          const { id } = chosen;
          setChosen(null);
          startTransition(async () => {
            const result = await deleteRedirect(id);
            if (result.ok) toast.success("Oud adres verwijderd");
            else toast.error(result.message);
          });
        }}
      />
    </Page>
  );
}
