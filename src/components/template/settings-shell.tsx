"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { settingsNavigation } from "@/lib/settings-navigation";
import { cn } from "@/lib/utils";

/** Instellingen in drie kolommen: hoofdmenu, submenu en de velden. Op een smal scherm staat het submenu boven de velden. */
export function SettingsShell({ hasPlans, children }: { hasPlans: boolean; children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <nav
        aria-label="Instellingen"
        className="shrink-0 border-b lg:w-64 lg:border-r lg:border-b-0"
      >
        <div className="flex gap-6 overflow-x-auto px-5 py-4 lg:sticky lg:top-16 lg:max-h-[calc(100svh-4rem)] lg:flex-col lg:gap-8 lg:overflow-y-auto lg:px-3 lg:py-10">
          {settingsNavigation.map((group) => (
            <div key={group.title} className="flex shrink-0 flex-col gap-2">
              <h2 className="type-label px-3 text-muted-foreground">{group.title}</h2>
              <ul className="flex gap-0.5 lg:flex-col">
                {group.items.filter((item) => hasPlans || !item.needsPlans).map((item) => {
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex h-9 items-center gap-2 px-3 text-sm whitespace-nowrap hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2",
                          active && "bg-foreground font-medium text-background hover:bg-foreground",
                        )}
                      >
                        <item.icon aria-hidden className="size-4 shrink-0" />
                        {item.title}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
