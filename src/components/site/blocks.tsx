import { Fragment, isValidElement } from "react";

import { cleaner } from "@/lib/website/clean-html";
import { inUse } from "@/lib/website/cookies";
import { appSlugs, fillIn, safeHref, type SiteBlock, type SiteData } from "@/lib/website/shared";

import { Audience, type AudienceProps } from "./audience";
import { Changelog } from "./changelog";
import { Closing, type ClosingProps } from "./closing";
import { CompanyDetails, type CompanyDetailsProps } from "./company-details";
import { ContactForm, type ContactFormProps } from "./contact-form";
import { CookieList } from "./cookie-list";
import { FeatureList, type FeatureListProps } from "./feature-list";
import { Features, type FeaturesProps } from "./features";
import { Hero, type HeroProps } from "./hero";
import { KnowledgeIndex, type KnowledgeIndexProps } from "./knowledge-index";
import { ModuleBuilder, type ModuleBuilderProps } from "./module-builder";
import { Newsletter, type NewsletterProps } from "./newsletter";
import { PlanTable, type PlanTableProps } from "./plan-table";
import { PostIndex, type PostIndexProps } from "./post-index";
import { Pricing, type PricingProps } from "./pricing";
import { QuestionIndex, type QuestionIndexProps } from "./question-index";
import { Questions, type QuestionsProps } from "./questions";
import { Savings, type SavingsProps } from "./savings";
import { type FooterProps, SiteFooter } from "./site-footer";
import { type HeaderProps, SiteHeader } from "./site-header";
import { ImageBlock, type ImageBlockProps, ImageText, type ImageTextProps, PageTitle, type PageTitleProps, RichText, type RichTextProps, Steps, type StepsProps, Tip, type TipProps } from "./text-blocks";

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
  Steps: StepsProps;
  Tip: TipProps;
  KnowledgeIndex: Omit<KnowledgeIndexProps, "categories" | "articles" | "search">;
  QuestionIndex: Omit<QuestionIndexProps, "categories" | "questions">;
  PostIndex: Omit<PostIndexProps, "posts">;
  Changelog: Record<never, never>;
  CookieList: Record<never, never>;
  CompanyDetails: Omit<CompanyDetailsProps, "company">;
  ContactForm: Omit<ContactFormProps, "isOpen" | "hasPrivacy">;
  Newsletter: Omit<NewsletterProps, "isOpen">;
  Closing: ClosingProps;
  SiteHeader: HeaderProps;
  SiteFooter: Omit<FooterProps, "isNewsletterOpen" | "hasCookieChoice">;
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
  Steps: (props) => <Steps {...props} />,
  Tip: (props) => <Tip {...props} />,
  KnowledgeIndex: (props, data) => <KnowledgeIndex {...props} categories={data.categories} articles={data.articles} search={data.search} />,
  QuestionIndex: (props, data) => <QuestionIndex {...props} categories={data.categories.filter((item) => item.kind === "question")} questions={data.questions.map((item) => (isMissing(item.more, data.publishedSlugs) ? { ...item, more: { label: "", href: "" } } : item))} />,
  PostIndex: (props, data) => <PostIndex {...props} posts={data.posts} />,
  Changelog: (_, data) => <Changelog releases={data.releases} />,
  CookieList: (_, data) => <CookieList config={data.trackers} />,
  CompanyDetails: (props, data) => <CompanyDetails {...props} company={data.company} />,
  ContactForm: (props, data) => <ContactForm {...props} isOpen={data.hasContactForm} hasPrivacy={data.publishedSlugs.includes("privacy")} />,
  Newsletter: (props, data) => <Newsletter {...props} isOpen={data.hasNewsletter} />,
  Closing: (props) => <Closing {...props} />,
  SiteHeader: (props) => <SiteHeader {...props} />,
  SiteFooter: (props, data) => <SiteFooter {...props} isNewsletterOpen={data.hasNewsletter} hasCookieChoice={inUse(data.trackers).length > 0} />,
};
export const isBlockType = (type: string): type is BlockType => Object.hasOwn(blocks, type);

type PrepareOptions = { data: SiteData; isHome: boolean; hideMissing: boolean };

/** Een pagina van de site die niet (meer) online staat. */
function isMissing(value: unknown, published: string[]) {
  if (typeof value !== "object" || value === null || !("href" in value) || typeof value.href !== "string") return false;
  const [, path] = value.href.match(/^\/([a-z0-9-]+(?:\/[a-z0-9-]+)?)\/?(?:[?#]|$)/) ?? [];
  return path !== undefined && !appSlugs.includes(path.split("/")[0]) && !published.includes(path);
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
    if (key !== "body") return text;
    const html = cleaner.process(text);
    // In lopende tekst blijven de woorden staan en verdwijnt alleen de link.
    const linked = options.hideMissing ? html.replace(/<a href="([^"]*)">([\s\S]*?)<\/a>/g, (link, href: string, words: string) => (isMissing({ href }, options.data.publishedSlugs) ? words : link)) : html;
    return <div dangerouslySetInnerHTML={{ __html: linked }} />;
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
