import type { Metadata } from "next";

import { getPaymentAccount, paymentContext } from "@/lib/online-payments";
import { getMollieMethods, PaymentError } from "@/lib/online-payments/mollie";
import { canManageOrganization } from "@/lib/roles";
import { decrypt } from "@/lib/secrets";
import { requireOrganization } from "@/lib/session";

import { OnlinePaymentsForm } from "./online-payments-form";

export const metadata: Metadata = { title: "Online betalen" };

export default async function OnlinePaymentsPage() {
  const { organization } = await requireOrganization();
  const account = await getPaymentAccount(organization.id);
  const key = account && decrypt(account.secret, paymentContext(organization.id));
  let methods: string[] = [];
  let problem = "";
  if (account) {
    try {
      if (!key) throw new PaymentError("De bewaarde sleutel is niet meer te openen. Vul hem opnieuw in.");
      methods = await getMollieMethods(key);
    } catch (error) {
      if (!(error instanceof PaymentError)) throw error;
      problem = error.message;
    }
  }
  return (
    <OnlinePaymentsForm
      key={account?.updatedAt.getTime()}
      account={account && { isTest: account.isTest, thankCustomer: account.thankCustomer }}
      methods={methods}
      problem={problem}
      canEdit={canManageOrganization(organization.role)}
    />
  );
}
