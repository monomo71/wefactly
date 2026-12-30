import type { Metadata } from "next";

import { requirePlatformAdmin } from "@/lib/session";
import { listCategories, listQuestions } from "@/lib/website/library";
import { QUESTIONS_SLUG } from "@/lib/website/shared";
import { ensureWebsite, isPageOnline, listSitePages } from "@/lib/website/store";

import { OverviewNotice } from "../overview-notice";
import { QuestionsView } from "./questions-view";

export const metadata: Metadata = { title: "Vragen" };

export default async function WebsiteQuestionsPage() {
  await requirePlatformAdmin();
  await ensureWebsite();
  const [questions, categories, pages, isOnline] = await Promise.all([listQuestions(), listCategories("question"), listSitePages("page", "article"), isPageOnline(QUESTIONS_SLUG)]);
  return (
    <QuestionsView questions={questions} categories={categories} pages={pages.map(({ path, title }) => ({ path: `/${path}`, title }))}>
      {!isOnline && <OverviewNotice name="Veelgestelde vragen" />}
    </QuestionsView>
  );
}
