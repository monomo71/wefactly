import {
  ActivityIcon,
  Building2Icon,
  DatabaseBackupIcon,
  FileTextIcon,
  GlobeIcon,
  LayersIcon,
  LayoutDashboardIcon,
  LifeBuoyIcon,
  MailIcon,
  MailOpenIcon,
  PackageIcon,
  PlugIcon,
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
  { title: "Hulp", href: "/hulp", icon: LifeBuoyIcon },
  { title: "Instellingen", href: "/instellingen", icon: SettingsIcon },
];

/** Het menu van de beheeromgeving, alleen voor de beheerder van weFactly. */
export const adminNavigation: NavItem[] = [
  { title: "Bedrijven", href: "/beheer", icon: Building2Icon },
  { title: "Tickets", href: "/beheer/tickets", icon: LifeBuoyIcon },
  { title: "Pakketten", href: "/beheer/pakketten", icon: LayersIcon },
  { title: "Website", href: "/beheer/website", icon: GlobeIcon },
  { title: "E-mail", href: "/beheer/e-mail", icon: MailIcon },
  { title: "Mailteksten", href: "/beheer/mailteksten", icon: MailOpenIcon },
  { title: "Back-ups", href: "/beheer/back-ups", icon: DatabaseBackupIcon },
  { title: "Bewaking", href: "/beheer/bewaking", icon: ActivityIcon },
  { title: "Microsoft", href: "/beheer/microsoft", icon: PlugIcon },
];

/** Het menu-onderdeel dat het best bij het adres past. */
export function findNavItem(pathname: string, items = [...mainNavigation, ...footerNavigation, ...adminNavigation]) {
  return items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .toSorted((a, b) => b.href.length - a.href.length)
    .at(0);
}
