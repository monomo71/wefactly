/** De brief om elke mail. Ook het voorbeeld in de instellingen gebruikt deze code. */

export type MailLayout = {
  accentColor: string;
  backgroundColor: string;
  /** Naam bovenaan, ook als tekst bij het logo. */
  name: string;
  logo: { src: string; width?: number; height?: number } | null;
  /** Kleine regels onderaan, zoals het adres. */
  footer: string[];
};
export type MailContent = {
  /** Gewone tekst. Een lege regel begint een nieuwe alinea. */
  text: string;
  /** Knop onder de tekst. */
  link?: { label: string; url: string };
  /** Betaalblok onder de brief, met een knop en eventueel een QR-code. */
  payment?: { url: string; qr?: string };
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);

function luminance(color: string) {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const value = parseInt(color.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Wit of bijna zwart, wat het best leesbaar is op deze kleur. */
export const readableOn = (color: string) => ((luminance(color) + 0.05) ** 2 > 1.05 * 0.056 ? "#111111" : "#ffffff");

// Tabellen en stijlen per element, omdat Outlook en Gmail weinig anders begrijpen.
export function renderMailHtml({ text, link, payment }: MailContent, { accentColor, backgroundColor, name, logo, footer }: MailLayout) {
  const table = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
  const font = "font-family:Arial,Helvetica,sans-serif";
  const size = logo?.width && logo.height ? ` width="${logo.width}" height="${logo.height}"` : "";
  const header = logo
    ? `<img src="${escapeHtml(logo.src)}" alt="${escapeHtml(name)}"${size} style="display:block;border:0;max-width:220px;max-height:64px">`
    : `<span style="font-size:20px;font-weight:bold">${escapeHtml(name)}</span>`;
  const paragraphs = text
    .trim()
    .split(/\n{2,}/)
    .map((part) => `<p style="margin:0 0 16px">${escapeHtml(part).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const url = link && escapeHtml(link.url);
  const button = link
    ? `<table ${table} style="margin:8px 0 24px"><tr><td bgcolor="${accentColor}" style="background:${accentColor}"><a href="${url}" style="display:inline-block;padding:13px 22px;${font};font-size:15px;font-weight:bold;color:${readableOn(accentColor)};text-decoration:none">${escapeHtml(link.label)}</a></td></tr></table>` +
      `<p style="margin:0 0 16px;font-size:13px;color:#555555">Werkt de knop niet? Open dan deze link:<br><a href="${url}" style="color:#555555;word-break:break-all">${url}</a></p>`
    : "";
  const payHref = payment && escapeHtml(payment.url);
  // Knop en code staan onder elkaar op een telefoon en naast elkaar op een breed scherm.
  const payBlock = payment
    ? `<table ${table} width="100%" style="margin:8px 0 24px;border:1px solid #dddddd"><tr><td style="padding:20px;${font}">` +
      `<div style="display:inline-block;vertical-align:middle;box-sizing:border-box;width:100%;max-width:272px;padding:0 12px 12px 0"><p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#111111"><strong>Direct online betalen</strong><br>${payment.qr ? "Klik op de knop, of scan de code met de camera van uw telefoon." : "Klik op de knop."}</p>` +
      `<table ${table}><tr><td bgcolor="${accentColor}" style="background:${accentColor}"><a href="${payHref}" style="display:inline-block;padding:13px 22px;${font};font-size:15px;font-weight:bold;color:${readableOn(accentColor)};text-decoration:none">Nu betalen</a></td></tr></table></div>` +
      (payment.qr ? `<div style="display:inline-block;vertical-align:middle"><img src="${escapeHtml(payment.qr)}" alt="QR-code om de factuur te betalen" width="160" height="160" style="display:block;border:0;width:160px;height:160px"></div>` : "") +
      `<p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:#555555">Werkt de knop niet? Open dan deze link:<br><a href="${payHref}" style="color:#555555;word-break:break-all">${payHref}</a></p></td></tr></table>`
    : "";
  const footerColor = readableOn(backgroundColor);
  const footerRow = footer.length
    ? `<tr><td style="padding:20px 32px;${font};font-size:12px;line-height:1.6;color:${footerColor}">${footer.map(escapeHtml).join("<br>")}</td></tr>`
    : "";
  return (
    `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${escapeHtml(name)}</title></head>` +
    `<body style="margin:0;padding:0;background:${backgroundColor}"><table ${table} width="100%" bgcolor="${backgroundColor}" style="background:${backgroundColor}"><tr><td align="center" style="padding:24px 12px">` +
    `<table ${table} width="100%" style="max-width:600px;text-align:left"><tr><td bgcolor="${accentColor}" height="6" style="background:${accentColor};height:6px;font-size:0;line-height:0">&nbsp;</td></tr>` +
    `<tr><td bgcolor="#ffffff" style="background:#ffffff;padding:28px 32px 0;${font};color:#111111">${header}</td></tr>` +
    `<tr><td bgcolor="#ffffff" style="background:#ffffff;padding:28px 32px 16px;${font};font-size:15px;line-height:1.55;color:#111111;overflow-wrap:anywhere">${paragraphs}${button}${payBlock}</td></tr>${footerRow}</table></td></tr></table></body></html>`
  );
}
