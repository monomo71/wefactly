import { companyLabel, type SiteCompany } from "@/lib/website/shared";

export type CompanyDetailsProps = { anchor?: string; title: React.ReactNode; /** Mail en telefoon groot erboven, voor de contactpagina. */ isLarge: boolean; company: SiteCompany | null };

/** Bij +31 (0)6 hoort de nul tussen haakjes er niet bij als je belt. */
const callable = (phone: string) => `tel:${phone.replace(/^(\s*(?:\+|00).*?)\(0\)/, "$1").replace(/[^\d+]/g, "")}`;
const grouped = (iban: string) => iban.replace(/\s/g, "").replace(/(.{4})(?=.)/g, "$1 ");
const link = "underline underline-offset-4 outline-offset-4 focus-visible:outline-2";

/** Wie er achter de website zit, met alles wat wettelijk op een website hoort. Vult zichzelf in. */
export function CompanyDetails({ anchor, title, isLarge, company }: CompanyDetailsProps) {
  if (!company) return null;
  const { name, legalName, street, zipCode, city, country, email, phone, cocNumber, vatNumber, iban, accountHolder } = company;
  const place = [zipCode, city].filter(Boolean).join(" ");
  const rows: [label: string, value: React.ReactNode][] = [
    ["Bedrijf", companyLabel(company)],
    ["Naam bij de KVK", legalName !== name && legalName],
    ["Adres", (street || place) && <address className="not-italic">{street}{street && <br />}{place}{place && <br />}{country}</address>],
    ["Telefoon", !isLarge && phone && <a href={callable(phone)} className={link}>{phone}</a>],
    ["E-mail", !isLarge && email && <a href={`mailto:${email}`} className={link}>{email}</a>],
    ["KVK-nummer", cocNumber],
    ["Btw-nummer", vatNumber],
    ["Rekeningnummer", iban && <>{grouped(iban)}{accountHolder && <span className="block text-muted-foreground">Ten name van {accountHolder}</span>}</>],
  ];
  const ways = [
    { label: "Mail ons", value: email, href: `mailto:${email}`, band: "orange" },
    { label: "Bel ons", value: phone, href: callable(phone), band: "blue" },
  ].filter((way) => way.value);
  return (
    <section id={anchor || undefined} className="py-14 lg:py-20">
      {isLarge && ways.length > 0 && (
        <ul className="site-shell mb-20 grid gap-5 lg:grid-cols-2">
          {ways.map((way) => (
            <li key={way.label}>
              <a href={way.href} className="group flex h-full min-h-56 flex-col justify-between gap-12 p-7 text-[#0b0b12] outline-offset-4 focus-visible:outline-2 lg:min-h-72 lg:p-10" style={{ background: `var(--band-${way.band})` }}>
                <span className="text-lg font-medium">{way.label}</span>
                <span className="site-subheading wrap-anywhere decoration-2 underline-offset-8 group-hover:underline">{way.value}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="site-shell">
        {title && <h2 className="site-subheading mb-8">{title}</h2>}
        <dl className="max-w-[46rem] border-t text-lg">
          {rows.filter(([, value]) => value).map(([label, value]) => (
            <div key={label} className="grid gap-x-8 gap-y-1 border-b py-4 sm:grid-cols-[1fr_2fr]">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
