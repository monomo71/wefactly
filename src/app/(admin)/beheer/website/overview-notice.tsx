import Link from "next/link";

import { Notice } from "@/components/template/notice";

/** Artikelen, berichten en vragen zijn pas te zien als de pagina met het overzicht online staat. */
export function OverviewNotice({ name }: { name: string }) {
  return (
    <Notice tone="neutral" title={`De pagina ${name} staat nog niet online`}>
      Bezoekers zien deze lijst pas als je die pagina publiceert bij <Link href="/beheer/website" className="underline underline-offset-4">Pagina&apos;s</Link>.
    </Notice>
  );
}
