/**
 * Haalt een bestand op zonder de pagina te verlaten. Met window.open(url, "_self") breekt Safari alles af wat de pagina
 * op dat moment laadt. Next.js laadt dan de hele pagina opnieuw, en dat breekt weer de download af.
 */
export function startDownload(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "";
  document.body.append(link);
  link.click();
  link.remove();
}
