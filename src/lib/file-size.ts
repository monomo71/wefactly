/** Grootte van een bestand, zoals 4,2 MB. */
export function formatSize(bytes: number) {
  if (bytes === 0) return "-";
  const units = ["B", "kB", "MB", "GB", "TB"];
  const step = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1000)));
  return `${(bytes / 1000 ** step).toLocaleString("nl-NL", { maximumFractionDigits: step > 1 ? 1 : 0 })} ${units[step]}`;
}
