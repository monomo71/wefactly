"use client";

import { useState } from "react";
import { LayoutDashboardIcon, PackageIcon, PuzzleIcon, ReceiptIcon, ScrollTextIcon, UsersIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const base = [
  { name: "Dashboard", icon: LayoutDashboardIcon },
  { name: "Klanten", icon: UsersIcon },
  { name: "Producten", icon: PackageIcon },
  { name: "Offertes", icon: ScrollTextIcon },
  { name: "Facturen", icon: ReceiptIcon },
];

export type ModuleBuilderProps = { anchor?: string; title: React.ReactNode; text: React.ReactNode; note: React.ReactNode; modules: { key: string; name: string; description: string }[] };

/** Bezoekers zetten modules aan en zien het menu van hun eigen weFactly meegroeien. */
export function ModuleBuilder({ anchor, title, text, note, modules }: ModuleBuilderProps) {
  const [active, setActive] = useState<string[]>(modules.slice(0, 1).map((item) => item.key));
  const toggle = (key: string) => setActive((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  return (
    <section id={anchor || undefined} className="site-section bg-muted">
      <div className="site-shell grid items-center gap-x-16 gap-y-14 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h2 className="site-heading site-reveal">{title}</h2>
          <p className="site-lead mt-7 max-w-[36rem] text-muted-foreground">{text}</p>
          <ul className="mt-10 border-b border-[#cfcbc9]">
            {modules.map((item) => {
              const isOn = active.includes(item.key);
              return (
                <li key={item.key} className="border-t border-[#cfcbc9]">
                  <button type="button" role="switch" aria-checked={isOn} onClick={() => toggle(item.key)} className="flex w-full items-center gap-6 py-5 text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring">
                    <span className="flex-1"><span className="block text-lg font-medium">{item.name}</span><span className="text-muted-foreground">{item.description}</span></span>
                    <span aria-hidden className={cn("relative h-8 w-14 shrink-0 transition-colors", isOn ? "bg-[#7a2bff]" : "bg-[#8d8783]")}><span className={cn("absolute top-1 left-1 h-6 w-6 bg-white transition-transform duration-300 motion-reduce:transition-none", isOn && "translate-x-6")} /></span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 text-sm text-muted-foreground">{note}</p>
        </div>
        <div aria-hidden className="p-6 sm:p-12" style={{ background: "var(--band-pink)" }}>
          <div className="mx-auto max-w-88 bg-white p-5 shadow-[0_2rem_4rem_-1.5rem_rgb(11_11_18/0.6)]">
            <p className="border-b border-[#dedbda] px-3 pt-1 pb-5 font-heading text-2xl">Jouw weFactly</p>
            <ul className="mt-3 min-h-96 text-[0.9375rem]">
              {base.map(({ name, icon: Icon }) => <li key={name} className="flex items-center gap-3 px-3 py-2.5"><Icon className="size-4.5" />{name}</li>)}
              {modules.map((item) => (
                <li key={item.key} className={cn("grid transition-[grid-template-rows,opacity] duration-400 ease-out motion-reduce:transition-none", active.includes(item.key) ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                  <span className="overflow-hidden"><span className="mt-1 flex items-center gap-3 bg-[#eee8f8] px-3 py-2.5 font-medium text-[#62479a]"><PuzzleIcon className="size-4.5" />{item.name}</span></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
