"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRingIcon, CheckIcon, CopyIcon, EyeIcon, FileMinusIcon, MailIcon, PencilIcon, PlusIcon, ReceiptIcon, StampIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/template/confirm-dialog";
import { DataTable, type Column } from "@/components/template/data-table";
import { DocumentViewer } from "@/components/template/document-viewer";
import { EmptyState } from "@/components/template/empty-state";
import { GroupFilter } from "@/components/template/group-filter";
import { Page } from "@/components/template/page";
import { StatusPill, type Tone } from "@/components/template/status-pill";
import { StatTiles } from "@/components/template/stat-tiles";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import type { DocumentOptions } from "@/lib/document-lines";
import type { FormResult } from "@/lib/form-result";
import { getDue, getInvoiceStatus, invoiceStatuses, type InvoiceStatus, openAmount } from "@/lib/invoice";
import type { InvoiceQuota } from "@/lib/invoice-quota";
import { formatEuro } from "@/lib/price";
import { reminderLabels, type ReminderSettings } from "@/lib/reminders";

import { MailedOn, useSendPanel } from "../_mail/send-panel";
import { useQuotaDialog } from "../_plan/quota-dialog";
import { createCreditInvoice, deleteInvoice, finalizeInvoice, getInvoiceCopy, removePayment } from "./actions";
import { CreditPanel } from "./credit-panel";
import type { Invoice, InvoiceCopy } from "./invoice";
import { InvoicePanel } from "./invoice-panel";
import { PaymentPanel } from "./payment-panel";
import { ReminderPanel } from "./reminder-panel";

type InvoicesViewProps = {
  invoices: Invoice[];
  options: DocumentOptions;
  /** Null als er geen limiet is. */
  quota: InvoiceQuota | null;
  defaults: { vatRate: number; paymentTermDays: number };
  today: string;
  canMail: boolean;
  reminderSettings: ReminderSettings;
  /** Factuur waarvan het herinneringspaneel meteen opengaat. */
  remindId?: string;
  /** Factuur die meteen in het paneel opengaat. */
  openId?: string;
};

type Confirmation = "finalize" | "send" | "credit" | "undoPayment" | "delete";

const tones: Record<InvoiceStatus, Tone> = {
  draft: "neutral",
  open: "amber",
  sent: "blue",
  partial: "amber",
  overdue: "red",
  collection: "red",
  paid: "green",
  credited: "purple",
  offset: "purple",
};
const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + Math.round(amount * 100), 0) / 100;

