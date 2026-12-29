import { z } from "zod";

// Zod Schema voor één Enkel Adres
export const addressSchema = z.object({
  street: z.string().min(1, "Straat is verplicht"),
  houseNumber: z.string().min(1, "Huisnummer is verplicht"),
  zipCode: z.string().min(4, "Min. 4 karakters").regex(/^[1-9][0-9]{3}\s?[A-Za-z]{2}$/, "Ongeldige postcode (vb. 1234 AB)"),
  city: z.string().min(1, "Woonplaats is verplicht"),
  country: z.string().min(2, "Land is verplicht"),
});

// Zod Schema voor Financiële Gegevens (optioneel of semi-verplicht)
export const financialSchema = z.object({
  cocNumber: z.string().regex(/^\d{8}$/, "KVK nummer moet exact 8 cijfers zijn").optional().or(z.literal('')),
  vatNumber: z.string().regex(/^[A-Z]{2}[0-9A-Za-z+*]{2,12}$/, "Ongeldig BTW nummer format").optional().or(z.literal('')),
  accountHolderName: z.string().optional(),
  iban: z.string().regex(/^[A-Z]{2}\d{2}[A-Z0-9]{4}\d{10}$/, "Ongeldige IBAN").optional().or(z.literal('')),
  bankName: z.string().optional(),
  bicSwift: z.string().optional(),
});

// Zod Schema voor het Invoeren van een Klant (De "Create" of "Edit" payload)
// Let op: 'id' en 'createdAt' zetten we niet in het schema, want die genereren we in de backend/Mock repo.
export const customerFormSchema = z.object({
  companyName: z.string().min(2, "Bedrijfsnaam/Naam moet minimaal 2 karakters bevatten"),
  email: z.string().email("Ongeldig e-mailadres").optional().or(z.literal('')),
  phone: z.string().min(10, "Telefoonnummer moet minstens 10 cijfers hebben").optional().or(z.literal('')),
  website: z.string().url("Moet een geldige URL zijn (incl. https://)").optional().or(z.literal('')),
  groupId: z.string().optional(),
  address: addressSchema,
  bankDetails: financialSchema.optional(),
  internalNotes: z.string().optional(),
  
  // Contactpersonen
  contacts: z.array(
    z.object({
      salutation: z.enum(["Dhr.", "Mevr.", "Familie", "Geen"]),
      firstName: z.string().min(2, "Voornaam is verplicht"),
      lastName: z.string().min(2, "Achternaam is verplicht"),
      email: z.string().email("Ongeldig e-mailadres").optional().or(z.literal('')),
      mobile: z.string().optional(),
      isPrimary: z.boolean(),
    })
  ).min(1, "Voeg minimaal één (hoofd)contactpersoon toe.")
});

// Automatisch een TypeScript type afleiden van het Zod schema!
export type CustomerFormValues = z.infer<typeof customerFormSchema>;