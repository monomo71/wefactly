/** Eigen header waarin we het gecontroleerde adres doorgeven aan de inlogmodule. */
export const VISITOR_HEADER = "x-wefactly-visitor";

/** IPv6 telt per netwerk (/64), want één aansluiting heeft daarbinnen miljarden adressen. */
function toNetwork(address: string) {
  if (!address.includes(":") || address.includes(".")) return address.replace(/^::ffff:/i, "");
  const [start, end] = address.toLowerCase().split("::");
  const left = start ? start.split(":") : [];
  const right = end ? end.split(":") : [];
  const middle = address.includes("::") ? Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0") : [];
  return `${[...left, ...middle, ...right].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":")}::`;
}

/**
 * Het adres van de bezoeker, of null als dat niet te vertrouwen is.
 * Iedereen kan zelf een x-forwarded-for meesturen. Alleen wat onze eigen proxy er achteraan zet, klopt.
 * TRUSTED_PROXIES is het aantal proxy's voor weFactly.
 */
export function visitorAddress(headers: Headers) {
  const proxies = Number(process.env.TRUSTED_PROXIES) || 0;
  if (proxies < 1) return null;
  const address = headers.get("x-forwarded-for")?.split(",").at(-proxies)?.trim();
  return address && /^[0-9a-f.:]{3,45}$/i.test(address) ? toNetwork(address) : null;
}
