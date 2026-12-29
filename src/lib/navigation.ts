import {
  Building2Icon,
  FileTextIcon,
  LayoutDashboardIcon,
  PackageIcon,
  ReceiptIcon,
  SettingsIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { title: string; href: string; icon: LucideIcon };

/** Het menu van de app. Een nieuw onderdeel voeg je alleen hier toe. */
export const mainNavigation: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon },
  { title: "Klanten", href: "/klanten", icon: UsersIcon },
  { title: "Producten", href: "/producten", icon: PackageIcon },
  { title: "Offertes", href: "/offertes", icon: FileTextIcon },
  { title: "Facturen", href: "/facturen", icon: ReceiptIcon },
];

export const footerNavigation: NavItem[] = [
  { title: "Instellingen", href: "/instellingen", icon: SettingsIcon },
];

/** Het menu van de beheeromgeving, alleen voor de beheerder van weFactly. */
export const adminNavigation: NavItem[] = [{ title: "Organisaties", href: "/beheer", icon: Building2Icon }];

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findNavItem(pathname: string) {
  return [...mainNavigation, ...footerNavigation, ...adminNavigation].find((item) => isActivePath(pathname, item.href));
}
