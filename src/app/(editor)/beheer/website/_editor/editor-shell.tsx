"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { type Config, type Data, type Permissions, Puck, type Viewports } from "@puckeditor/core";
import { ArrowLeftIcon, EyeIcon, MonitorIcon, SmartphoneIcon, TabletIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { SiteContent } from "@/lib/website/shared";

import { dictionary } from "./dictionary";

import "@puckeditor/core/no-external.css";
import "./editor.css";

const SAVE_AFTER_MS = 1200;

const siteViewports = [
  { width: 1440, height: "auto" as const, label: "Computer", icon: <MonitorIcon /> },
  { width: 820, height: "auto" as const, label: "Tablet", icon: <TabletIcon /> },
  { width: 390, height: "auto" as const, label: "Telefoon", icon: <SmartphoneIcon /> },
];

/** Met een `revision` bij een fout is het concept wel bewaard, maar lukte de rest niet. */
export type StoreResult = { ok: true; revision: number } | { ok: false; message: string; revision?: number };
type EditorShellProps = {
  title: string;
  /** Adres van de pagina, onder de titel. */
  path?: string;
  config: Config;
  /** Gegevens die de blokken nodig hebben. */
  metadata: Record<string, unknown>;
  start: { revision: number; content: SiteContent };
  /** Bewaart het concept. `isFinal` hoort bij de zwarte knop. */
  store: (revision: number, content: SiteContent, isFinal: boolean) => Promise<StoreResult>;
  /** Wat de zwarte knop doet nadat het concept is bewaard, met de melding die daarna verschijnt. */
  final: { label: string; done: string };
  /** Overzicht om naar terug te gaan. */
  back: string;
  preview: string;
  /** Menu en onderkant: alleen teksten aanpassen, geen blokken slepen. */
  isFixed?: boolean;
  /** Breedtes om in te bekijken. Zonder keuze die van de website. */
  viewports?: Viewports;
};
type Status = "saved" | "waiting" | "saving" | "failed";
const statusText: Record<Status, string> = { saved: "Concept bewaard", waiting: "Nog niet bewaard", saving: "Bewaren...", failed: "Niet bewaard" };

/** Om te zien of er iets is veranderd. */
const keyOf = ({ root, content }: SiteContent) => JSON.stringify([root.props ?? {}, content]);

/** Bewaart steeds het laatste concept, één tegelijk en op volgorde. */
function useDraft(start: EditorShellProps["start"], send: EditorShellProps["store"], withRoot: boolean) {
  const [status, setStatus] = useState<Status>("saved");
  const state = useRef({ revision: start.revision, saved: keyOf(start.content), content: start.content, timer: undefined as ReturnType<typeof setTimeout> | undefined, queue: Promise.resolve(true) });

  function store(isFinal: boolean): Promise<boolean> {
    const current = state.current;
    clearTimeout(current.timer);
    current.queue = current.queue.then(async () => {
      const { content } = current;
      const text = keyOf(content);
      if (text === current.saved && !isFinal) return true;
      setStatus("saving");
      const result = await send(current.revision, content, isFinal).catch((): StoreResult => ({ ok: false, message: "Geen verbinding. We proberen het bij je volgende wijziging opnieuw." }));
      if (!result.ok) toast.error(result.message);
      if (result.revision === undefined) {
        setStatus("failed");
        return false;
      }
      current.revision = result.revision;
      current.saved = text;
      setStatus(keyOf(current.content) === text ? "saved" : "waiting");
      return result.ok;
    });
    return current.queue;
  }

  function change(data: Data) {
    const current = state.current;
    current.content = { version: 1, root: { props: withRoot ? data.root.props : {} }, content: data.content as SiteContent["content"] };
    if (keyOf(current.content) === current.saved) return;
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

type Actions = { status: Status; back: string; label: string; isBusy: boolean; leave: () => void; openPreview: () => void; finish: () => void };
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
      <Button size="sm" disabled={actions.isBusy} onClick={actions.finish}>{actions.isBusy ? "Bezig..." : actions.label}</Button>
    </>
  );
}
const fixed: Partial<Permissions> = { delete: false, drag: false, duplicate: false, insert: false };
const overrides = { headerActions: HeaderActions };

/** De editor zelf: blokken, bewaren en de knoppen bovenaan. Voor pagina's van de website en voor nieuwsbrieven. */
export function EditorShell({ title, path, config, metadata, start, store: send, final, back, preview, isFixed = false, viewports = siteViewports }: EditorShellProps) {
  const { status, store, change } = useDraft(start, send, Object.keys(config.root?.fields ?? {}).length > 0);
  const [isBusy, setIsBusy] = useState(false);

  async function openPreview() {
    // Eerst openen, anders houdt de browser het nieuwe tabblad tegen.
    const tab = window.open("about:blank", "_blank");
    if ((await store(false)) && tab) tab.location.href = preview;
    else tab?.close();
  }

  async function finish() {
    setIsBusy(true);
    if (await store(true)) toast.success(final.done);
    setIsBusy(false);
  }

  return (
    <ActionsContext value={{ status, back, label: final.label, isBusy, leave: () => void store(false), openPreview, finish }}>
      <div className="site-editor">
        <h1 className="sr-only">{title} bewerken</h1>
        <Puck
          config={config}
          data={start.content as unknown as Data}
          onChange={change}
          metadata={metadata}
          dictionary={dictionary}
          viewports={viewports}
          height="100dvh"
          headerTitle={title}
          headerPath={path}
          ui={isFixed ? { leftSideBarVisible: false } : undefined}
          permissions={isFixed ? fixed : undefined}
          overrides={overrides}
        />
      </div>
    </ActionsContext>
  );
}
