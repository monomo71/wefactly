import { Fragment, isValidElement } from "react";
import { FilterXSS } from "xss";

import { appSlugs, safeHref, type SiteBlock, type SiteData } from "@/lib/website/shared";

import { Audience, type AudienceProps } from "./audience";
import { Changelog } from "./changelog";
import { Closing, type ClosingProps } from "./closing";
import { FeatureList, type FeatureListProps } from "./feature-list";
import { Features, type FeaturesProps } from "./features";
import { Hero, type HeroProps } from "./hero";
import { ModuleBuilder, type ModuleBuilderProps } from "./module-builder";
import { PlanTable, type PlanTableProps } from "./plan-table";
import { Pricing, type PricingProps } from "./pricing";
import { Questions, type QuestionsProps } from "./questions";
import { Savings, type SavingsProps } from "./savings";
import { type FooterProps, SiteFooter } from "./site-footer";
import { type HeaderProps, SiteHeader } from "./site-header";
import { ImageBlock, type ImageBlockProps, ImageText, type ImageTextProps, PageTitle, type PageTitleProps, RichText, type RichTextProps } from "./text-blocks";

/** Wat je per blok in de editor invult. De rest komt uit `SiteData`. */
export type BlockProps = {
  Hero: HeroProps;
  PageTitle: PageTitleProps;
  Savings: Omit<SavingsProps, "yearPrice">;
  Features: FeaturesProps;
  FeatureList: FeatureListProps;
  ModuleBuilder: Omit<ModuleBuilderProps, "modules">;
  Audience: AudienceProps;
  Pricing: Omit<PricingProps, "plans" | "surcharges">;
  PlanTable: Omit<PlanTableProps, "plans" | "surcharges">;
  Questions: QuestionsProps;
  RichText: RichTextProps;
  ImageText: ImageTextProps;
  ImageBlock: ImageBlockProps;
  Changelog: Record<never, never>;
  Closing: ClosingProps;
  SiteHeader: HeaderProps;
  SiteFooter: FooterProps;
};
export type BlockType = keyof BlockProps;

/** Alle blokken van de website. Een nieuw blok begint hier en krijgt zijn velden in editor-config.tsx. */
export const blocks: { [Type in BlockType]: (props: BlockProps[Type], data: SiteData) => React.ReactNode } = {
  Hero: (props) => <Hero {...props} />,
  PageTitle: (props) => <PageTitle {...props} />,
  Savings: (props, data) => <Savings {...props} yearPrice={data.yearPrice} />,
  Features: (props) => <Features {...props} />,
  FeatureList: (props) => <FeatureList {...props} />,
  ModuleBuilder: (props, data) => <ModuleBuilder {...props} modules={data.modules} />,
  Audience: (props) => <Audience {...props} />,
  Pricing: (props, data) => <Pricing {...props} plans={data.plans} surcharges={data.surcharges} />,
  PlanTable: (props, data) => <PlanTable {...props} plans={data.plans} surcharges={data.surcharges} />,
  Questions: (props) => <Questions {...props} />,
  RichText: (props) => <RichText {...props} />,
  ImageText: (props) => <ImageText {...props} />,
  ImageBlock: (props) => <ImageBlock {...props} />,
  Changelog: (_, data) => <Changelog releases={data.releases} />,
  Closing: (props) => <Closing {...props} />,
  SiteHeader: (props) => <SiteHeader {...props} />,
  SiteFooter: (props) => <SiteFooter {...props} />,
};
export const isBlockType = (type: string): type is BlockType => Object.hasOwn(blocks, type);

const cleaner = new FilterXSS({
  whiteList: { p: [], h2: [], h3: [], h4: [], strong: [], b: [], em: [], i: [], u: [], s: [], br: [], ul: [], ol: ["start"], li: [], blockquote: [], a: ["href"] },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style"],
  safeAttrValue: (_, name, value) => (name === "href" ? safeHref(value).replace(/"/g, "&quot;") : value.replace(/[^0-9]/g, "")),
});

type PrepareOptions = { data: SiteData; isHome: boolean; hideMissing: boolean };

/** Vult de vaste woorden tussen haken in, en houdt het euroteken bij het bedrag. */
export const fillIn = (text: string, data: SiteData) => text.replaceAll("[prijs]", String(data.yearPrice)).replaceAll("[gratis]", String(data.freeLimit)).replaceAll("[jaar]", String(data.year)).replace(/€ (?=\d)/g, "€\u00a0");

/** Een pagina van de site die niet (meer) online staat. */
function isMissing(value: unknown, published: string[]) {
  if (typeof value !== "object" || value === null || !("href" in value) || typeof value.href !== "string") return false;
  const [, slug] = value.href.match(/^\/([a-z0-9-]+)(?:[/?#]|$)/) ?? [];
  return slug !== undefined && !appSlugs.includes(slug) && !published.includes(slug);
}

/** Vult prijzen in, maakt links veilig en haalt links weg naar pagina's die er niet zijn. Invoervelden van de editor blijven met rust. */
export function prepare(value: unknown, options: PrepareOptions, key = ""): unknown {
  if (typeof value === "string") {
    if (key === "href") {
      const href = safeHref(value);
      // Op de homepage zelf hoeft de pagina niet opnieuw te laden.
      return options.isHome && href.startsWith("/#") ? href.slice(1) : href;
    }
    const text = fillIn(value, options.data);
    return key === "body" ? <div dangerouslySetInnerHTML={{ __html: cleaner.process(text) }} /> : text;
  }
  if (Array.isArray(value)) return value.filter((item) => !options.hideMissing || !isMissing(item, options.data.publishedSlugs)).map((item) => prepare(item, options));
  if (typeof value !== "object" || value === null || isValidElement(value)) return value;
  // Een knop zonder tekst wordt niet getekend.
  if (options.hideMissing && isMissing(value, options.data.publishedSlugs)) return { label: "", href: "" };
  return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, prepare(item, options, name)]));
}

/** Tekent de blokken voor een bezoeker, zonder iets van de editor te laden. */
export function Blocks({ content, ...options }: { content: SiteBlock[] } & PrepareOptions) {
  return content.map((block) => {
    if (!isBlockType(block.type)) return null;
    const draw = blocks[block.type] as (props: unknown, data: SiteData) => React.ReactNode;
    return <Fragment key={block.props.id}>{draw(prepare(block.props, options), options.data)}</Fragment>;
  });
}
