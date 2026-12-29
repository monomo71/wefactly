import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EmptyState } from "@/components/template/empty-state";
import { Page } from "@/components/template/page";
import { findNavItem } from "@/lib/navigation";

type Props = { params: Promise<{ onderdeel: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: findNavItem(`/${(await params).onderdeel}`)?.title };
}

/** Tijdelijk: menu-onderdelen zonder eigen map. Verdwijnt zodra elk onderdeel gebouwd is. */
export default async function ComingSoonPage({ params }: Props) {
  const item = findNavItem(`/${(await params).onderdeel}`);
  if (!item) notFound();

  return (
    <Page title={item.title}>
      <div className="flex border">
        <EmptyState icon={item.icon} title="Nog niet gebouwd" description="Dit onderdeel volgt in een latere stap." />
      </div>
    </Page>
  );
}
