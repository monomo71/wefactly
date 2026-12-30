import type { SiteContent, SiteData } from "@/lib/website/shared";

import { Blocks } from "./blocks";
import "./site.css";

/** Een hele pagina van de website: menu, inhoud en onderkant. */
export function SitePageView({ content, frame, data, isHome, hideMissing = true }: { content: SiteContent; frame: SiteContent; data: SiteData; isHome: boolean; hideMissing?: boolean }) {
  const options = { data, isHome, hideMissing };
  return (
    <div className="site">
      <Blocks content={frame.content.slice(0, 1)} {...options} />
      <main><Blocks content={content.content} {...options} /></main>
      <Blocks content={frame.content.slice(1)} {...options} />
    </div>
  );
}
