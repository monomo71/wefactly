"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Logo } from "@/components/template/logo";
import { NotificationBell } from "@/components/template/notification-bell";
import { UserMenu, type UserMenuProps } from "@/components/template/user-menu";
import { ThemeToggle } from "@/components/template/theme-toggle";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { adminNavigation, findNavItem, footerNavigation, mainNavigation, type NavItem } from "@/lib/navigation";
import { findSettingsItem } from "@/lib/settings-navigation";

type AppShellProps = {
  /** De gewone app of de beheeromgeving van weFactly. */
  area: "app" | "admin";
  account: UserMenuProps;
  /** Aantal dat aandacht vraagt per menu-onderdeel, op adres. */
  counts?: Record<string, number>;
  children: React.ReactNode;
};

/** Vaste omlijsting van elke pagina: menu links, bovenbalk met kruimelpad en gebruikersmenu. */
export function AppShell({ area, account, counts = {}, children }: AppShellProps) {
  const isAdmin = area === "admin";

  return (
    <SidebarProvider>
      <Sidebar role="complementary" aria-label="Menu">
        <SidebarHeader className="h-16 justify-center border-b border-sidebar-border px-5">
          <Link href="/dashboard" className="self-start">
            <Logo />
          </Link>
        </SidebarHeader>
        <SidebarContent className="py-4">
          <NavMenu items={isAdmin ? adminNavigation : mainNavigation} counts={counts} label="Hoofdmenu" />
        </SidebarContent>
        {!isAdmin && (
          <SidebarFooter className="border-t border-sidebar-border px-0 py-4">
            <NavMenu items={footerNavigation} counts={counts} label="Beheer" />
          </SidebarFooter>
        )}
      </Sidebar>
      <SidebarInset className="min-w-0">
        <TopBar home={isAdmin ? "Beheer" : "weFactly"} account={account} />
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}

function NavMenu({ items, counts, label }: { items: NavItem[]; counts: Record<string, number>; label: string }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarGroup className="px-2 py-0">
      <nav aria-label={label}>
        <SidebarMenu>
          {items.map((item) => {
            const active = item === findNavItem(pathname, items);
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  isActive={active}
                  render={
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpenMobile(false)}
                    />
                  }
                >
                  <item.icon />
                  <span>{item.title}</span>
                  {counts[item.href] > 0 && <span className="ml-auto text-xs font-bold tabular-nums">{counts[item.href]}<span className="sr-only"> ongelezen</span></span>}
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </nav>
    </SidebarGroup>
  );
}

function TopBar({ home, account }: { home: string; account: UserMenuProps }) {
  const pathname = usePathname();
  const current = findNavItem(pathname);
  const setting = findSettingsItem(pathname);

  return (
    <header className="page-gutter sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 border-b bg-background">
      <SidebarTrigger className="-ml-2 md:hidden" />
      <Breadcrumb className="flex-1">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href={account.area === "admin" ? "/beheer" : "/"} />}>{home}</BreadcrumbLink>
          </BreadcrumbItem>
          {current && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {setting ? (
                  <BreadcrumbLink render={<Link href={current.href} />}>{current.title}</BreadcrumbLink>
                ) : (
                  <BreadcrumbPage>{current.title}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </>
          )}
          {setting && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{setting.title}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </BreadcrumbList>
      </Breadcrumb>
      {account.area === "app" && <NotificationBell />}
      <ThemeToggle />
      <UserMenu {...account} />
    </header>
  );
}
