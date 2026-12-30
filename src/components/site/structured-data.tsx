import { ARTICLES_SLUG, type PageKind, pathOf, POSTS_SLUG, type SiteData } from "@/lib/website/shared";

type StructuredDataProps = {
  page: { kind: PageKind; slug: string; title: string; authorName: string; postedOn: string | null; publishedAt: Date | null };
  description: string;
  /** Adres van de deelafbeelding, zonder domein. */
  image: string;
  data: SiteData;
  siteUrl: string;
};

/** Gegevens over de pagina in de vorm die zoekmachines lezen (schema.org). Alleen wat ook echt op de site staat. */
export function StructuredData({ page, description, image, data, siteUrl }: StructuredDataProps) {
  const organization = { "@type": "Organization", "@id": `${siteUrl}/#organisatie`, name: "weFactly", url: `${siteUrl}/`, logo: `${siteUrl}/logo/icon-512.png` };
  const url = `${siteUrl}/${pathOf(page.kind, page.slug)}`;
  const crumbs = [
    { name: "Home", item: `${siteUrl}/` },
    ...(page.kind === "article" ? [{ name: "Kennisbank", item: `${siteUrl}/${ARTICLES_SLUG}` }] : page.kind === "post" ? [{ name: "Blog", item: `${siteUrl}/${POSTS_SLUG}` }] : []),
    { name: page.title, item: url },
  ];
  const breadcrumbs = { "@type": "BreadcrumbList", itemListElement: crumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, ...crumb })) };
  const isHome = page.kind === "page" && page.slug === "";
  const graph = isHome
    ? [
        organization,
        { "@type": "WebSite", "@id": `${siteUrl}/#website`, name: "weFactly", url: `${siteUrl}/`, inLanguage: "nl", publisher: { "@id": organization["@id"] } },
        {
          "@type": "SoftwareApplication",
          name: "weFactly",
          description,
          url,
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          offers: data.plans.map((plan) => ({
            "@type": "Offer",
            name: plan.name,
            price: (plan.yearPrice / 100).toFixed(2),
            priceCurrency: "EUR",
            ...(plan.yearPrice > 0 && { priceSpecification: { "@type": "UnitPriceSpecification", price: (plan.yearPrice / 100).toFixed(2), priceCurrency: "EUR", billingDuration: "P1Y", valueAddedTaxIncluded: false } }),
          })),
        },
      ]
    : page.kind === "page"
      ? [breadcrumbs]
      : [
          breadcrumbs,
          {
            "@type": page.kind === "post" ? "BlogPosting" : "Article",
            headline: page.title,
            description,
            image: `${siteUrl}${image}`,
            url,
            inLanguage: "nl",
            datePublished: page.postedOn ?? undefined,
            dateModified: page.publishedAt?.toISOString(),
            author: page.authorName ? { "@type": "Person", name: page.authorName } : { "@id": organization["@id"] },
            publisher: organization,
          },
        ];
  // Een < in een titel mag het script niet kunnen afsluiten.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") }} />;
}
