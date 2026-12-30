"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { settingsNavigation, type SettingsGroup, type SettingsItem } from "@/lib/settings-navigation";
import { websiteNavigation } from "@/lib/website/navigation";
import { cn } from "@/lib/utils";

export function SettingsShell({ available, children }: { available: SettingsItem["needs"][]; children: React.ReactNode }) {
  const groups = settingsNavigation.map((group) => ({ ...group, items: group.items.filter((item) => !item.needs || available.includes(item.needs)) }));
  return <SubmenuShell label="Instellingen" groups={groups}>{children}</SubmenuShell>;
}

export function WebsiteShell({ children }: { children: React.ReactNode }) {
  return <SubmenuShell label="Website" groups={websiteNavigation}>{children}</SubmenuShell>;
}

/** Drie kolommen: hoofdmenu, submenu en de inhoud. Op een smal scherm staat het submenu boven de inhoud. */
function SubmenuShell({ label, groups, children }: { label: string; groups: SettingsGroup[]; children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <nav
        aria-label={label}
        className="shrink-0 border-b lg:w-64 lg:border-r lg:border-b-0"
      >
        <div className="flex gap-6 overflow-x-auto px-5 py-4 lg:sticky lg:top-16 lg:max-h-[calc(100svh-4rem)] lg:flex-col lg:gap-8 lg:overflow-y-auto lg:px-3 lg:py-10">
          {groups.map((group) => (
            <div key={group.title} className="flex shrink-0 flex-col gap-2">
              <h2 className="type-label px-3 text-muted-foreground">{group.title}</h2>
              <ul className="flex gap-0.5 lg:flex-col">
                {group.items.map((item) => {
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
