import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EmptyState } from "@/components/template/empty-state";
import { Page } from "@/components/template/page";
import { findSettingsItem } from "@/lib/settings-navigation";

type Props = { params: Promise<{ sectie: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: findSettingsItem(`/instellingen/${(await params).sectie}`)?.title };
}

/** Tijdelijk: instellingen zonder eigen map. Verdwijnt zodra elke instelling gebouwd is. */
export default async function ComingSoonSettingsPage({ params }: Props) {
  const item = findSettingsItem(`/instellingen/${(await params).sectie}`);
  if (!item) notFound();

  return (
    <Page title={item.title} description={item.description}>
      <div className="flex border">
        <EmptyState icon={item.icon} title="Nog niet gebouwd" description="Deze instelling volgt in een latere stap." />
      </div>
    </Page>
  );
}
