import "server-only";

import { Resolver } from "node:dns/promises";

/** Geeft het domein terug als het zeker niet bestaat. Zonder internet of bij twijfel null, want dan valt er niets te zeggen. */
export async function findMissingDomain(email: string | undefined) {
  const domain = email?.split("@")[1];
  if (!domain) return null;
  const resolver = new Resolver({ timeout: 1500, tries: 1 });
  try {
    await resolver.resolveMx(domain);
    return null;
  } catch (error) {
    // ENODATA betekent dat het domein wel bestaat, maar geen mail ontvangt.
    return (error as NodeJS.ErrnoException).code === "ENOTFOUND" ? domain : null;
  }
}
