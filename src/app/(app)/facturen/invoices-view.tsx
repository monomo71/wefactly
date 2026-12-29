"use client";

import { useState, useTransition } from "react";
import { CheckIcon, FileMinusIcon, FileTextIcon, MailIcon, PencilIcon, PlusIcon, ReceiptIcon, StampIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { DataTable, type Column } from "@/components/template/data-table";
import { EmptyState } from "@/components/template/empty-state";
import { GroupFilter } from "@/components/template/group-filter";
import { Page } from "@/components/template/page";
import { StatTiles } from "@/components/template/stat-tiles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import type { DocumentOptions } from "@/lib/document-lines";
import type { FormResult } from "@/lib/form-result";
import { getInvoiceStatus, invoiceStatuses, type InvoiceStatus } from "@/lib/invoice";
import { formatEuro } from "@/lib/price";

import { MailedOn, useSendPanel } from "../_mail/send-panel";
import { createCreditInvoice, deleteInvoice, finalizeInvoice, setInvoicePaid } from "./actions";
import type { Invoice } from "./invoice";
import { InvoicePanel } from "./invoice-panel";
import { PaymentPanel } from "./payment-panel";

type InvoicesViewProps = {
  invoices: Invoice[];
  options: DocumentOptions;
  defaults: { vatRate: number; paymentTermDays: number };
  today: string;
};

type Confirmation = "finalize" | "credit" | "undoPayment" | "delete";

const badgeVariant = (status: InvoiceStatus) => (status === "overdue" ? "destructive" : status === "open" ? "default" : "secondary");
const sum = (invoices: Invoice[]) => invoices.reduce((total, invoice) => total + Math.round(invoice.totalIncl * 100), 0) / 100;

export function InvoicesView({ invoices, options, defaults, today }: InvoicesViewProps) {
  // Een nieuw nummer per keer openen geeft elk paneel een schone start.
  const [panel, setPanel] = useState<{ open: boolean; key: number; invoice: Invoice | null }>({ open: false, key: 0, invoice: null });
  const [payment, setPayment] = useState<{ open: boolean; key: number; invoice: Invoice | null }>({ open: false, key: 0, invoice: null });
  const [confirm, setConfirm] = useState<{ open: boolean; kind: Confirmation; invoice: Invoice | null }>({ open: false, kind: "delete", invoice: null });
  const [statusFilter, setStatusFilter] = useState("");
  const [, startTransition] = useTransition();
  const mail = useSendPanel("invoice");

  const statusOf = (invoice: Invoice) => getInvoiceStatus(invoice, today);
  const numberOf = (invoice: Invoice) => invoice.number ?? "Concept";
  const unsettled = invoices.filter((invoice) => invoice.status === "final" && !invoice.settledOn);
  const visible = statusFilter ? invoices.filter((invoice) => statusOf(invoice) === statusFilter) : invoices;
  const openPanel = (invoice: Invoice | null) => setPanel((current) => ({ open: true, key: current.key + 1, invoice }));
  const ask = (kind: Confirmation) => (invoice: Invoice) => setConfirm({ open: true, kind, invoice });

  const columns: Column<Invoice>[] = [
    { id: "number", header: "Nummer", cell: (invoice) => <span className="font-medium tabular-nums">{numberOf(invoice)}</span>, sortValue: numberOf },
    {
      id: "customer",
      header: "Klant",
      cell: (invoice) => (
        <span className="flex max-w-72 flex-col">
          <span className="truncate">{invoice.customerName}</span>
          {invoice.creditsInvoiceId && (
            <span className="text-xs text-muted-foreground">
              Credit op {invoices.find((item) => item.id === invoice.creditsInvoiceId)?.number}
            </span>
          )}
        </span>
      ),
      sortValue: (invoice) => invoice.customerName,
    },
    { id: "invoiceDate", header: "Datum", cell: (invoice) => formatDate(invoice.invoiceDate), sortValue: (invoice) => invoice.invoiceDate },
    { id: "dueDate", header: "Vervalt", cell: (invoice) => (invoice.creditsInvoiceId ? "-" : formatDate(invoice.dueDate)), sortValue: (invoice) => invoice.dueDate },
    {
      id: "status",
      header: "Status",
      cell: (invoice) => (
        <span className="flex flex-col items-start gap-1">
          <Badge variant={badgeVariant(statusOf(invoice))}>{invoiceStatuses[statusOf(invoice)]}</Badge>
          <MailedOn date={invoice.mailedOn} />
        </span>
      ),
      sortValue: (invoice) => invoiceStatuses[statusOf(invoice)],
    },
    { id: "totalExcl", header: "Excl. btw", align: "right", cell: (invoice) => formatEuro(invoice.totalExcl), sortValue: (invoice) => invoice.totalExcl },
    { id: "totalIncl", header: "Incl. btw", align: "right", cell: (invoice) => formatEuro(invoice.totalIncl), sortValue: (invoice) => invoice.totalIncl },
  ];

  const current = confirm.invoice;
  const confirmations: Record<Confirmation, { title: string; description: string; label: string; done: string; destructive: boolean; run: (id: string) => Promise<FormResult> }> = {
    finalize: {
      title: "Factuur definitief maken?",
      description: `${current?.customerName ?? ""}, ${formatEuro(current?.totalIncl ?? 0)}, factuurdatum ${current ? formatDate(current.invoiceDate) : ""}. De factuur krijgt een nummer en kan daarna niet meer worden gewijzigd of verwijderd.`,
      label: "Definitief maken",
      done: "Factuur is definitief",
      destructive: false,
      run: finalizeInvoice,
    },
    credit: {
      title: "Creditfactuur maken?",
      description: `Er komt een concept klaar te staan dat ${current?.number ?? "de factuur"} volledig crediteert. Je kunt het nog aanpassen.`,
      label: "Concept maken",
      done: "Concept-creditfactuur staat klaar",
      destructive: false,
      run: createCreditInvoice,
    },
    undoPayment: {
      title: "Betaling ongedaan maken?",
      description: `${current?.number ?? "De factuur"} staat daarna weer open.`,
      label: "Ongedaan maken",
      done: "Factuur staat weer open",
      destructive: true,
      run: (id) => setInvoicePaid(id, null),
    },
    delete: {
      title: "Concept verwijderen?",
      description: `Het concept voor ${current?.customerName ?? "deze klant"} wordt definitief verwijderd.`,
      label: "Verwijderen",
      done: "Concept verwijderd",
      destructive: true,
      run: deleteInvoice,
    },
  };
  const confirmation = confirmations[confirm.kind];

  function runConfirmed() {
    if (!current) return;
    startTransition(async () => {
      const result = await confirmation.run(current.id);
      setConfirm((state) => ({ ...state, open: false }));
      if (result.ok) {
        const canSend = confirm.kind === "finalize";
        toast.success(confirmation.done, canSend ? { duration: 10_000, action: { label: "Versturen", onClick: () => mail.open(current.id) } } : undefined);
      }
      else toast.error(result.message, { duration: 10_000 });
    });
  }

  const newButton = (
    <Button size="sm" onClick={() => openPanel(null)}>
      <PlusIcon data-icon="inline-start" /> Nieuwe factuur
    </Button>
  );
  const isDraft = (invoice: Invoice) => invoice.status === "draft";

  return (
    <Page title="Facturen" description="Facturen, creditfacturen en betalingen" actions={newButton}>
      <StatTiles
        stats={[
          { label: "Openstaand", value: formatEuro(sum(unsettled)) },
          { label: "Verlopen", value: formatEuro(sum(unsettled.filter((invoice) => statusOf(invoice) === "overdue"))) },
          { label: "Concepten", value: invoices.filter(isDraft).length },
        ]}
      />
      <DataTable
        rows={visible}
        columns={columns}
        getRowId={(invoice) => invoice.id}
        getRowLabel={(invoice) => `${numberOf(invoice)} ${invoice.customerName}`}
        getSearchText={(invoice) => [numberOf(invoice), invoice.customerName, invoice.reference].join(" ")}
        searchPlaceholder="Zoek facturen"
        filters={
          <GroupFilter
            label="Filter op status"
            allLabel="Alle statussen"
            groups={Object.entries(invoiceStatuses).map(([id, name]) => ({ id, name }))}
            value={statusFilter}
            onValueChange={setStatusFilter}
          />
        }
        rowActions={[
          { label: "Pdf openen", icon: FileTextIcon, onClick: (invoice) => window.open(`/api/facturen/${invoice.id}/pdf`, "_blank", "noopener") },
          { label: "Versturen per e-mail", icon: MailIcon, isVisible: (invoice) => !isDraft(invoice), onClick: (invoice) => mail.open(invoice.id) },
          { label: "Bewerken", icon: PencilIcon, isVisible: isDraft, onClick: openPanel },
          { label: "Definitief maken", icon: StampIcon, isVisible: isDraft, onClick: ask("finalize") },
          { label: "Verwijderen", icon: Trash2Icon, isVisible: isDraft, onClick: ask("delete") },
          {
            label: "Betaling vastleggen",
            icon: CheckIcon,
            isVisible: (invoice) => !isDraft(invoice) && !invoice.settledOn,
            onClick: (invoice) => setPayment((state) => ({ open: true, key: state.key + 1, invoice })),
          },
          { label: "Betaling ongedaan maken", icon: Undo2Icon, isVisible: (invoice) => invoice.settledBy === "payment", onClick: ask("undoPayment") },
          {
            label: "Crediteren",
            icon: FileMinusIcon,
            isVisible: (invoice) => !isDraft(invoice) && !invoice.creditsInvoiceId && invoice.settledBy !== "credit",
            onClick: ask("credit"),
          },
        ]}
        emptyState={
          invoices.length === 0 ? (
            <EmptyState icon={ReceiptIcon} title="Nog geen facturen" description="Maak je eerste factuur." action={newButton} />
          ) : (
            <EmptyState icon={ReceiptIcon} title="Geen facturen" description="Er zijn geen facturen met deze status." />
          )
        }
      />
      <InvoicePanel
        key={`factuur-${panel.key}`}
        open={panel.open}
        onOpenChange={(open) => setPanel((state) => ({ ...state, open }))}
        invoice={panel.invoice}
        options={options}
        defaults={defaults}
        today={today}
      />
      <PaymentPanel
        key={`betaling-${payment.key}`}
        open={payment.open}
        onOpenChange={(open) => setPayment((state) => ({ ...state, open }))}
        invoice={payment.invoice}
        today={today}
      />
      {mail.panel}
      <ConfirmDialog
        open={confirm.open}
        onOpenChange={(open) => setConfirm((state) => ({ ...state, open }))}
        title={confirmation.title}
        description={confirmation.description}
        confirmLabel={confirmation.label}
        destructive={confirmation.destructive}
        onConfirm={runConfirmed}
      />
    </Page>
  );
}
