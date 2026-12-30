"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { type Data, Puck } from "@puckeditor/core";
import { ArrowLeftIcon, EyeIcon, MonitorIcon, SmartphoneIcon, TabletIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import type { ArticleInfo } from "@/components/site/article-view";
import { Button } from "@/components/ui/button";
import type { PageKind, SiteContent, SiteData } from "@/lib/website/shared";

import { storeDraft } from "../../../../(admin)/beheer/website/actions";
import { createConfig } from "./config";
import { dictionary } from "./dictionary";

import "@puckeditor/core/no-external.css";
import "@/components/site/site.css";
import "./editor.css";

const SAVE_AFTER_MS = 1200;

const viewports = [
  { width: 1440, height: "auto" as const, label: "Computer", icon: <MonitorIcon /> },
  { width: 820, height: "auto" as const, label: "Tablet", icon: <TabletIcon /> },
  { width: 390, height: "auto" as const, label: "Telefoon", icon: <SmartphoneIcon /> },
];

type EditorProps = {
  page: { id: string; kind: PageKind; title: string; path: string; revision: number; isPublished: boolean; content: SiteContent };
  /** Alleen bij een artikel of blogbericht. */
  article: ArticleInfo | null;
  data: SiteData;
  paths: string[];
};
type Status = "saved" | "waiting" | "saving" | "failed";
const statusText: Record<Status, string> = { saved: "Concept bewaard", waiting: "Nog niet bewaard", saving: "Bewaren...", failed: "Niet bewaard" };

/** Bewaart steeds het laatste concept, één tegelijk en op volgorde. */
function useDraft(page: EditorProps["page"]) {
  const [status, setStatus] = useState<Status>("saved");
  const state = useRef({ revision: page.revision, saved: JSON.stringify(page.content.content), content: page.content, timer: undefined as ReturnType<typeof setTimeout> | undefined, queue: Promise.resolve(true) });

  function store(publish: boolean): Promise<boolean> {
    const current = state.current;
    clearTimeout(current.timer);
    current.queue = current.queue.then(async () => {
      const { content } = current;
      const text = JSON.stringify(content.content);
      if (text === current.saved && !publish) return true;
      setStatus("saving");
      const result = await storeDraft(page.id, current.revision, content, publish).catch(() => ({ ok: false as const, message: "Geen verbinding. We proberen het bij je volgende wijziging opnieuw." }));
      if (!result.ok) {
        setStatus("failed");
        toast.error(result.message);
        return false;
      }
      current.revision = result.revision;
      current.saved = text;
      setStatus(JSON.stringify(current.content.content) === text ? "saved" : "waiting");
      return true;
    });
    return current.queue;
  }

  function change(data: Data) {
    const current = state.current;
    current.content = { version: 1, root: { props: {} }, content: data.content as SiteContent["content"] };
    if (JSON.stringify(data.content) === current.saved) return;
    setStatus("waiting");
    clearTimeout(current.timer);
    current.timer = setTimeout(() => void store(false), SAVE_AFTER_MS);
  }

  useEffect(() => {
    if (status === "saved") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  return { status, store, change };
}

/** Waar je de pagina hebt geopend. */
const overview: Record<PageKind, string> = { page: "/beheer/website", frame: "/beheer/website", article: "/beheer/website/kennisbank", post: "/beheer/website/blog" };

type Actions = { status: Status; back: string; isBusy: boolean; leave: () => void; openPreview: () => void; publish: () => void };
const ActionsContext = createContext<Actions | null>(null);

/** Een vast onderdeel, zodat de knoppen niet opnieuw worden gemaakt terwijl je klikt. */
function HeaderActions() {
  const actions = useContext(ActionsContext);
  if (!actions) return <></>;
  return (
    <>
      <span role="status" className="self-center text-sm whitespace-nowrap text-muted-foreground">{statusText[actions.status]}</span>
      <Button size="sm" variant="ghost" nativeButton={false} render={<Link href={actions.back} onClick={actions.leave} />}><ArrowLeftIcon />Terug</Button>
      <Button size="sm" variant="outline" onClick={actions.openPreview}><EyeIcon />Voorbeeld</Button>
      <Button size="sm" disabled={actions.isBusy} onClick={actions.publish}>{actions.isBusy ? "Bezig..." : "Publiceren"}</Button>
    </>
  );
}
const overrides = { headerActions: HeaderActions };

export function Editor({ page, article, data, paths }: EditorProps) {
  const config = useMemo(() => createConfig(paths, article, data), [paths, article, data]);
  const { status, store, change } = useDraft(page);
  const [isBusy, setIsBusy] = useState(false);
  const isFrame = page.kind === "frame";

  async function openPreview() {
    // Eerst openen, anders houdt de browser het nieuwe tabblad tegen.
    const tab = window.open("about:blank", "_blank");
    if ((await store(false)) && tab) tab.location.href = `/website/voorbeeld/${page.id}`;
    else tab?.close();
  }

  async function publish() {
    setIsBusy(true);
    if (await store(true)) toast.success(isFrame ? "Menu en onderkant staan online" : page.kind === "page" ? "De pagina is gepubliceerd" : page.kind === "article" ? "Het artikel is gepubliceerd" : "Het bericht is gepubliceerd");
    setIsBusy(false);
  }

  return (
    <ActionsContext value={{ status, back: overview[page.kind], isBusy, leave: () => void store(false), openPreview, publish }}>
    <div className="site-editor">
      <h1 className="sr-only">{page.title} bewerken</h1>
      <Puck
        config={config}
        data={page.content as unknown as Data}
        onChange={change}
        metadata={{ data }}
        dictionary={dictionary}
        viewports={viewports}
        height="100dvh"
        headerTitle={page.title}
        headerPath={isFrame ? undefined : `/${page.path}`}
        ui={isFrame ? { leftSideBarVisible: false } : undefined}
        permissions={isFrame ? { delete: false, drag: false, duplicate: false, insert: false } : undefined}
        overrides={overrides}
      />
    </div>
    </ActionsContext>
  );
}
