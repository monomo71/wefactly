export type FeatureListProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; groups: { title: React.ReactNode; items: { name: React.ReactNode; text: React.ReactNode }[] }[] };

const bands = ["orange", "purple", "pink", "blue"];

/** Alle functies per onderwerp. Elk onderwerp krijgt een baan van het logo. */
export function FeatureList({ anchor, title, text, groups }: FeatureListProps) {
  return (
    <section id={anchor || undefined} className="site-section">
      <div className="site-shell">
        <h2 className="site-heading site-reveal max-w-[18ch]">{title}</h2>
        <p className="site-lead mt-7 max-w-[38rem] text-muted-foreground">{text}</p>
        <div className="mt-20">
          {groups.map((group, index) => (
            <div key={index} className="grid gap-x-16 gap-y-10 border-t py-14 lg:grid-cols-[1fr_2.2fr]">
              <h3 className="site-subheading flex items-start gap-5 lg:sticky lg:top-28 lg:self-start">
                <span aria-hidden className="site-grow mt-0.5 h-9 w-7 shrink-0 [clip-path:polygon(0_0,62%_0,100%_100%,38%_100%)]" style={{ background: `var(--band-${bands[index % bands.length]})` }} />
                {group.title}
              </h3>
              <dl className="grid gap-x-12 gap-y-9 sm:grid-cols-2">
                {group.items.map((item, i) => <div key={i}><dt className="text-lg font-medium">{item.name}</dt><dd className="mt-1.5 text-lg leading-relaxed text-muted-foreground">{item.text}</dd></div>)}
              </dl>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
