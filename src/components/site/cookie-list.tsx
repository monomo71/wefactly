import { categories, type CookieCategory, inUse, necessaryCookies, trackers, type Trackers } from "@/lib/website/cookies";

import { CookieButton } from "./cookie-notice";

type Row = { name: string; purpose: string; duration: string };

/** Alle cookies van de website, met waarvoor en hoe lang. Vult zichzelf in. */
export function CookieList({ config }: { config: Trackers }) {
  const used = inUse(config);
  const groups = (Object.keys(categories) as CookieCategory[]).map((category) => ({ ...categories[category], services: used.filter((key) => trackers[key].category === category).map((key) => trackers[key]) })).filter((group) => group.services.length > 0);
  return (
    <section className="site-shell flex flex-col gap-16 pb-24 lg:pb-36">
      <div>
        <h2 className="site-subheading">Nodig voor de site en de app</h2>
        <p className="site-prose mt-4 text-muted-foreground">Deze cookies zorgen dat alles werkt. Ze volgen je niet, dus hiervoor vragen we geen toestemming.</p>
        <Cookies rows={necessaryCookies} />
      </div>
      {groups.map((group) => (
        <div key={group.title}>
          <h2 className="site-subheading">{group.title}</h2>
          <p className="site-prose mt-4 text-muted-foreground">{group.text} Dit gebeurt alleen als jij het toestaat.</p>
          {group.services.map((service) => (
            <div key={service.name} className="mt-8">
              <h3 className="text-lg font-medium">{service.name}</h3>
              <p className="mt-1 text-muted-foreground">De gegevens gaan naar {service.company}. <a href={service.privacyUrl} rel="noopener" className="text-foreground underline underline-offset-4">Lees wat {service.company.split(" (")[0]} ermee doet</a></p>
              <Cookies rows={service.cookies} />
            </div>
          ))}
        </div>
      ))}
      {used.length > 0 ? (
        <div>
          <h2 className="site-subheading">Van gedachten veranderd?</h2>
          <p className="site-prose mt-4 text-muted-foreground">Je past je keuze aan wanneer je wilt. Zeg je nee, dan halen we de cookies weg.</p>
          <CookieButton className="mt-6 min-h-13 border border-foreground px-7 text-base font-medium transition-colors outline-offset-4 hover:bg-foreground hover:text-background focus-visible:outline-2" />
        </div>
      ) : (
        <p className="site-prose">Andere cookies gebruiken we niet. Daarom zie je ook geen melding.</p>
      )}
    </section>
  );
}

function Cookies({ rows }: { rows: Row[] }) {
  return (
    <dl className="mt-6 border-t">
      {rows.map((row) => (
        <div key={row.name} className="grid gap-x-8 gap-y-1 border-b py-4 md:grid-cols-[1fr_2fr_1fr]">
          <dt className="font-medium wrap-anywhere">{row.name}</dt>
          <dd>{row.purpose}</dd>
          <dd className="text-muted-foreground">{row.duration}</dd>
        </div>
      ))}
    </dl>
  );
}
