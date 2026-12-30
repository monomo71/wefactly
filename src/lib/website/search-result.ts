import { fillIn, type Words } from "./shared";

/** Hoe een pagina in Google staat. Ook te gebruiken in de browser. */

export const MAX_TITLE = 60;
export const MAX_DESCRIPTION = 160;
const MIN_DESCRIPTION = 50;

type Texts = { title: string; seoTitle: string; seoDescription: string; summary: string };

export const searchTitle = (page: Pick<Texts, "title" | "seoTitle">, words: Words) => fillIn(page.seoTitle, words) || `${fillIn(page.title, words)} | weFactly`;
export const searchDescription = (page: Pick<Texts, "seoDescription" | "summary">, words: Words) => fillIn(page.seoDescription || page.summary, words);

/** Wat er beter kan aan deze pagina's, per id. */
export function findIssues(pages: (Texts & { id: string; isHidden: boolean; missingAlt: number })[], words: Words) {
  const visible = pages.filter((page) => !page.isHidden);
  const titles = visible.map((page) => searchTitle(page, words).toLowerCase());
  return new Map(
    pages.map((page) => {
      if (page.isHidden) return [page.id, []];
      const title = searchTitle(page, words);
      const description = searchDescription(page, words);
      const issues = [
        title.length > MAX_TITLE && `Titel is ${title.length} tekens, Google kapt hem af`,
        titles.filter((item) => item === title.toLowerCase()).length > 1 && "Een andere pagina heeft dezelfde titel",
        !description && "Omschrijving ontbreekt",
        description && description.length < MIN_DESCRIPTION && "Omschrijving is erg kort",
        description.length > MAX_DESCRIPTION && `Omschrijving is ${description.length} tekens, Google kapt hem af`,
        page.missingAlt > 0 && (page.missingAlt === 1 ? "Een afbeelding heeft geen beschrijving" : `${page.missingAlt} afbeeldingen hebben geen beschrijving`),
      ];
      return [page.id, issues.filter((issue): issue is string => Boolean(issue))];
    }),
  );
}
