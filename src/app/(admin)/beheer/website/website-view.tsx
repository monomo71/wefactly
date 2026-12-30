"use client";

import { useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { Notice } from "@/components/template/notice";
import { Button } from "@/components/ui/button";
import type { SitePageRow } from "@/lib/website/store";

import { toggleSite } from "./actions";
import type { SiteInfo } from "./page-settings-panel";
import { PagesView } from "./pages-view";

/** Alle pagina's van de openbare website, met de knop om hem aan of uit te zetten. */
export function WebsiteView({ isEnabled, site, pages, frame }: { isEnabled: boolean; site: SiteInfo; pages: SitePageRow[]; frame: SitePageRow }) {
  const [pending, startTransition] = useTransition();
  function toggle() {
    startTransition(async () => {
      const result = await toggleSite(!isEnabled);
      if (result.ok) toast.success(isEnabled ? "De website staat uit" : "De website staat aan");
      else toast.error(result.message);
    });
  }
  return (
    <PagesView
      kind="page"
      title="Pagina's"
      description="De openbare website van weFactly"
      pages={pages}
      site={site}
      actions={
        <>
          <Button size="sm" variant="outline" disabled={pending} onClick={toggle}>{isEnabled ? "Website uitzetten" : "Website aanzetten"}</Button>
          <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/beheer/website/${frame.id}`} />}>Menu en onderkant</Button>
        </>
      }
    >
      <Notice tone="neutral" title={isEnabled ? "De website staat aan" : "De website staat uit"}>
        {isEnabled ? (
          <Link href="/" target="_blank" className="underline underline-offset-4">Bekijk de website</Link>
        ) : (
          "Bezoekers komen meteen op de inlogpagina. Publiceer eerst de homepage en zet hem dan aan."
        )}
      </Notice>
    </PagesView>
  );
}
