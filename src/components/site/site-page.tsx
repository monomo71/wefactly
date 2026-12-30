import type { SiteContent, SiteData } from "@/lib/website/shared";

import { type ArticleInfo, ArticleView } from "./article-view";
import { Blocks } from "./blocks";
import "./site.css";

type SitePageViewProps = { content: SiteContent; frame: SiteContent; data: SiteData; isHome: boolean; hideMissing?: boolean; /** Alleen bij een artikel of blogbericht. */ article?: ArticleInfo | null };

/** Een hele pagina van de website: menu, inhoud en onderkant. */
export function SitePageView({ content, frame, data, isHome, hideMissing = true, article }: SitePageViewProps) {
  const options = { data, isHome, hideMissing };
  const main = <Blocks content={content.content} {...options} />;
  return (
    <div className="site">
      <Blocks content={frame.content.slice(0, 1)} {...options} />
      <main>{article ? <ArticleView info={article} data={data}>{main}</ArticleView> : main}</main>
      <Blocks content={frame.content.slice(1)} {...options} />
    </div>
  );
}
