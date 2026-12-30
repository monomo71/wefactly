import { createHash } from "node:crypto";

import { fillIn, type SitePicture, type Words } from "./shared";

/** Titels, omschrijvingen en deelafbeeldingen voor zoekmachines en berichten. */

type Shared = { id: string; title: string; seoTitle: string; shareImage: SitePicture | null; cover: SitePicture | null };

/** De titel op de deelafbeelding. De naam weFactly staat er al als logo op. */
export const shareTitle = (page: Pick<Shared, "title" | "seoTitle">, words: Words) => fillIn(page.seoTitle || page.title, words).replace(/\s*\|\s*weFactly\s*$/i, "");

/** Verandert mee met de afbeelding, zodat WhatsApp en LinkedIn geen oude bewaren. */
export const shareKey = (page: Shared, words: Words) => createHash("sha256").update(JSON.stringify([shareTitle(page, words), page.shareImage?.id, page.cover?.id])).digest("hex").slice(0, 12);
export const sharePath = (page: Shared, words: Words) => `/api/website/delen/${page.id}?v=${shareKey(page, words)}`;
