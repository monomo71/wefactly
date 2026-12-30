"use client";

import type { ComponentConfig, Config, Field, Fields } from "@puckeditor/core";

import { type MailBlockType, mailBlocks, type MailContext } from "@/components/newsletter/blocks";
import { MailFrame } from "@/components/newsletter/frame";
import { prepareMail } from "@/components/newsletter/prepare";
import { mailDefaults } from "@/lib/newsletter-defaults";
import type { PostCard, Words } from "@/lib/website/shared";

import { imageField, linkField } from "../../_editor/fields";

/** De velden van elk blok in een nieuwsbrief. */

const line = (label: string): Field => ({ type: "text", label, contentEditable: true });
const text = (label: string): Field => ({ type: "textarea", label, contentEditable: true });
const choice = (label: string, options: Record<string, string>): Field => ({ type: "select", label, options: Object.entries(options).map(([value, name]) => ({ value, label: name })) });
const richText: Field = {
  type: "richtext",
  label: "Tekst",
  contentEditable: true,
  options: { heading: { levels: [2, 3] }, textAlign: false, code: false, codeBlock: false, horizontalRule: false },
};

export function createMailConfig(paths: string[], words: Words, posts: PostCard[]): Config {
  const button = (label: string): Field => ({ type: "object", label, objectFields: { label: { type: "text", label: "Tekst, leeg is geen knop" }, href: linkField("Gaat naar", paths) } });
  const context: MailContext = { image: (id) => `/api/website/${id}`, link: (href) => href, posts };

  const definitions: Record<MailBlockType, { label: string; fields: Record<string, Field> }> = {
    MailTitle: { label: "Titel", fields: { title: text("Titel"), text: text("Inleiding") } },
    MailText: { label: "Tekst", fields: { body: richText } },
    MailImage: { label: "Afbeelding", fields: { image: imageField("Afbeelding"), href: linkField("Gaat naar, leeg is geen link", paths) } },
    MailImageText: { label: "Beeld en tekst", fields: { image: imageField("Afbeelding"), imageSide: choice("Afbeelding staat", { left: "Links", right: "Rechts" }), title: line("Titel"), text: text("Tekst"), action: button("Knop") } },
    MailButton: { label: "Knop", fields: { action: button("Knop"), align: choice("Plaats", { left: "Links", center: "Midden" }) } },
    MailHighlight: { label: "Uitgelicht", fields: { title: line("Titel"), text: text("Tekst"), action: button("Knop"), band: choice("Kleur", { orange: "Oranje", purple: "Paars", pink: "Roze", blue: "Blauw", ink: "Zwart" }) } },
    MailPosts: { label: "Laatste blogberichten", fields: { title: line("Titel"), count: choice("Hoeveel", { 1: "1", 2: "2", 3: "3" }) } },
    MailLine: { label: "Lijn", fields: {} },
  };

  const components = Object.fromEntries(
    (Object.keys(definitions) as MailBlockType[]).map((type) => {
      const { label, fields } = definitions[type];
      const draw = mailBlocks[type] as (props: unknown, context: MailContext) => React.ReactNode;
      const component: ComponentConfig = {
        label,
        fields: fields as Fields,
        defaultProps: mailDefaults[type] as Record<string, unknown>,
        render: (props) => <>{draw(prepareMail(Object.fromEntries(Object.keys(fields).map((key) => [key, props[key]])), words, context), context)}</>,
      };
      return [type, component];
    }),
  );

  return {
    components,
    categories: {
      content: { title: "Tekst en beeld", components: ["MailTitle", "MailText", "MailImage", "MailImageText", "MailLine"] },
      action: { title: "Om op te klikken", components: ["MailButton", "MailHighlight", "MailPosts"] },
    },
    root: {
      fields: { subject: { type: "text", label: "Onderwerp" }, preheader: { type: "textarea", label: "Voorproefje, de regel naast het onderwerp" } } as Fields,
      render: ({ children }: { children?: React.ReactNode }) => <MailFrame context={context} logo="/logo/logo-mail.png" sender={["weFactly"]} leaveUrl="#">{children}</MailFrame>,
    },
  };
}
