import { BookOpenIcon, CircleHelpIcon, FilesIcon, NewspaperIcon, TagsIcon } from "lucide-react";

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
];
