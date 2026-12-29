import { z } from "zod";

export const productFormSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, "Productnaam is verplicht"),
  shortDescription: z.string().optional(),
  longDescription: z.string().optional(),
  unit: z.string(),
  groupId: z.string(),
  priceExclVat: z.number().min(0, "Mag niet negatief zijn"),
  priceInclVat: z.number().min(0, "Mag niet negatief zijn"),
  vatRate: z.number(),
  isActive: z.boolean().default(true),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
