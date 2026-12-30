import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { getTicket, listTickets } from "@/lib/ticket-store";

import { TicketsView } from "./tickets-view";

export const metadata: Metadata = { title: "Tickets" };

export default async function TicketsPage({ searchParams }: { searchParams: Promise<{ bekijk?: string | string[] }> }) {
  await requirePlatformAdmin();
  const { bekijk } = await searchParams;
  const opened = typeof bekijk === "string" ? await getTicket(bekijk, null) : null;
  return <TicketsView tickets={await listTickets(null)} opened={opened} />;
}
