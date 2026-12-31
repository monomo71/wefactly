import { AtSignIcon, BookOpenIcon, BotIcon, Building2Icon, CircleHelpIcon, CookieIcon, CornerDownRightIcon, FilesIcon, MailIcon, NewspaperIcon, SearchCheckIcon, SendIcon, TagsIcon, UsersIcon } from "lucide-react";

import type { SettingsGroup } from "@/lib/settings-navigation";

/** Het submenu van Website in Beheer. */
export const websiteNavigation: SettingsGroup[] = [
  { title: "Website", items: [{ title: "Pagina's", description: "De openbare website van weFactly", href: "/beheer/website", icon: FilesIcon }, { title: "Blog", description: "Berichten, het nieuwste bovenaan", href: "/beheer/website/blog", icon: NewspaperIcon }, { title: "Bedrijfsgegevens", description: "Wie er achter de website zit", href: "/beheer/website/bedrijfsgegevens", icon: Building2Icon }] },
  {
    title: "Hulp",
    items: [
      { title: "Kennisbank", description: "Artikelen met uitleg", href: "/beheer/website/kennisbank", icon: BookOpenIcon },
      { title: "Vragen", description: "Veelgestelde vragen met een kort antwoord", href: "/beheer/website/vragen", icon: CircleHelpIcon },
      { title: "Rubrieken", description: "Indeling van de kennisbank en de vragen", href: "/beheer/website/rubrieken", icon: TagsIcon },
    ],
  },
  {
    title: "Bezoekers",
    items: [
      { title: "Nieuwsbrieven", description: "Maken, bekijken en versturen", href: "/beheer/website/nieuwsbrieven", icon: MailIcon },
      { title: "Verzendingen", description: "Wat is verstuurd en wat nog komt", href: "/beheer/website/verzendingen", icon: SendIcon },
      { title: "Verzendadres", description: "Een eigen postvak of verzendpartij voor nieuwsbrieven", href: "/beheer/website/verzendadres", icon: AtSignIcon },
      { title: "Aanmeldingen", description: "Wie de nieuwsbrief wil", href: "/beheer/website/nieuwsbrief", icon: UsersIcon },
      { title: "Cookies", description: "Bezoekers en advertenties meten", href: "/beheer/website/cookies", icon: CookieIcon },
    ],
  },
  {
    title: "Vindbaarheid",
    items: [
      { title: "Controle", description: "Hoe elke pagina in Google en bij delen staat", href: "/beheer/website/vindbaarheid", icon: SearchCheckIcon },
      { title: "Oude adressen", description: "Sturen bezoekers door naar het nieuwe adres", href: "/beheer/website/adressen", icon: CornerDownRightIcon },
      { title: "Zoekmachines", description: "Google, Bing en AI", href: "/beheer/website/zoekmachines", icon: BotIcon },
    ],
  },
];
