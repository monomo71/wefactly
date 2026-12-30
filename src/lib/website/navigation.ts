import { BookOpenIcon, BotIcon, CircleHelpIcon, CornerDownRightIcon, FilesIcon, NewspaperIcon, SearchCheckIcon, TagsIcon } from "lucide-react";

import type { SettingsGroup } from "@/lib/settings-navigation";

/** Het submenu van Website in Beheer. */
export const websiteNavigation: SettingsGroup[] = [
  { title: "Website", items: [{ title: "Pagina's", description: "De openbare website van weFactly", href: "/beheer/website", icon: FilesIcon }, { title: "Blog", description: "Berichten, het nieuwste bovenaan", href: "/beheer/website/blog", icon: NewspaperIcon }] },
  {
    title: "Hulp",
    items: [
      { title: "Kennisbank", description: "Artikelen met uitleg", href: "/beheer/website/kennisbank", icon: BookOpenIcon },
      { title: "Vragen", description: "Veelgestelde vragen met een kort antwoord", href: "/beheer/website/vragen", icon: CircleHelpIcon },
      { title: "Rubrieken", description: "Indeling van de kennisbank en de vragen", href: "/beheer/website/rubrieken", icon: TagsIcon },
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
