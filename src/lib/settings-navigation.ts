import {
  ArchiveIcon,
  PackageIcon,
  CreditCardIcon,
  BellRingIcon,
  BuildingIcon,
  HashIcon,
  HistoryIcon,
  LayersIcon,
  MailIcon,
  MailOpenIcon,
  NewspaperIcon,
  PercentIcon,
  RulerIcon,
  ShieldIcon,
  TagsIcon,
  type LucideIcon,
} from "lucide-react";

export type SettingsItem = { title: string; description: string; href: string; icon: LucideIcon; /** Alleen in beeld als dit aanstaat in Beheer. */ needs?: "plans" | "newsletter" };
export type SettingsGroup = { title: string; items: SettingsItem[] };

/** Het submenu van Instellingen. Een nieuwe instelling voeg je hier toe, met een eigen map in app/(app)/instellingen. */
export const settingsNavigation: SettingsGroup[] = [
  {
    title: "Algemeen",
    items: [
      { title: "Bedrijf", description: "Gegevens op je offertes en facturen", href: "/instellingen/bedrijf", icon: BuildingIcon },
      { title: "Nummering", description: "Nummerreeksen per onderdeel", href: "/instellingen/nummering", icon: HashIcon },
      { title: "Btw en betaling", description: "Standaardwaarden voor offertes en facturen", href: "/instellingen/btw", icon: PercentIcon },
      { title: "E-mail", description: "Waarmee je offertes en facturen verstuurt", href: "/instellingen/e-mail", icon: MailIcon },
      { title: "Online betalen", description: "Facturen laten betalen via Mollie", href: "/instellingen/online-betalen", icon: CreditCardIcon },
      { title: "Herinneringen", description: "Wanneer herinneringen en aanmaningen gaan", href: "/instellingen/herinneringen", icon: BellRingIcon },
      { title: "Mailteksten", description: "Teksten en kleuren van je e-mails", href: "/instellingen/mailteksten", icon: MailOpenIcon },
    ],
  },
  {
    title: "Klanten",
    items: [
      { title: "Klantgroepen", description: "Groepen om klanten in te delen", href: "/instellingen/klantgroepen", icon: TagsIcon },
    ],
  },
  {
    title: "Producten",
    items: [
      { title: "Productgroepen", description: "Groepen om producten in te delen", href: "/instellingen/productgroepen", icon: LayersIcon },
      { title: "Eenheden", description: "Waarin je telt, zoals stuk, uur en meter", href: "/instellingen/eenheden", icon: RulerIcon },
    ],
  },
  {
    title: "Organisatie",
    items: [
      { title: "Pakket", description: "Wat je hebt en wat je kunt kiezen", href: "/instellingen/pakket", icon: PackageIcon, needs: "plans" },
      { title: "Gebruikers", description: "Toegang en rechten", href: "/instellingen/gebruikers", icon: ShieldIcon },
      { title: "Nieuwsbrief", description: "Nieuws en tips van weFactly in je mail", href: "/instellingen/nieuwsbrief", icon: NewspaperIcon, needs: "newsletter" },
      { title: "Logboek", description: "Wat er wanneer naar wie is verstuurd", href: "/instellingen/logboek", icon: HistoryIcon },
      { title: "Back-up", description: "Je hele administratie downloaden", href: "/instellingen/back-up", icon: ArchiveIcon },
    ],
  },
];

export function findSettingsItem(pathname: string) {
  return settingsNavigation.flatMap((group) => group.items).find((item) => item.href === pathname);
}
