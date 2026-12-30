import { isValidElement } from "react";

import { cleaner } from "@/lib/website/clean-html";
import { fillIn, safeHref, type Words } from "@/lib/website/shared";

import type { MailContext } from "./blocks";
import { textRules } from "./styles";

/** Zet de opmaak op elk element zelf en maakt links volledig. */
function styleHtml(html: string, context: MailContext) {
  return cleaner
    .process(html)
    .replace(/<a href="([^"]*)"/g, (_, href: string) => `<a href="${context.link(href.replace(/&amp;/g, "&")).replace(/&/g, "&amp;")}"`)
    // Een lijst zet elke regel in een eigen alinea. In een mail geeft dat te veel wit.
    .replace(/<li>\s*<p>([\s\S]*?)<\/p>\s*<\/li>/g, "<li>$1</li>")
    .replace(/<([a-z0-9]+)(?=[\s>])/g, (tag, name: string) => (Object.hasOwn(textRules, name) ? `${tag} style="${textRules[name].replace(/"/g, "'")}"` : tag))
    // Een kop bovenaan heeft geen extra ruimte nodig, die zit al tussen de blokken.
    .replace(/^(\s*<h[23] style="margin:)\d+px/, (_, start: string) => `${start}0`);
}

/** Vult de vaste woorden in en maakt teksten en links veilig. Invoervelden van de editor blijven met rust. */
export function prepareMail(value: unknown, words: Words, context: MailContext, key = ""): unknown {
  if (typeof value === "string") {
    if (key === "href") return value ? safeHref(value) : "";
    const text = fillIn(value, words);
    return key === "body" ? <div dangerouslySetInnerHTML={{ __html: styleHtml(text, context) }} /> : text;
  }
  if (Array.isArray(value)) return value.map((item) => prepareMail(item, words, context));
  if (typeof value !== "object" || value === null || isValidElement(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, prepareMail(item, words, context, name)]));
}
