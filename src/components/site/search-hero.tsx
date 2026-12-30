import { SearchIcon } from "lucide-react";

import { Bands } from "./bands";

/** Grote kop met een zoekveld. */
export function SearchHero({ title, text, label, children, ...input }: { title: React.ReactNode; text: React.ReactNode; label: string; children?: React.ReactNode } & Omit<React.ComponentProps<"input">, "title">) {
  return (
    <div className="site-ink relative overflow-clip">
      <Bands className="absolute top-1/2 right-0 hidden h-[125%] w-auto max-w-none translate-x-[28%] -translate-y-1/2 lg:block" />
      <div className="site-shell relative pt-16 pb-16 lg:pt-28 lg:pb-24">
        <h1 className="site-display max-w-[13ch]">{title}</h1>
        <p className="site-lead mt-7 max-w-[34rem] text-muted-foreground">{text}</p>
        <label className="mt-10 flex max-w-[44rem] items-center gap-4 bg-white px-5 text-[#0b0b12] has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-[#2bd0ff]">
          <SearchIcon aria-hidden className="size-6 shrink-0" />
          <span className="sr-only">{label}</span>
          <input type="search" placeholder={label} maxLength={100} autoComplete="off" className="h-16 w-full min-w-0 bg-transparent text-lg outline-none placeholder:text-[#625d59] sm:text-xl" {...input} />
        </label>
        {children}
      </div>
    </div>
  );
}
