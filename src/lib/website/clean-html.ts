import { FilterXSS } from "xss";

import { safeHref } from "./shared";

/** Laat van opgemaakte tekst alleen veilige onderdelen over. */
export const cleaner = new FilterXSS({
  whiteList: { p: [], h2: [], h3: [], h4: [], strong: [], b: [], em: [], i: [], u: [], s: [], br: [], ul: [], ol: ["start"], li: [], blockquote: [], a: ["href"] },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style"],
  safeAttrValue: (_, name, value) => (name === "href" ? safeHref(value).replace(/"/g, "&quot;") : value.replace(/[^0-9]/g, "")),
});
