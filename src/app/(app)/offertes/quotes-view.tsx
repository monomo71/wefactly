"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRingIcon, CopyIcon, EyeIcon, FileTextIcon, MailIcon, PencilIcon, PlusIcon, ReceiptIcon, SendIcon, ThumbsDownIcon, ThumbsUpIcon, Trash2Icon, Undo2Icon } from "lucide-react";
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
import type { InvoiceQuota } from "@/lib/invoice-quota";
import { formatEuro } from "@/lib/price";

import { MailedOn, useSendPanel } from "../_mail/send-panel";
import { useQuotaDialog } from "../_plan/quota-dialog";
import { createInvoiceFromQuote, deleteQuote, getQuoteCopy, setQuoteStatus } from "./actions";
import { getQuoteStatus, type Quote, type QuoteCopy, type QuoteState, quoteStatuses, type QuoteStatus, quoteTransitions } from "./quote";
import { QuotePanel } from "./quote-panel";

type QuotesViewProps = { quotes: Quote[]; options: DocumentOptions; quota: InvoiceQuota | null; defaults: { vatRate: number; validUntil: string }; today: string; canMail: boolean; openId?: string };

const tones: Record<QuoteStatus, Tone> = { draft: "neutral", sent: "blue", expired: "red", accepted: "green", declined: "amber", invoiced: "purple" };
const sum = (quotes: Quote[]) => quotes.reduce((total, quote) => total + Math.round(quote.totalIncl * 100), 0) / 100;

