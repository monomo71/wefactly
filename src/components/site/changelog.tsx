import type { Release } from "@/lib/website/shared";

/** Alle versies uit CHANGELOG.md, de nieuwste bovenaan. */
export function Changelog({ releases }: { releases: Release[] }) {
  return (
    <section className="site-shell pb-24">
      {releases.map((release) => (
        <article key={release.version} id={`versie-${release.version}`} className="grid gap-x-16 gap-y-8 border-t py-14 lg:grid-cols-[1fr_1.9fr]">
          <h2 className="site-heading lg:sticky lg:top-28 lg:self-start">{release.version}</h2>
          <div>
            {release.intro && <p className="site-lead">{release.intro}</p>}
            <ul className="mt-8 flex flex-col">
              {release.items.map((item) => <li key={item} className="border-t py-4 text-lg leading-relaxed text-muted-foreground first:border-0 first:pt-0">{item}</li>)}
            </ul>
          </div>
        </article>
      ))}
    </section>
  );
}
