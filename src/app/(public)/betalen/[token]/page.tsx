import type { Metadata } from "next";

import { AuthCard } from "@/components/template/auth-card";
import { DetailList } from "@/components/template/view-panel";
import { formatDate } from "@/lib/dates";
import { spacedIban } from "@/lib/document-pdf";
import { getLastAttempt, getPayable, getPaymentAccount, syncOpenPayments } from "@/lib/online-payments";
import { formatEuro } from "@/lib/price";
import { isAllowed } from "@/lib/rate-limit";
import { getRestriction } from "@/lib/restrictions";

import { PayButtons } from "./pay-buttons";
import { Refresh } from "@/components/template/refresh";

export const metadata: Metadata = { title: "Factuur betalen", robots: { index: false, follow: false }, referrer: "no-referrer" };

const euro = (cents: number) => formatEuro(cents / 100);

/** De pagina achter de knop en de QR-code in de mail. Hier komt de klant van een bedrijf, dus we zeggen u. */
export default async function PayPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ terug?: string | string[] }> }) {
  const { token } = await params;
  const isReturning = Boolean((await searchParams).terug);
  let payable = await getPayable(token);
  if (!payable) return <AuthCard title="Link niet gevonden" description="Deze betaallink bestaat niet. Controleer of u de hele link heeft gebruikt.">{null}</AuthCard>;

  if (isReturning && isAllowed(`terug:${token}`, 60, 3600)) {
    await syncOpenPayments({ organizationId: payable.organization.id, invoiceId: payable.invoice.id });
    payable = (await getPayable(token)) ?? payable;
  }
  const { invoice, organization, open, costs, all, deposit } = payable;
  const [attempt, account] = await Promise.all([isReturning ? getLastAttempt(organization.id, invoice.id) : null, getPaymentAccount(organization.id)]);
  const company = invoice.parties?.company;
  const name = company?.name ?? organization.name;
  const brand = company?.logoId ? (
    // eslint-disable-next-line @next/next/no-img-element -- het logo komt uit de eigen opslag en is al verkleind
    <img src={`/api/betalen/${token}/logo`} alt={name} className="max-h-16 max-w-56 self-start object-contain" />
  ) : (
    <p className="text-xl font-bold tracking-tight wrap-anywhere">{name}</p>
  );

  if (open <= 0) {
    return (
      <AuthCard brand={brand} title={attempt?.status === "paid" ? "Bedankt voor uw betaling" : "Deze factuur is betaald"} description={`Factuur ${invoice.number} is helemaal voldaan. U hoeft niets meer te doen.`}>
        {null}
      </AuthCard>
    );
  }

  // Zonder reden: die gaat alleen het bedrijf zelf aan.
  if ((await getRestriction(organization.id))?.kind === "blocked") {
    return (
      <AuthCard title="Betalen kan nu niet" description="Via deze link kunt u op dit moment niet betalen. Neem contact op met het bedrijf waarvan u de factuur heeft.">
        {null}
      </AuthCard>
    );
  }

  const isWaiting = attempt?.status === "open";
  return (
    <AuthCard brand={brand} title={attempt?.status === "paid" ? "Bedankt voor uw betaling" : `Factuur ${invoice.number}`} description={attempt?.status === "paid" ? `Van factuur ${invoice.number} staat nog een deel open.` : `Betaal online aan ${name}.`}>
      {account?.isTest && <p className="border border-destructive p-4 text-sm">Testmodus: er wordt geen echt geld overgemaakt.</p>}
      {isWaiting && (
        <p role="status" className="border p-4 text-sm">
          We wachten nog op bevestiging van uw betaling. Heeft u betaald? Dan hoeft u niets te doen. Anders kunt u het hieronder opnieuw proberen.
          <Refresh />
        </p>
      )}
      {attempt?.status === "failed" && <p role="alert" className="border border-destructive p-4 text-sm">De betaling is niet gelukt of afgebroken. U kunt het opnieuw proberen.</p>}
      <DetailList
        items={[
          { label: "Openstaand", value: euro(open) },
          ...(costs > 0 ? [{ label: "Kosten", value: euro(costs) }] : []),
          { label: "Uiterlijk betalen op", value: formatDate(deposit && invoice.depositDueDate ? invoice.depositDueDate : invoice.dueDate) },
          ...(deposit && invoice.depositDueDate ? [{ label: "De rest uiterlijk op", value: formatDate(invoice.dueDate) }] : []),
        ]}
      />
      {account ? (
        <PayButtons
          token={token}
          choices={[...(deposit ? [{ value: "deposit" as const, label: `Aanbetaling van ${euro(deposit)} betalen` }] : []), { value: "all" as const, label: deposit ? `Alles betalen, ${euro(all)}` : `${euro(all)} betalen` }]}
        />
      ) : (
        <p className="text-sm">Online betalen kan op dit moment niet. U kunt het bedrag wel zelf overmaken.</p>
      )}
      {company?.iban && (
        <p className="text-xs text-muted-foreground wrap-anywhere">
          Liever zelf overmaken? Dat kan naar {spacedIban(company.iban)} ten name van {company.accountHolder || name}, onder vermelding van {invoice.number}.
        </p>
      )}
    </AuthCard>
  );
}
