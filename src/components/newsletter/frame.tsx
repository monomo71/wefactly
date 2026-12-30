import type { MailContext } from "./blocks";
import { bandColors, colors, mailCss, styles } from "./styles";

export type MailFrameProps = {
  children: React.ReactNode;
  context: MailContext;
  logo: string;
  /** Afzender onderaan, zoals het adres. */
  sender: string[];
  leaveUrl: string;
};

const table = { role: "presentation", cellPadding: 0, cellSpacing: 0, border: 0 } as const;

/** Wat om elke nieuwsbrief zit: logo, kleurbanen en onderaan de afmeldlink. Die is niet weg te halen. */
export function MailFrame({ children, context, logo, sender, leaveUrl }: MailFrameProps) {
  const link = { color: colors.muted, textDecoration: "underline" };
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: mailCss }} />
      <table {...table} width="100%" style={{ backgroundColor: colors.back }}><tbody><tr><td align="center" style={{ padding: "24px 12px" }}>
        <span data-outlook="open" />
        <table {...table} width="600" style={{ width: "100%", maxWidth: 600, textAlign: "left" }}><tbody>
          <tr><td><table {...table} width="100%"><tbody><tr>{bandColors.map((color) => <td key={color} width="25%" height={8} style={{ backgroundColor: color, fontSize: 0, lineHeight: "8px" }}>&nbsp;</td>)}</tr></tbody></table></td></tr>
          <tr><td className="mail-pad" style={{ backgroundColor: colors.paper, padding: "32px 32px 36px" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- in een mail bestaat next/image niet */}
            <a href={context.link("/")}><img src={logo} alt="weFactly" width={150} style={{ display: "block", width: 150, height: "auto", border: 0 }} /></a>
          </td></tr>
          <tr><td style={{ backgroundColor: colors.paper, paddingBottom: 12 }}>{children}</td></tr>
          <tr><td className="mail-pad" style={{ padding: "26px 32px" }}>
            <p style={styles.small}>Je krijgt deze mail omdat je je hebt aangemeld voor de nieuwsbrief van weFactly. <a href={leaveUrl} style={link}>Afmelden</a></p>
            {sender.length > 0 && <p style={{ ...styles.small, margin: "10px 0 0" }}>{sender.map((line, index) => <span key={index}>{index > 0 && <br />}{line}</span>)}</p>}
          </td></tr>
        </tbody></table>
        <span data-outlook="close" />
      </td></tr></tbody></table>
    </>
  );
}
