"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { formatDate } from "@/lib/dates";
import { countInvoices, type InvoiceQuota } from "@/lib/invoice-quota";

/**
 * De keuze als de facturen van deze maand op zijn: een ander pakket of wachten.
 * `check` geeft false en opent het venster als er geen factuur meer bij kan. Zet `dialog` één keer in de pagina.
 */
export function useQuotaDialog(quota: InvoiceQuota | null, kept: string) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function check() {
    if (!quota?.isReached) return true;
    setOpen(true);
    return false;
  }

  const dialog = quota && (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title="Je facturen voor deze maand zijn op"
      description={`Met ${quota.planName} maak je ${countInvoices(quota.limit)} per maand definitief. Kies een ander pakket, of wacht tot ${formatDate(quota.resetsOn, "long")}. ${kept}`}
      confirmLabel="Pakketten bekijken"
      cancelLabel="Wachten"
      destructive={false}
      onConfirm={() => router.push("/instellingen/pakket")}
    />
  );
  return { check, dialog };
}