export function InvoicesView({ invoices, options, quota, defaults, today, canMail, reminderSettings, openId, remindId }: InvoicesViewProps) {
  const router = useRouter();
  // Een nieuw nummer per keer openen geeft elk paneel een schone start.
  const [panel, setPanel] = useState<{ open: boolean; key: number; invoice: Invoice | null; copy: InvoiceCopy | null }>({ open: false, key: 0, invoice: null, copy: null });
  const [viewer, setViewer] = useState<{ open: boolean; invoice: Invoice | null }>({ open: false, invoice: null });
  // Een melding verwijst met ?bekijk= naar één factuur.
  const [shownId, setShownId] = useState<string>();
  if (openId !== shownId) {
    setShownId(openId);
    const found = invoices.find((item) => item.id === openId);
    if (found) setViewer({ open: true, invoice: found });
  }
  const [payment, setPayment] = useState<{ open: boolean; key: number; invoice: Invoice | null }>({ open: false, key: 0, invoice: null });
  const [reminder, setReminder] = useState<{ open: boolean; key: number; id: string }>({ open: false, key: 0, id: "" });
  const [remindedId, setRemindedId] = useState<string>();
  if (remindId !== remindedId) {
    setRemindedId(remindId);
    if (invoices.some((item) => item.id === remindId && getDue(item, today))) setReminder((state) => ({ open: true, key: state.key + 1, id: remindId ?? "" }));
  }
  const [confirm, setConfirm] = useState<{ open: boolean; kind: Confirmation; id: string; invoice?: Invoice }>({ open: false, kind: "delete", id: "" });
  const [credit, setCredit] = useState({ open: false, key: 0 });
  const [statusFilter, setStatusFilter] = useState("");
  const [pending, startTransition] = useTransition();
  const mail = useSendPanel("invoice", canMail);
  const limit = useQuotaDialog(quota, "Je concept blijft bewaard.");

  const statusOf = (invoice: Invoice) => getInvoiceStatus(invoice, today);
  const numberOf = (invoice: Invoice) => invoice.number ?? "Concept";
  const unsettled = invoices.filter((invoice) => invoice.status === "final" && !invoice.settledOn);
  const visible = statusFilter ? invoices.filter((invoice) => statusOf(invoice) === statusFilter) : invoices;
  const openPanel = (invoice: Invoice | null, copy: InvoiceCopy | null = null) => setPanel((current) => ({ open: true, key: current.key + 1, invoice, copy }));
  const ask = (kind: Confirmation) => (invoice: Invoice) => setConfirm({ open: true, kind, id: invoice.id, invoice });
  /** Een creditfactuur telt niet mee voor de limiet. */
  const mayFinalize = (id: string) => Boolean(invoices.find((item) => item.id === id)?.creditsInvoiceId) || limit.check();
  /** Een concept wordt eerst definitief, want alleen dan heeft de factuur een nummer. */
  const askSend = (id: string, invoice?: Invoice) => {
    if (mail.checkSetup() && mayFinalize(id)) setConfirm({ open: true, kind: "send", id, invoice });
  };

  function duplicate(invoice: Invoice) {
    if (pending) return;
    startTransition(async () => {
      const result = await getInvoiceCopy(invoice.id);
      if (result.ok) openPanel(null, result.copy);
      else toast.error(result.message);
    });
  }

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
          <StatusPill tone={tones[statusOf(invoice)]}>{invoiceStatuses[statusOf(invoice)]}</StatusPill>
          {invoice.reminders[0] && !invoice.settledOn && !invoice.inCollection ? (
            <span className="text-xs text-muted-foreground">{reminderLabels[invoice.reminders[0].step]} {formatDate(invoice.reminders[0].sentOn)}</span>
          ) : (
            <MailedOn date={invoice.mailedOn} />
          )}
        </span>
      ),
      sortValue: (invoice) => invoiceStatuses[statusOf(invoice)],
    },
    { id: "totalExcl", header: "Excl. btw", align: "right", cell: (invoice) => formatEuro(invoice.totalExcl), sortValue: (invoice) => invoice.totalExcl },
    { id: "totalIncl", header: "Incl. btw", align: "right", cell: (invoice) => (
        <span className="flex flex-col items-end">
          <span>{formatEuro(invoice.totalIncl)}</span>
          {invoice.paidTotal !== 0 && !invoice.settledOn && <span className="text-xs text-muted-foreground">nog {formatEuro(openAmount(invoice))}</span>}
        </span>
      ), sortValue: (invoice) => invoice.totalIncl },
  ];

  // Een net opgeslagen concept staat alleen in de lijst.
  const current = confirm.invoice ?? invoices.find((invoice) => invoice.id === confirm.id);
  const confirmations: Record<Confirmation, { title: string; description: string; label: string; done: string; destructive: boolean; run: (id: string) => Promise<FormResult> }> = {
    finalize: {
      title: "Factuur definitief maken?",
      description: `${current?.customerName ?? ""}, ${formatEuro(current?.totalIncl ?? 0)}, factuurdatum ${current ? formatDate(current.invoiceDate) : ""}. De factuur krijgt een nummer en kan daarna niet meer worden gewijzigd of verwijderd.`,
      label: "Definitief maken",
      done: "Factuur is definitief",
      destructive: false,
      run: finalizeInvoice,
    },
    send: {
      title: "Factuur definitief maken en versturen?",
      description: `${current?.customerName ?? ""}, ${formatEuro(current?.totalIncl ?? 0)}, factuurdatum ${current ? formatDate(current.invoiceDate) : ""}. De factuur krijgt een nummer en kan daarna niet meer worden gewijzigd. Daarna zie je de e-mail en kun je die nog aanpassen.`,
      label: "Definitief maken en doorgaan",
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
      description: `De laatste betaling van ${current?.number ?? "de factuur"} vervalt${current?.payments[0] ? `: ${formatEuro(Math.abs(current.payments[0].amount))} op ${formatDate(current.payments[0].paidOn)}` : ""}. Dat bedrag staat daarna weer open.`,
      label: "Ongedaan maken",
      done: "Betaling ongedaan gemaakt",
      destructive: true,
      run: (id) => removePayment(id, current?.payments[0]?.id ?? ""),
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
    if (!confirm.id) return;
    startTransition(async () => {
      const result = await confirmation.run(confirm.id);
      setConfirm((state) => ({ ...state, open: false }));
      if (result.ok) {
        const canSend = confirm.kind === "finalize";
        toast.success(confirmation.done, canSend ? { duration: 10_000, action: { label: "Versturen", onClick: () => mail.open(confirm.id) } } : undefined);
        if (confirm.kind === "send") mail.open(confirm.id);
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
  const canCredit = (invoice: Invoice) => !isDraft(invoice) && !invoice.creditsInvoiceId && invoice.settledBy !== "credit";

  return (
    <Page
      title="Facturen"
      description="Facturen, creditfacturen en betalingen"
      actions={
        <>
          <Button variant="outline" size="sm" onClick={() => setCredit((current) => ({ open: true, key: current.key + 1 }))}>
            <FileMinusIcon data-icon="inline-start" /> Creditnota
          </Button>
          {newButton}
        </>
      }
    >
      <StatTiles
        stats={[
          { label: "Openstaand", value: formatEuro(sum(unsettled.map(openAmount))) },
          { label: "Verlopen", value: formatEuro(sum(unsettled.map((invoice) => getDue(invoice, today)?.amount ?? 0))) },
          { label: "Concepten", value: invoices.filter(isDraft).length },
          ...(quota ? [{ label: "Definitief deze maand", value: `${quota.used} van ${quota.limit}`, hint: quota.isReached ? `Weer ruimte vanaf ${formatDate(quota.resetsOn, "long")}` : undefined }] : []),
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
          { label: "Bekijken", icon: EyeIcon, onClick: (invoice) => setViewer({ open: true, invoice }) },
          { label: "Versturen per e-mail", icon: MailIcon, onClick: (invoice) => (isDraft(invoice) ? askSend(invoice.id, invoice) : mail.open(invoice.id)) },
          { label: "Bewerken", icon: PencilIcon, isVisible: isDraft, onClick: (invoice) => openPanel(invoice) },
          { label: "Dupliceren", icon: CopyIcon, isVisible: (invoice) => !invoice.creditsInvoiceId, onClick: duplicate },
          { label: "Definitief maken", icon: StampIcon, isVisible: isDraft, onClick: (invoice) => mayFinalize(invoice.id) && ask("finalize")(invoice) },
          { label: "Verwijderen", icon: Trash2Icon, isVisible: isDraft, onClick: ask("delete") },
          {
            label: "Betaling vastleggen",
            icon: CheckIcon,
            isVisible: (invoice) => !isDraft(invoice) && !invoice.settledOn,
            onClick: (invoice) => setPayment((state) => ({ open: true, key: state.key + 1, invoice })),
          },
          { label: "Betaling ongedaan maken", icon: Undo2Icon, isVisible: (invoice) => invoice.payments.length > 0 && !invoice.payments[0].isLocked, onClick: ask("undoPayment") },
          {
            label: "Herinnering of aanmaning",
            icon: BellRingIcon,
            isVisible: (invoice) => getDue(invoice, today) !== null,
            onClick: (invoice) => setReminder((state) => ({ open: true, key: state.key + 1, id: invoice.id })),
          },
          {
            label: "Crediteren",
            icon: FileMinusIcon,
            isVisible: canCredit,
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
      <DocumentViewer
        open={viewer.open}
        onOpenChange={(open) => {
          setViewer((state) => ({ ...state, open }));
          if (!open && openId) router.replace("/facturen", { scroll: false });
        }}
        title={viewer.invoice?.number ?? "Conceptfactuur"}
        description={viewer.invoice?.customerName ?? ""}
        url={viewer.invoice ? `/api/facturen/${viewer.invoice.id}/pdf` : ""}
      />
      <InvoicePanel
        key={`factuur-${panel.key}`}
        open={panel.open}
        onOpenChange={(open) => setPanel((state) => ({ ...state, open }))}
        onSend={askSend}
        invoice={panel.invoice}
        copy={panel.copy}
        options={options}
        defaults={defaults}
        today={today}
      />
      <CreditPanel
        key={`credit-${credit.key}`}
        open={credit.open}
        onOpenChange={(open) => setCredit((state) => ({ ...state, open }))}
        invoices={invoices.filter(canCredit)}
      />
      <PaymentPanel
        key={`betaling-${payment.key}`}
        open={payment.open}
        onOpenChange={(open) => setPayment((state) => ({ ...state, open }))}
        invoice={payment.invoice}
        onMail={(id) => mail.open(id, { type: "thanks" })}
        today={today}
      />
      <ReminderPanel
        key={`herinnering-${reminder.key}`}
        open={reminder.open}
        onOpenChange={(open) => {
          setReminder((state) => ({ ...state, open }));
          if (!open && remindId) router.replace("/facturen", { scroll: false });
        }}
        invoice={invoices.find((item) => item.id === reminder.id) ?? null}
        settings={reminderSettings}
        today={today}
        onMail={(id, step, costs) => mail.open(id, { type: "reminder", step, costs })}
      />
      {mail.panel}
      {limit.dialog}
      <ConfirmDialog
        open={confirm.open && current !== undefined}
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
