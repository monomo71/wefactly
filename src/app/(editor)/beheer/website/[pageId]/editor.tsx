"use client";

import { useMemo } from "react";

import type { ArticleInfo } from "@/components/site/article-view";
import type { PageKind, SiteContent, SiteData } from "@/lib/website/shared";

import { storeDraft } from "../../../../(admin)/beheer/website/actions";
import { EditorShell } from "../_editor/editor-shell";
import { createConfig } from "./config";

import "@/components/site/site.css";

type EditorProps = {
  page: { id: string; kind: PageKind; title: string; path: string; revision: number; isPublished: boolean; content: SiteContent };
  /** Alleen bij een artikel of blogbericht. */
  article: ArticleInfo | null;
  data: SiteData;
  paths: string[];
};

/** Waar je de pagina hebt geopend, en wat er staat na publiceren. */
const overview: Record<PageKind, { back: string; done: string }> = {
  page: { back: "/beheer/website", done: "De pagina is gepubliceerd" },
  frame: { back: "/beheer/website", done: "Menu en onderkant staan online" },
  article: { back: "/beheer/website/kennisbank", done: "Het artikel is gepubliceerd" },
  post: { back: "/beheer/website/blog", done: "Het bericht is gepubliceerd" },
};

/** Een pagina van de website bewerken. */
export function Editor({ page, article, data, paths }: EditorProps) {
  const config = useMemo(() => createConfig(paths, article, data), [paths, article, data]);
  const isFrame = page.kind === "frame";
  const { back, done } = overview[page.kind];
  return (
    <EditorShell
      title={page.title}
      path={isFrame ? undefined : `/${page.path}`}
      config={config}
      metadata={{ data }}
      start={page}
      store={(revision, content, isFinal) => storeDraft(page.id, revision, content, isFinal)}
      final={{ label: "Publiceren", done }}
      back={back}
      preview={`/website/voorbeeld/${page.id}`}
      isFixed={isFrame}
    />
  );
}
