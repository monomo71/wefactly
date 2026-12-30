"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CopyIcon, EyeIcon, MailIcon, PencilIcon, SendIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { DataTable } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { Page } from "@/components/template/page";
import { Button } from "@/components/ui/button";
import type { Audience } from "@/lib/newsletter-rules";
import type { NewsletterRow } from "@/lib/newsletter-store";

import { addNewsletter, removeNewsletter } from "./actions";
import { SendPanel } from "./send-panel";

type Row = NewsletterRow & { lastSent: string };
type NewslettersViewProps = { newsletters: Row[]; audiences: Record<Audience, number>; today: string; isLimited: boolean };

/** Alle nieuwsbrieven, om te maken, te bekijken en te versturen. */
export function NewslettersView({ newsletters, audiences, today, isLimited }: NewslettersViewProps) {
  const router = useRouter();
  const [sending, setSending] = useState<{ open: boolean; row?: Row; key: number }>({ open: false, key: 0 });
  const [deleting, setDeleting] = useState<NewsletterRow | null>(null);
  const [pending, startTransition] = useTransition();
  const edit = (id: string) => router.push(`/beheer/website/nieuwsbrieven/${id}`);

  function add(copyOf?: string) {
    startTransition(async () => {
      const result = await addNewsletter(copyOf);
      if (result.ok) edit(result.id);
      else toast.error(result.message);
    });
  }

  return (
    <Page title="Nieuwsbrieven" description="Maken, bekijken en versturen" actions={<Button size="sm" disabled={pending} onClick={() => add()}>Nieuwe nieuwsbrief</Button>}>
      <DataTable
        rows={newsletters}
        columns={[
          { id: "subject", header: "Onderwerp", cell: (row) => <span className="font-medium">{row.subject}</span>, sortValue: (row) => row.subject },
          { id: "saved", header: "Laatst gewijzigd", cell: (row) => row.savedLabel, sortValue: (row) => row.savedAt },
          { id: "sent", header: "Laatst verstuurd", cell: (row) => row.lastSent || "Nog niet" },
        ]}
        getRowId={(row) => row.id}
        getRowLabel={(row) => row.subject}
        getSearchText={(row) => row.subject}
        searchPlaceholder="Zoek nieuwsbrief"
        rowActions={[
          { label: "Bewerken", icon: PencilIcon, onClick: (row) => edit(row.id) },
          { label: "Versturen", icon: SendIcon, onClick: (row) => setSending(({ key }) => ({ open: true, row, key: key + 1 })) },
          { label: "Voorbeeld", icon: EyeIcon, onClick: (row) => window.open(`/api/beheer/nieuwsbrieven/${row.id}`, "_blank") },
          { label: "Dupliceren", icon: CopyIcon, onClick: (row) => add(row.id) },
          { label: "Verwijderen", icon: Trash2Icon, onClick: setDeleting },
        ]}
        emptyState={<EmptyState icon={MailIcon} title="Nog geen nieuwsbrieven" description="Een nieuwe begint met een voorbeeld dat je aanpast." />}
      />
      {sending.row && (
        <SendPanel
          key={sending.key}
          open={sending.open}
          onOpenChange={(open) => setSending((current) => ({ ...current, open }))}
          newsletter={sending.row}
          audiences={audiences}
          today={today}
          isLimited={isLimited}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Nieuwsbrief verwijderen?"
        description={`${deleting?.subject ?? ""} verdwijnt. Dit kun je niet terugdraaien.`}
        confirmLabel="Verwijderen"
        destructive
        onConfirm={() => {
          if (!deleting) return;
          const { id } = deleting;
          setDeleting(null);
          startTransition(async () => {
            const result = await removeNewsletter(id);
            if (result.ok) toast.success("Nieuwsbrief verwijderd");
            else toast.error(result.message);
          });
        }}
      />
    </Page>
  );
}
