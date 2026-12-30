"use client";

import { useEffect, useRef, useTransition } from "react";
import Form from "next/form";
import { useRouter } from "next/navigation";

import { SearchHero } from "./search-hero";

const SEARCH_AFTER_MS = 300;

/** Zoekveld van de kennisbank. De uitkomst komt van de server, dus zoeken werkt ook zonder JavaScript. */
export function KnowledgeSearch({ path, query, title, text }: { path: string; query: string; title: React.ReactNode; text: React.ReactNode }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pending, startTransition] = useTransition();
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Form action={path} replace scroll={false} role="search" onSubmit={() => clearTimeout(timer.current)}>
      <SearchHero
        title={title}
        text={text}
        label="Waar kunnen we je mee helpen?"
        name="zoek"
        defaultValue={query}
        aria-busy={pending}
        onChange={(event) => {
          const next = event.target.value.trim();
          clearTimeout(timer.current);
          timer.current = setTimeout(() => startTransition(() => router.replace(next ? `${path}?zoek=${encodeURIComponent(next)}` : path, { scroll: false })), SEARCH_AFTER_MS);
        }}
      />
    </Form>
  );
}
