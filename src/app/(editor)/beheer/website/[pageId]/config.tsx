"use client";

import type { ComponentConfig, Config, Field, Fields } from "@puckeditor/core";

import { type ArticleInfo, ArticleView } from "@/components/site/article-view";
import { type BlockProps, blocks, type BlockType, prepare } from "@/components/site/blocks";
import { blockDefaults } from "@/lib/website/defaults";
import type { SiteData } from "@/lib/website/shared";

import { imageField, linkField } from "../_editor/fields";

/** De velden van elk blok in de editor. Teksten met `contentEditable` typ je ook meteen in de pagina zelf. */

type AnyFields = Record<string, Field>;

const line = (label: string): Field => ({ type: "text", label, contentEditable: true });
const text = (label: string): Field => ({ type: "textarea", label, contentEditable: true });
const plain = (label: string): Field => ({ type: "text", label });
const choice = (label: string, options: Record<string, string>): Field => ({ type: "select", label, options: Object.entries(options).map(([value, name]) => ({ value, label: name })) });
const anchor = plain("Naam voor links, bijvoorbeeld prijzen");
const surface = choice("Achtergrond", { white: "Wit", grey: "Lichtgrijs", ink: "Zwart" });
const richText: Field = {
  type: "richtext",
  label: "Tekst",
  contentEditable: true,
  options: { heading: { levels: [2, 3, 4] }, textAlign: false, code: false, codeBlock: false, horizontalRule: false },
};
/** Een lijst. In het overzicht staat van elke regel de eerste tekst. */
const list = (label: string, arrayFields: AnyFields, summaryKey: string, defaultItemProps: Record<string, unknown>, max = 20): Field =>
  ({ type: "array", label, arrayFields, defaultItemProps, max, getItemSummary: (item: Record<string, unknown>) => (typeof item[summaryKey] === "string" && item[summaryKey]) || "Nog leeg" }) as unknown as Field;

