import type { Metadata } from "next";

import { requireOrganization } from "@/lib/session";

import { CustomersView } from "./customers-view";
import { exampleCustomers } from "./example-customers";

export const metadata: Metadata = { title: "Klanten" };

export default async function CustomersPage() {
  await requireOrganization();
  return <CustomersView initialCustomers={exampleCustomers} />;
}
