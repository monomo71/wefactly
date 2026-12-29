import type { Customer } from "./customer";

/** Tijdelijke voorbeeldgegevens, tot de database er is (stap 2 en 3). */
export const exampleCustomers: Customer[] = [
  ["Voorbeeld Bouw B.V.", "zakelijk", "Sam de Wit", "bouw@example.com", "010 000 00 01", "Kade 12", "3011 AA", "Rotterdam"],
  ["Testbakkerij De Korst", "zakelijk", "Robin Bakker", "korst@example.com", "030 000 00 02", "Marktplein 3", "3511 AB", "Utrecht"],
  ["J. Voorbeeld", "particulier", "", "j.voorbeeld@example.com", "06 00 00 00 03", "Lindelaan 48", "5611 AC", "Eindhoven"],
  ["Studio Proefdruk", "zakelijk", "Kim Vos", "studio@example.com", "020 000 00 04", "Gracht 101", "1012 AD", "Amsterdam"],
  ["Fictief Transport", "zakelijk", "Noor Smit", "transport@example.com", "040 000 00 05", "Havenweg 7", "4811 AE", "Breda"],
  ["A. Tester", "particulier", "", "a.tester@example.com", "06 00 00 00 06", "Dorpsstraat 1", "9711 AF", "Groningen"],
].map(([name, group, contact, email, phone, street, zipCode, city], index) => ({
  id: `voorbeeld-${index + 1}`,
  number: `KLT-${String(index + 1).padStart(4, "0")}`,
  name,
  group: group as Customer["group"],
  contact,
  email,
  phone,
  street,
  zipCode,
  city,
  notes: "",
}));
