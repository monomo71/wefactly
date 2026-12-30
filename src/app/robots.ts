import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { appUrl } from "@/lib/mail/account";
import { getSearchSettings } from "@/lib/website/addresses";
import { isSiteEnabled } from "@/lib/website/store";

/** Robots die teksten ophalen om AI-modellen te trainen. Zoekrobots zoals OAI-SearchBot en Claude-SearchBot horen hier niet bij. */
const trainingRobots = ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "meta-externalagent", "CCBot"];

/** Zonder openbare website valt er voor zoekmachines niets te vinden. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  if (!(await isSiteEnabled())) return { rules: { userAgent: "*", disallow: "/" } };
  const { allowsAiTraining } = await getSearchSettings();
  return {
    rules: [{ userAgent: "*", allow: ["/", "/api/website/"], disallow: "/api/" }, ...(allowsAiTraining ? [] : [{ userAgent: trainingRobots, disallow: "/" }])],
    sitemap: `${appUrl()}/sitemap.xml`,
  };
}
