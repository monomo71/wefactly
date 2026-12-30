import type { MailBlockProps, MailBlockType } from "@/components/newsletter/blocks";
import type { SiteContent } from "@/lib/website/shared";

/** Waarmee een nieuw blok en een nieuwe nieuwsbrief beginnen. */

export const mailDefaults: MailBlockProps = {
  MailTitle: { title: "Een titel die nieuwsgierig maakt", text: "Eén of twee zinnen over wat er in deze mail staat." },
  MailText: { body: "<p>Schrijf hier je tekst.</p>" },
  MailImage: { image: null, href: "" },
  MailImageText: { image: null, imageSide: "left", title: "Een onderwerp", text: "Vertel kort wat de lezer eraan heeft.", action: { label: "Lees meer", href: "/" } },
  MailButton: { action: { label: "Lees meer", href: "/" }, align: "left" },
  MailHighlight: { title: "Dit wil je weten", text: "Een aanbieding, tip of aankondiging die mag opvallen.", action: { label: "Bekijk het", href: "/" }, band: "purple" },
  MailPosts: { title: "Nieuw op de blog", count: "2" },
  MailLine: {},
};

type Start = MailBlockType | { [Type in MailBlockType]: [Type, Partial<MailBlockProps[Type]>] }[MailBlockType];
function mail(subject: string, preheader: string, ...starts: Start[]): SiteContent {
  return {
    version: 1,
    root: { props: { subject, preheader } },
    content: starts.map((start, index) => {
      const [type, own] = typeof start === "string" ? [start, {}] : start;
      return { type, props: { ...structuredClone(mailDefaults[type]), ...own, id: `${type}-${index + 1}` } };
    }),
  };
}

/** Eerste opzet van elke nieuwe nieuwsbrief. Alles is aan te passen. */
export const firstNewsletter = mail(
  "Nieuw in weFactly",
  "Je klanten betalen nu meteen vanuit de mail",
  ["MailTitle", { title: "Sneller betaald, minder werk", text: "Dit kun je nu met weFactly." }],
  ["MailText", { body: "<p>Hallo,</p><p>Een factuur maken is snel gedaan. Wachten op je geld duurt langer. Daarom helpt weFactly je ook na het versturen.</p>" }],
  ["MailHighlight", { title: "Een betaalknop in je factuur", text: "Koppel Mollie en je klant betaalt met een klik of met de QR-code. Je factuur komt vanzelf op betaald te staan.", action: { label: "Zo stel je het in", href: "/kennisbank" }, band: "purple" }],
  ["MailText", { body: "<h2>Herinneren gaat vanzelf</h2><p>Kies na hoeveel dagen een klant een herinnering krijgt. weFactly stuurt hem, in jouw woorden.</p>" }],
  ["MailButton", { action: { label: "Naar weFactly", href: "/dashboard" }, align: "left" }],
  "MailPosts",
);