export function QuotesView({ quotes, options, quota, defaults, today, canMail, openId }: QuotesViewProps) {
  const router = useRouter();
  // Een nieuw nummer per keer openen geeft elk paneel een schone start.
  const [panel, setPanel] = useState<{ open: boolean; key: number; quote: Quote | null; copy: QuoteCopy | null }>({ open: false, key: 0, quote: null, copy: null });
  const [viewer, setViewer] = useState<{ open: boolean; quote: Quote | null }>({ open: false, quote: null });
  // Een melding verwijst met ?bekijk= naar één offerte.
  const [shownId, setShownId] = useState<string>();
  if (openId !== shownId) {
    setShownId(openId);
    const found = quotes.find((item) => item.id === openId);
    if (found) setViewer({ open: true, quote: found });
  }
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState<Quote | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [pending, startTransition] = useTransition();
  const mail = useSendPanel("quote", canMail);
  const limit = useQuotaDialog(quota, "Offertes maken en versturen kan gewoon door.");

  const statusOf = (quote: Quote) => getQuoteStatus(quote, today);
  const withStatus = (status: QuoteStatus) => quotes.filter((quote) => statusOf(quote) === status);
  const visible = statusFilter ? withStatus(statusFilter as QuoteStatus) : quotes;
  const openPanel = (quote: Quote | null, copy: QuoteCopy | null = null) => setPanel((current) => ({ open: true, key: current.key + 1, quote, copy }));

  function run(action: () => Promise<FormResult>, done: string, afterwards?: () => void) {
    if (pending) return;
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(done);
      afterwards?.();
    });
  }

  function duplicate(quote: Quote) {
    if (pending) return;
    startTransition(async () => {
      const result = await getQuoteCopy(quote.id);
      if (result.ok) openPanel(null, result.copy);
      else toast.error(result.message);
    });
  }

  const canBecome = (next: QuoteState) => (quote: Quote) => !quote.hasInvoice && quoteTransitions[quote.status].includes(next);
  const moveTo = (next: QuoteState, done: string) => (quote: Quote) => run(() => setQuoteStatus(quote.id, next), done);
  const isDraft = (quote: Quote) => quote.status === "draft";

  const columns: Column<Quote>[] = [
    { id: "number", header: "Nummer", cell: (quote) => <span className="font-medium tabular-nums">{quote.number}</span>, sortValue: (quote) => quote.number },
    { id: "customer", header: "Klant", cell: (quote) => <span className="block max-w-72 truncate">{quote.customerName}</span>, sortValue: (quote) => quote.customerName },
    { id: "quoteDate", header: "Datum", cell: (quote) => formatDate(quote.quoteDate), sortValue: (quote) => quote.quoteDate },
    { id: "validUntil", header: "Geldig tot", cell: (quote) => formatDate(quote.validUntil), sortValue: (quote) => quote.validUntil },
    {
      id: "status",
      header: "Status",
      cell: (quote) => (
        <span className="flex flex-col items-start gap-1">
          <StatusPill tone={tones[statusOf(quote)]}>{quoteStatuses[statusOf(quote)]}</StatusPill>
          <MailedOn date={quote.mailedOn} />
        </span>
      ),
      sortValue: (quote) => quoteStatuses[statusOf(quote)],
    },
    { id: "totalExcl", header: "Excl. btw", align: "right", cell: (quote) => formatEuro(quote.totalExcl), sortValue: (quote) => quote.totalExcl },
    { id: "totalIncl", header: "Incl. btw", align: "right", cell: (quote) => formatEuro(quote.totalIncl), sortValue: (quote) => quote.totalIncl },
  ];

  const newButton = (
    <Button size="sm" onClick={() => openPanel(null)}>
      <PlusIcon data-icon="inline-start" /> Nieuwe offerte
    </Button>
  );

  return (
    <Page title="Offertes" description="Van voorstel naar factuur" actions={newButton}>
      <StatTiles
        stats={[
          { label: "Wacht op antwoord", value: formatEuro(sum(withStatus("sent"))) },
          { label: "Te factureren", value: formatEuro(sum(withStatus("accepted"))) },
          { label: "Concepten", value: withStatus("draft").length },
        ]}
      />
      <DataTable
        rows={visible}
        columns={columns}
        getRowId={(quote) => quote.id}
        getRowLabel={(quote) => `${quote.number} ${quote.customerName}`}
        getSearchText={(quote) => [quote.number, quote.customerName, quote.reference].join(" ")}
        searchPlaceholder="Zoek offertes"
        filters={
          <GroupFilter
            label="Filter op status"
            allLabel="Alle statussen"
            groups={Object.entries(quoteStatuses).map(([id, name]) => ({ id, name }))}
            value={statusFilter}
            onValueChange={setStatusFilter}
          />
        }
        rowActions={[
          { label: "Bekijken", icon: EyeIcon, onClick: (quote) => setViewer({ open: true, quote }) },
          {
            label: "Versturen per e-mail",
            icon: MailIcon,
            isVisible: (quote) => !quote.hasInvoice && quote.status !== "declined",
            onClick: (quote) => mail.open(quote.id),
          },
          {
            label: "Herinnering sturen",
            icon: BellRingIcon,
            isVisible: (quote) => !quote.hasInvoice && statusOf(quote) === "sent",
            onClick: (quote) => mail.open(quote.id, { type: "quoteReminder" }),
          },
          { label: "Bewerken", icon: PencilIcon, isVisible: isDraft, onClick: (quote) => openPanel(quote) },
          { label: "Dupliceren", icon: CopyIcon, onClick: duplicate },
          { label: "Markeer als verzonden", icon: SendIcon, isVisible: isDraft, onClick: moveTo("sent", "Offerte gemarkeerd als verzonden") },
          {
            label: "Verwijderen",
            icon: Trash2Icon,
            isVisible: isDraft,
            onClick: (quote) => {
              setDeleting(quote);
              setDeleteOpen(true);
            },
          },
          {
            label: "Factuur maken",
            icon: ReceiptIcon,
            isVisible: (quote) => !quote.hasInvoice && (quote.status === "sent" || quote.status === "accepted"),
            onClick: (quote) => limit.check() && run(() => createInvoiceFromQuote(quote.id), "Conceptfactuur staat klaar", () => router.push("/facturen")),
          },
          { label: "Geaccepteerd", icon: ThumbsUpIcon, isVisible: canBecome("accepted"), onClick: moveTo("accepted", "Offerte is geaccepteerd") },
          { label: "Afgewezen", icon: ThumbsDownIcon, isVisible: canBecome("declined"), onClick: moveTo("declined", "Offerte is afgewezen") },
          { label: "Terug naar concept", icon: Undo2Icon, isVisible: canBecome("draft"), onClick: moveTo("draft", "Offerte is weer een concept") },
          {
            label: "Terug naar verzonden",
            icon: Undo2Icon,
            isVisible: (quote) => !isDraft(quote) && canBecome("sent")(quote),
            onClick: moveTo("sent", "Offerte wacht weer op antwoord"),
          },
        ]}
        emptyState={
          quotes.length === 0 ? (
            <EmptyState icon={FileTextIcon} title="Nog geen offertes" description="Maak je eerste offerte." action={newButton} />
          ) : (
            <EmptyState icon={FileTextIcon} title="Geen offertes" description="Er zijn geen offertes met deze status." />
          )
        }
      />
      <DocumentViewer
        open={viewer.open}
        onOpenChange={(open) => {
          setViewer((state) => ({ ...state, open }));
          if (!open && openId) router.replace("/offertes", { scroll: false });
        }}
        title={viewer.quote?.number ?? ""}
        description={viewer.quote?.customerName ?? ""}
        url={viewer.quote ? `/api/offertes/${viewer.quote.id}/pdf` : ""}
      />
      <QuotePanel
        key={panel.key}
        open={panel.open}
        onOpenChange={(open) => setPanel((state) => ({ ...state, open }))}
        onSend={mail.open}
        quote={panel.quote}
        copy={panel.copy}
        options={options}
        defaults={defaults}
        today={today}
      />
      {mail.panel}
      {limit.dialog}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Offerte verwijderen?"
        description={`${deleting?.number ?? "Deze offerte"} voor ${deleting?.customerName ?? "deze klant"} wordt definitief verwijderd.`}
        confirmLabel="Verwijderen"
        onConfirm={() => {
          setDeleteOpen(false);
          if (deleting) run(() => deleteQuote(deleting.id), "Offerte verwijderd");
        }}
      />
    </Page>
  );
}