export function createConfig(paths: string[], article: ArticleInfo | null, data: SiteData): Config {
  const link = (label: string): Field => ({ type: "object", label, objectFields: { label: plain("Tekst, leeg is geen knop"), href: linkField("Gaat naar", paths) } }) as Field;
  const links = (label: string) => list(label, { label: plain("Tekst"), href: linkField("Gaat naar", paths) }, "label", { label: "Nieuwe link", href: "" });

  const definitions: { [Type in BlockType]: { label: string; fields: Record<keyof BlockProps[Type], Field> } } = {
    Hero: { label: "Kop met beeld", fields: { title: text("Titel"), text: text("Tekst"), action: link("Knop"), secondAction: link("Tweede knop"), note: line("Kleine regel"), image: imageField("Eigen afbeelding in plaats van de factuur") } },
    PageTitle: { label: "Titel van een pagina", fields: { title: text("Titel"), text: text("Tekst") } },
    Savings: { label: "Rekenhulp besparing", fields: { title: text("Titel"), text: text("Tekst"), anchor } },
    Features: {
      label: "Functies",
      fields: {
        title: text("Titel"),
        text: text("Tekst"),
        items: list(
          "Functies met beeld",
          {
            title: line("Titel"),
            text: text("Tekst"),
            picture: choice("Beeld uit de app", { quote: "Offerte en factuur", pay: "Betalen vanuit de mail", reminders: "Herinneringen", revenue: "Omzet", mail: "Eigen mailtekst", customer: "Klant met contactpersonen", team: "Collega's", download: "Administratie downloaden" }),
            image: imageField("Of een eigen afbeelding"),
            band: choice("Kleur", { orange: "Oranje", purple: "Paars", pink: "Roze", blue: "Blauw" }),
            isWide: { type: "radio", label: "Breedte", options: [{ label: "Breed", value: true }, { label: "Smal", value: false }] },
          },
          "title",
          { title: "Nieuwe functie", text: "Wat heeft een klant hieraan?", picture: "quote", image: null, band: "orange", isWide: false },
        ),
        more: list("Lijst eronder", { name: line("Naam"), text: text("Tekst") }, "name", { name: "Nieuw", text: "Korte uitleg" }, 30),
        link: link("Knop eronder"),
        anchor,
      },
    },
    FeatureList: {
      label: "Alle functies",
      fields: {
        title: text("Titel"),
        text: text("Tekst"),
        groups: list("Onderwerpen", { title: line("Onderwerp"), items: list("Functies", { name: line("Naam"), text: text("Tekst") }, "name", { name: "Nieuwe functie", text: "Korte uitleg" }, 30) }, "title", { title: "Nieuw onderwerp", items: [{ name: "Nieuwe functie", text: "Korte uitleg" }] }, 12),
        anchor,
      },
    },
    ModuleBuilder: { label: "Bouw je eigen weFactly", fields: { title: text("Titel"), text: text("Tekst"), note: line("Kleine regel"), anchor } },
    Audience: {
      label: "Voor wie",
      fields: {
        title: text("Titel"),
        items: list("Groepen", { title: line("Titel"), text: text("Tekst"), points: list("Punten", { text: line("Punt") }, "text", { text: "Nieuw punt" }) }, "title", { title: "Nieuwe groep", text: "Voor wie is dit?", points: [{ text: "Nieuw punt" }] }, 4),
        anchor,
      },
    },
    Pricing: { label: "Prijzen", fields: { title: text("Titel"), text: text("Tekst"), note: line("Kleine regel"), link: link("Knop eronder"), anchor } },
    PlanTable: { label: "Pakketten vergelijken", fields: { title: text("Titel"), text: text("Tekst"), rows: list("Zit in elk pakket", { name: line("Naam") }, "name", { name: "Nieuwe regel" }, 60), anchor } },
    Questions: { label: "Vragen", fields: { title: text("Titel"), items: list("Vragen", { question: line("Vraag"), answer: text("Antwoord") }, "question", { question: "Nieuwe vraag", answer: "Het antwoord" }, 50), anchor } },
    RichText: { label: "Tekst", fields: { body: richText, surface, anchor } },
    ImageText: { label: "Tekst met afbeelding", fields: { title: text("Titel"), body: richText, action: link("Knop"), image: imageField("Afbeelding"), imageSide: choice("Afbeelding staat", { right: "Rechts", left: "Links" }), surface, anchor } },
    ImageBlock: { label: "Grote afbeelding", fields: { image: imageField("Afbeelding"), caption: line("Onderschrift"), width: choice("Breedte", { page: "Zo breed als de tekst", full: "Hele scherm" }) } },
    Steps: { label: "Stappen", fields: { title: line("Titel, mag leeg blijven"), items: list("Stappen", { title: line("Wat"), text: text("Uitleg"), image: imageField("Schermafbeelding") }, "title", { title: "Nieuwe stap", text: "Wat moet iemand doen?", image: null }, 30), anchor } },
    Tip: { label: "Tip", fields: { title: line("Titel"), text: text("Tekst") } },
    KnowledgeIndex: { label: "Kennisbank", fields: { title: text("Titel"), text: text("Tekst") } },
    QuestionIndex: { label: "Alle vragen", fields: { title: text("Titel"), text: text("Tekst") } },
    PostIndex: { label: "Blogberichten", fields: { title: line("Titel, mag leeg blijven"), count: choice("Aantal", { "3": "De nieuwste drie", all: "Alle berichten" }), anchor } },
    Changelog: { label: "Wijzigingen per versie", fields: {} },
    CookieList: { label: "Lijst met cookies", fields: {} },
    CompanyDetails: { label: "Bedrijfsgegevens", fields: { title: line("Titel, mag leeg blijven"), isLarge: { type: "radio", label: "Mail en telefoon groot erboven", options: [{ label: "Ja", value: true }, { label: "Nee", value: false }] }, anchor } },
    ContactForm: { label: "Contactformulier", fields: { title: text("Titel"), text: text("Tekst"), anchor } },
    Newsletter: { label: "Nieuwsbrief", fields: { title: text("Titel"), text: text("Tekst"), anchor } },
    Closing: { label: "Laatste oproep", fields: { title: text("Titel"), text: text("Tekst"), action: link("Knop"), anchor } },
    SiteHeader: { label: "Menu bovenaan", fields: { links: links("Links"), login: link("Link om in te loggen"), action: link("Knop") } },
    SiteFooter: {
      label: "Onderkant",
      fields: { statement: text("Grote tekst"), columns: list("Kolommen", { title: line("Titel"), links: links("Links") }, "title", { title: "Nieuwe kolom", links: [] }, 6), newsletterTitle: line("Titel bij de nieuwsbrief, leeg is weg"), newsletterText: text("Tekst bij de nieuwsbrief"), bottom: line("Kleine regel"), bottomLinks: links("Links helemaal onderaan") },
    },
  };

  const components = Object.fromEntries(
    (Object.keys(definitions) as BlockType[]).map((type) => {
      const { label, fields } = definitions[type];
      const draw = blocks[type] as (props: unknown, data: SiteData) => React.ReactNode;
      const component: ComponentConfig = {
        label,
        fields: fields as Fields,
        defaultProps: blockDefaults[type] as Record<string, unknown>,
        render: ({ puck, ...props }) => {
          const data = puck.metadata.data as SiteData;
          const own = Object.fromEntries(Object.keys(fields).map((key) => [key, props[key]]));
          if (type === "CompanyDetails" && !data.company) return <p className="site-shell py-10 text-muted-foreground">Kies eerst je bedrijf bij Website &gt; Bedrijfsgegevens. Daarna staan je gegevens hier vanzelf.</p>;
          if (type === "ContactForm" && !data.hasContactForm) return <p className="site-shell py-10 text-muted-foreground">Het contactformulier verschijnt als je bij Beheer &gt; E-mail het mailen hebt ingesteld en je bedrijf een e-mailadres heeft.</p>;
          return <>{draw(prepare(own, { data, isHome: false, hideMissing: false }), data)}</>;
        },
      };
      return [type, component];
    }),
  );

  return {
    components,
    // In een artikel of bericht past alleen inhoud. De titel en samenvatting staan er al boven.
    categories: article ? { content: { title: "Inhoud", components: ["RichText", "Steps", "Tip", "ImageText", "ImageBlock"] }, end: { title: "Vragen en afsluiten", components: ["Questions", "Newsletter", "Closing"] }, other: { visible: false } } : {
      start: { title: "Bovenaan", components: ["Hero", "PageTitle"] },
      content: { title: "Tekst en beeld", components: ["RichText", "ImageText", "ImageBlock", "Steps", "Tip", "Features", "FeatureList", "Audience"] },
      live: { title: "Vult zichzelf in", components: ["Pricing", "PlanTable", "Savings", "ModuleBuilder", "PostIndex", "KnowledgeIndex", "QuestionIndex", "Changelog", "CookieList", "CompanyDetails"] },
      end: { title: "Vragen en afsluiten", components: ["Questions", "ContactForm", "Newsletter", "Closing"] },
      frame: { visible: false, components: ["SiteHeader", "SiteFooter"] },
    },
    root: { fields: {}, render: ({ children }: { children?: React.ReactNode }) => <div className="site">{article ? <ArticleView info={article} data={data}>{children}</ArticleView> : children}</div> },
  };
}
