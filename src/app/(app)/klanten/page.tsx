import type { Metadata } from "next";

import { CustomersView } from "./customers-view";
import { exampleCustomers } from "./example-customers";

export const metadata: Metadata = { title: "Klanten" };

export default function CustomersPage() {
  return <CustomersView initialCustomers={exampleCustomers} />;
}
