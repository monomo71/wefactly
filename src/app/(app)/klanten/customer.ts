import { z } from "zod";

export const customerGroups = [
  { value: "zakelijk", label: "Zakelijk" },
  { value: "particulier", label: "Particulier" },
];

const optionalText = z.string().trim();

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Vul een naam van minimaal 2 tekens in."),
  group: z.enum(["zakelijk", "particulier"], "Kies een klantgroep."),
  contact: optionalText,
  email: z.union([z.literal(""), z.email("Vul een geldig e-mailadres in.")]),
  phone: optionalText,
  street: optionalText,
  zipCode: optionalText,
  city: optionalText,
  notes: optionalText,
});

export type CustomerInput = z.infer<typeof customerSchema>;
export type Customer = CustomerInput & { id: string; number: string };
