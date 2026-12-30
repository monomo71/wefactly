import type { Metadata } from "next";

import { requireOrganization } from "@/lib/session";

import { DashboardView } from "./dashboard-view";
import { getLayout } from "./data";
import { tiles } from "./tiles";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { organization } = await requireOrganization();
  const layout = await getLayout();
  const contents = Object.fromEntries(
    layout.filter((item) => !item.hidden).map(({ id }) => {
      const Tile = tiles[id];
      return [id, <Tile key={id} />];
    }),
  );
  // Met een nieuwe key begint een ander bedrijf met zijn eigen keuzes.
  return <DashboardView key={organization.id} company={organization.name} layout={layout} contents={contents} />;
}
