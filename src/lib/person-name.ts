import { z } from "zod";

/** Een naam komt in mails te staan, ook aan een adres dat iemand anders heeft opgegeven. Daarom geen webadres erin. */
export const personName = z
  .string()
  .trim()
  .min(2, "Vul je naam in.")
  .max(100, "Gebruik maximaal 100 tekens.")
  .refine((name) => !/[\r\n\t/\\<>@]|www\.|[\p{L}\p{N}]{2,}\.\p{L}{2,}/iu.test(name), "Vul alleen je naam in, zonder webadres.");
