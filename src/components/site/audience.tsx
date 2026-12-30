export type AudienceProps = { title: string; items: { title: string; text: string; points: string[] }[] };

/** Voor wie het is, naast elkaar. */
export function Audience({ title, items }: AudienceProps) {
  return (
    <section className="site-section">
      <div className="site-shell">
        <h2 className="site-heading site-reveal max-w-[17ch]">{title}</h2>
        <div className="mt-16 grid gap-px border-y bg-border lg:grid-cols-2">
          {items.map((item) => (
            <div key={item.title} className="bg-background py-10 lg:px-12 lg:py-14 lg:first:pl-0 lg:last:pr-0">
              <h3 className="site-subheading">{item.title}</h3>
              <p className="mt-4 max-w-[34rem] text-lg leading-relaxed text-muted-foreground">{item.text}</p>
              <ul className="mt-8 flex flex-col gap-3 text-lg">
                {item.points.map((point) => <li key={point} className="flex gap-4"><span aria-hidden className="mt-1 h-5 w-3 shrink-0 bg-[#ff2f74] [clip-path:polygon(0_0,60%_0,100%_100%,40%_100%)]" />{point}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
