import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";

import { isMailBlockType, type MailContext, mailBlocks } from "@/components/newsletter/blocks";
import { MailFrame } from "@/components/newsletter/frame";
import { prepareMail } from "@/components/newsletter/prepare";
import { readImage } from "@/lib/images";
import { appUrl, getMailAccount } from "@/lib/mail/account";
import { sendMail } from "@/lib/mail/send";
import { TEST_TOKEN } from "@/lib/newsletter-rules";
import { fillIn, type SiteContent } from "@/lib/website/shared";
import { getSiteData } from "@/lib/website/store";

/** Maakt van een nieuwsbrief uit de editor een mail die in elk mailprogramma werkt. */

const MAX_CONTENT_BYTES = 300_000;
/** Twee keer zo breed als in de mail, zodat een afbeelding scherp is op een goed scherm. */
const IMAGE_WIDTH = 1200;

const contentSchema = z.object({
  root: z.object({ props: z.object({ subject: z.string().trim().max(200).default(""), preheader: z.string().trim().max(200).default("") }) }),
  content: z.array(z.object({ type: z.string().refine(isMailBlockType), props: z.looseObject({ id: z.string().min(1).max(100) }) })).max(60),
});

/** De beperkingen van de editor gelden alleen op het scherm, dus hier wordt de vorm nog eens gecontroleerd. */
export function readNewsletter(value: unknown): SiteContent | null {
  if (JSON.stringify(value ?? null).length > MAX_CONTENT_BYTES) return null;
  const parsed = contentSchema.safeParse(value);
  return parsed.success ? { version: 1, ...parsed.data } : null;
}

/** Outlook op de computer kent geen WebP, daarom JPG. */
export const readMailImage = async (id: string) => sharp(await readImage("website", id, "groot")).resize({ width: IMAGE_WIDTH, withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82 }).toBuffer();

const escapeHtml = (value: string) => value.replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]!);

/** Outlook op de computer kent geen grootste breedte. Een extra tabel die alleen Outlook ziet houdt de mail smal. */
const forOutlook = (html: string) =>
  html
    .replace('<span data-outlook="open"></span>', '<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->')
    .replace('<span data-outlook="close"></span>', "<!--[if mso]></td></tr></table><![endif]-->");

type Sources = { logo: string; image: (id: string) => string; leaveUrl: string };

/** De hele mail, met een versie zonder opmaak voor wie dat liever leest. */
async function render(content: SiteContent, { logo, image, leaveUrl }: Sources) {
  const [data, account, { renderToStaticMarkup }] = await Promise.all([getSiteData(), getMailAccount(null), import("react-dom/server")]);
  const isOnline = (slug: string) => data.publishedSlugs.includes(`blog/${slug}`);
  const context: MailContext = { image, link: (href) => (href.startsWith("/") || href.startsWith("#") ? new URL(href, appUrl()).href : href), posts: data.posts.filter((post) => isOnline(post.slug)) };
  const blocks = content.content.map((block) => {
    if (!isMailBlockType(block.type) || (block.type === "MailPosts" && context.posts.length === 0) || (block.type === "MailImage" && !block.props.image)) return null;
    const draw = mailBlocks[block.type] as (props: unknown, context: MailContext) => React.ReactNode;
    return <div key={block.props.id}>{draw(prepareMail(block.props, data, context), context)}</div>;
  });
  const { subject = "", preheader = "" } = (content.root.props ?? {}) as { subject?: string; preheader?: string };
  const markup = renderToStaticMarkup(<MailFrame context={context} logo={logo} sender={["weFactly", ...(account ? [account.fromEmail] : []), new URL(appUrl()).host]} leaveUrl={leaveUrl}>{blocks}</MailFrame>);
  // React zet voor een website alvast de afbeeldingen klaar. In een mail hoort dat niet.
  const body = markup.replace(/<link rel="preload"[^>]*>/g, "");
  const title = fillIn(subject, data);
  // De onzichtbare tekens erachter voorkomen dat het mailprogramma de eerste regels van de mail erbij zet.
  const intro = preheader ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeHtml(fillIn(preheader, data))}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>` : "";
  const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${escapeHtml(title)}</title></head><body style="margin:0;padding:0;background-color:#f3f1f1">${intro}<div role="article" lang="nl">${forOutlook(body)}</div></body></html>`;
  return { subject: title, html, text: toText(body) };
}

function toText(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (_, href: string, words: string) => (words.replace(/<[^>]*>/g, "").trim() ? `${words}: ${href}` : ""))
    .replace(/<li[^>]*>/g, "- ")
    .replace(/<br\s*\/?>|<\/(p|h1|h2|h3|li|tr|div)>/g, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n")
    .trim();
}

const leaveUrl = () => `${appUrl()}/nieuwsbrief/afmelden/${TEST_TOKEN}`;

/** Zoals de mail eruitziet, om te bekijken in de browser. */
export const renderPreview = (content: SiteContent) => render(content, { logo: "/logo/logo-mail.png", image: (id) => `/api/nieuwsbrief/afbeelding/${id}`, leaveUrl: leaveUrl() });

/** Stuurt een proef. Afbeeldingen gaan mee als bijlage, zodat ze ook te zien zijn als weFactly nog niet op internet staat. */
export async function sendTest(content: SiteContent, to: string) {
  const used = new Set<string>();
  const { subject, html, text } = await render(content, { logo: "cid:logo", image: (id) => { used.add(id); return `cid:${id}`; }, leaveUrl: leaveUrl() });
  const images = await Promise.all([...used].map(async (id) => ({ cid: id, filename: `${id}.jpg`, content: await readMailImage(id) })));
  const logo = await readFile(path.join(process.cwd(), "public/logo/logo-mail.png"));
  await sendMail(null, { to: [to], subject: `Proef: ${subject}`, text, design: { html, images: [{ cid: "logo", filename: "logo.png", content: logo }, ...images] } });
}
