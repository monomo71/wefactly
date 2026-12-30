import type { CSSProperties } from "react";

/**
 * Opmaak van de nieuwsbrief. Alleen wat Outlook, Gmail en Apple Mail begrijpen: tabellen, vaste kleuren en gewone lettertypes.
 * Playfair en Geist werken niet in de meeste mailprogramma's, dus Georgia en Arial nemen het over.
 */

export const colors = { ink: "#0b0b12", text: "#33302e", muted: "#625d59", line: "#dedbda", paper: "#ffffff", back: "#f3f1f1", orange: "#ff7a4a", purple: "#9a159f", pink: "#c43fd0", blue: "#2dabff" };
export const bandColors = [colors.orange, colors.purple, colors.pink, colors.blue];

export const serif = "Georgia, 'Times New Roman', serif";
export const sans = "Arial, Helvetica, sans-serif";

export const styles = {
  heading: { margin: 0, fontFamily: serif, fontSize: 36, lineHeight: "42px", fontWeight: "normal", color: colors.ink },
  subheading: { margin: 0, fontFamily: serif, fontSize: 24, lineHeight: "31px", fontWeight: "normal", color: colors.ink },
  text: { margin: 0, fontFamily: sans, fontSize: 16, lineHeight: "26px", color: colors.text },
  small: { margin: 0, fontFamily: sans, fontSize: 13, lineHeight: "21px", color: colors.muted },
} satisfies Record<string, CSSProperties>;

/** Vrije tekst. Elk element krijgt in de mail zijn eigen opmaak, want veel programma's negeren een los stijlblad. */
const text = `font-family:${sans};font-size:16px;line-height:26px;color:${colors.text}`;
export const textRules: Record<string, string> = {
  p: `margin:0 0 16px;${text}`,
  h2: `margin:24px 0 10px;font-family:${serif};font-size:24px;line-height:31px;font-weight:normal;color:${colors.ink}`,
  h3: `margin:20px 0 8px;font-family:${sans};font-size:17px;line-height:25px;font-weight:bold;color:${colors.ink}`,
  ul: `margin:0 0 16px;padding:0 0 0 22px;list-style:disc;${text}`,
  ol: `margin:0 0 16px;padding:0 0 0 22px;list-style:decimal;${text}`,
  li: "margin:0 0 6px",
  blockquote: `margin:0 0 16px;padding:0 0 0 18px;border-left:4px solid ${colors.orange}`,
  a: `color:${colors.ink};text-decoration:underline`,
};

/** Op een telefoon staan kolommen onder elkaar. Outlook op de computer slaat dit over en houdt de kolommen. */
export const mailCss =
  `@media only screen and (max-width:600px){.mail-pad{padding-left:22px!important;padding-right:22px!important}.mail-column{display:block!important;width:100%!important;box-sizing:border-box!important;padding-left:0!important;padding-right:0!important}.mail-column+.mail-column{padding-top:20px!important}.mail-heading{font-size:30px!important;line-height:36px!important}}` +
  // In de editor staat er nog geen opmaak op elk element zelf.
  Object.entries(textRules).map(([tag, rule]) => `.mail-text ${tag}{${rule}}`).join("") +
  ".mail-text :is(h2,h3):first-child{margin-top:0}";
