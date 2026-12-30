import { z } from "zod";

import {
  checkDutchFields,
  countryCode,
  days,
  normalizeZipCode,
  optionalEmail,
  optionalIban,
  optionalText,
  optionalVatNumber,
  optionalWebsite,
} from "@/lib/validation";

const contactSchema = z.object({
  /** Leeg bij een nieuwe contactpersoon. */
  id: z.uuid().nullable(),
  name: z.string().trim().min(2, "Vul een naam in.").max(200, "Gebruik maximaal 200 tekens."),
  jobTitle: optionalText,
  email: optionalEmail,
  phone: optionalText,
  mobile: optionalText,
  notes: z.string().trim().max(5000, "Gebruik maximaal 5000 tekens."),
  isPrimary: z.boolean(),
});

export const customerSchema = z
  .object({
    name: z.string().trim().min(2, "Vul een bedrijfsnaam of naam in.").max(200, "Gebruik maximaal 200 tekens."),
    kind: z.enum(["business", "consumer"], "Kies zakelijk of particulier."),
    groupId: z.union([z.literal("").transform(() => null), z.uuid("Kies een klantgroep.")]),
    email: optionalEmail,
    invoiceEmail: optionalEmail,
    phone: optionalText,
    mobile: optionalText,
    website: optionalWebsite,
    street: optionalText,
    zipCode: optionalText,
    city: optionalText,
    country: countryCode,
    cocNumber: optionalText,
    vatNumber: optionalVatNumber,
    iban: optionalIban,
    paymentTermDays: z.union([z.literal("").transform(() => null), days(365)]),
    /** Een schakelaar staat alleen in het formulier als hij aan is. */
    autoReminders: z.string().optional().transform(Boolean),
    notes: z.string().trim().max(5000, "Gebruik maximaal 5000 tekens."),
    contacts: z
      .array(contactSchema)
      .max(50, "Voeg maximaal 50 contactpersonen toe.")
      .refine((contacts) => contacts.length === 0 || contacts.filter((contact) => contact.isPrimary).length === 1, "Kies één hoofdcontact."),
  })
  .superRefine(checkDutchFields)
  .transform(normalizeZipCode);

export type CustomerContact = z.output<typeof contactSchema>;
export type CustomerGroup = { id: string; name: string };
export type Customer = z.output<typeof customerSchema> & { id: string; number: string };
/** Ruwe invoer uit het formulier. De server controleert die met customerSchema. */
export type CustomerFormValues = Record<string, FormDataEntryValue | CustomerContact[]> & { contacts: CustomerContact[] };

export const customerKinds = [
  { value: "consumer", label: "Particulier" },
  { value: "business", label: "Zakelijk" },
];
