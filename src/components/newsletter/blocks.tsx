import type { CSSProperties } from "react";

import type { PostCard, SiteLink, SitePicture } from "@/lib/website/shared";

import { colors, styles } from "./styles";

/** De blokken van een nieuwsbrief. De editor en de verstuurde mail gebruiken precies deze code. */

/** Wat per plek anders is: in de editor en het voorbeeld een gewoon adres, in de mail het hele adres of een bijlage. */
export type MailContext = { image: (id: string) => string; link: (href: string) => string; posts: PostCard[] };

type Node = React.ReactNode;
type Band = "orange" | "purple" | "pink" | "blue" | "ink";
export type MailBlockProps = {
  MailTitle: { title: Node; text: Node };
  MailText: { body: Node };
  MailImage: { image: SitePicture | null; href: string };
  MailImageText: { image: SitePicture | null; imageSide: "left" | "right"; title: Node; text: Node; action: SiteLink };
  MailButton: { action: SiteLink; align: "left" | "center" };
  MailHighlight: { title: Node; text: Node; action: SiteLink; band: Band };
  MailPosts: { title: Node; count: "1" | "2" | "3" };
  MailLine: Record<never, never>;
};
export type MailBlockType = keyof MailBlockProps;

const WIDTH = 536;
const table = { role: "presentation", cellPadding: 0, cellSpacing: 0, border: 0 } as const;

/** Een rij van de nieuwsbrief, met links en rechts dezelfde ruimte. */
function Row({ children, top = 0, bottom = 32, style }: { children: Node; top?: number; bottom?: number; style?: CSSProperties }) {
  return <table {...table} width="100%"><tbody><tr><td className="mail-pad" style={{ padding: `${top}px 32px ${bottom}px`, ...style }}>{children}</td></tr></tbody></table>;
}

/** Outlook op de computer kent geen ruimte om een link heen, wel om een cel. Andere programma's slaan dit over. */
const outlookPadding = { msoPaddingAlt: "13px 26px" } as CSSProperties;

function Button({ action, context, isInverted }: { action: SiteLink; context: MailContext; isInverted?: boolean }) {
  if (!action.label) return null;
  const background = isInverted ? colors.paper : colors.ink;
  return (
    <table {...table}><tbody><tr><td style={{ backgroundColor: background, ...outlookPadding }}>
      <a href={context.link(action.href)} style={{ ...styles.text, display: "inline-block", padding: "13px 26px", fontWeight: "bold", color: isInverted ? colors.ink : colors.paper, textDecoration: "none", backgroundColor: background }}>{action.label}</a>
    </td></tr></tbody></table>
  );
}

function Picture({ image, width, context }: { image: SitePicture | null; width: number; context: MailContext }) {
  // Zonder afbeelding een leeg vlak, zodat je in de editor ziet waar hij komt.
  if (!image) return <div style={{ backgroundColor: colors.back, height: Math.round(width * 0.56), width: "100%" }} />;
  // eslint-disable-next-line @next/next/no-img-element -- in een mail bestaat next/image niet
  return <img src={context.image(image.id)} alt={image.alt} width={width} style={{ display: "block", width: "100%", maxWidth: width, height: "auto", border: 0 }} />;
}

export const mailBlocks: { [Type in MailBlockType]: (props: MailBlockProps[Type], context: MailContext) => Node } = {
  MailTitle: ({ title, text }) => (
    <Row bottom={24}>
      <h1 className="mail-heading" style={styles.heading}>{title}</h1>
      {text && <p style={{ ...styles.text, fontSize: 18, lineHeight: "28px", color: colors.muted, margin: "14px 0 0" }}>{text}</p>}
    </Row>
  ),
  MailText: ({ body }) => <Row bottom={16}><div className="mail-text">{body}</div></Row>,
  MailImage: ({ image, href }, context) => <Row>{href && image ? <a href={context.link(href)}><Picture image={image} width={WIDTH} context={context} /></a> : <Picture image={image} width={WIDTH} context={context} />}</Row>,
  MailImageText: ({ image, imageSide, title, text, action }, context) => {
    const side = imageSide === "left" ? { paddingRight: 14 } : { paddingLeft: 14 };
    const picture = <td key="picture" className="mail-column" width="50%" style={{ verticalAlign: "top", ...side }}><Picture image={image} width={WIDTH / 2 - 14} context={context} /></td>;
    const words = (
      <td key="words" className="mail-column" width="50%" style={{ verticalAlign: "top", ...(imageSide === "left" ? { paddingLeft: 14 } : { paddingRight: 14 }) }}>
        <h2 style={styles.subheading}>{title}</h2>
        <p style={{ ...styles.text, margin: "10px 0 16px" }}>{text}</p>
        <Button action={action} context={context} />
      </td>
    );
    return <Row><table {...table} width="100%"><tbody><tr>{imageSide === "left" ? [picture, words] : [words, picture]}</tr></tbody></table></Row>;
  },
  MailButton: ({ action, align }, context) => <Row><table {...table} align={align}><tbody><tr><td><Button action={action} context={context} /></td></tr></tbody></table></Row>,
  MailHighlight: ({ title, text, action, band }, context) => {
    // Alleen op de donkere kleuren is wit goed te lezen.
    const isDark = band === "ink" || band === "purple";
    return (
      <Row>
        <table {...table} width="100%"><tbody><tr><td style={{ backgroundColor: colors[band], padding: "30px 28px" }}>
          <h2 style={{ ...styles.subheading, color: isDark ? colors.paper : colors.ink }}>{title}</h2>
          <p style={{ ...styles.text, color: isDark ? colors.paper : colors.ink, margin: action.label ? "10px 0 20px" : "10px 0 0" }}>{text}</p>
          <Button action={action} context={context} isInverted={isDark} />
        </td></tr></tbody></table>
      </Row>
    );
  },
  MailPosts: ({ title, count }, context) => (
    <Row>
      <h2 style={styles.subheading}>{title}</h2>
      {context.posts.length === 0 && <p style={{ ...styles.small, margin: "10px 0 0" }}>Er staan nog geen blogberichten online. In de mail blijft dit blok dan weg.</p>}
      <table {...table} width="100%"><tbody>
        {context.posts.slice(0, Number(count)).map((post) => (
          <tr key={post.slug}><td style={{ borderBottom: `1px solid ${colors.line}`, padding: "18px 0" }}>
            <a href={context.link(`/blog/${post.slug}`)} style={{ ...styles.text, fontSize: 17, fontWeight: "bold", color: colors.ink, textDecoration: "underline" }}>{post.title}</a>
            <p style={{ ...styles.text, margin: "4px 0 0" }}>{post.summary}</p>
          </td></tr>
        ))}
      </tbody></table>
    </Row>
  ),
  MailLine: () => <Row><table {...table} width="100%"><tbody><tr><td style={{ borderTop: `1px solid ${colors.line}`, fontSize: 0, lineHeight: "0px" }}>&nbsp;</td></tr></tbody></table></Row>,
};
export const isMailBlockType = (type: string): type is MailBlockType => Object.hasOwn(mailBlocks, type);
