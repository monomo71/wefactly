"use client";

import { useMemo } from "react";

import type { PostCard, SiteContent, Words } from "@/lib/website/shared";

import { storeNewsletter } from "../../../../../(admin)/beheer/website/nieuwsbrieven/actions";
import { EditorShell } from "../../_editor/editor-shell";
import { createMailConfig } from "./config";

type NewsletterEditorProps = { newsletter: { id: string; revision: number; content: SiteContent }; words: Words; posts: PostCard[]; paths: string[]; email: string };

/** Een mail is nooit breder dan 600 punten, dus zo staat hij bijna op ware grootte in beeld. */
const viewports = [
  { width: 680, height: "auto" as const, label: "Computer", icon: "Monitor" as const },
  { width: 390, height: "auto" as const, label: "Telefoon", icon: "Smartphone" as const },
];

export function NewsletterEditor({ newsletter, words, posts, paths, email }: NewsletterEditorProps) {
  const config = useMemo(() => createMailConfig(paths, words, posts), [paths, words, posts]);
  return (
    <EditorShell
      title="Nieuwsbrief"
      config={config}
      metadata={{}}
      viewports={viewports}
      start={newsletter}
      store={(revision, content, isTest) => storeNewsletter(newsletter.id, revision, content, isTest)}
      final={{ label: "Proef naar mij", done: `De proef is verstuurd naar ${email}` }}
      back="/beheer/website/nieuwsbrieven"
      preview={`/api/beheer/nieuwsbrieven/${newsletter.id}`}
    />
  );
}
