// ==========================================
// KERN DOMEIN MODELLEN & INTERFACES (CONTRACT)
// ==========================================
// Hier definiëren we exact hoe onze data eruitziet in de applicatie, ongeacht of 
// we Postgres (Open Source) of Appwrite (SaaS) gebruiken als database.

// --- ALGEMENE TYPES ---

export type Salutation = 'Dhr.' | 'Mevr.' | 'Familie' | 'Geen';

export interface Address {
  street: string;
  houseNumber: string;
  zipCode: string;
  city: string;
  country: string;
}

export interface ContactPerson {
  id: string; // Unieke ID voor de contactpersoon (tbv extra contactpersonen)
  salutation: Salutation;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  mobile?: string;
  isPrimary: boolean; // Is dit de hoofdcontactpersoon?
}

export interface BankDetails {
  accountHolderName?: string;
  iban?: string;
  bicSwift?: string;
  bankName?: string;
  bankCity?: string;
}

// --- KLANTGROEPEN (Beheerbaar via Instellingen) ---

export interface CustomerGroup {
  id: string; // bv. GRP-001
  name: string; // bv. "B2B", "Particulieren", "VIP"
  description?: string;
  color?: string; // Optioneel label kleurtje voor in de UI
}

// --- KLANTEN (Customers) ---

export interface Customer {
  id: string; // bv. CUST-0001 (Instelbaar met prefix/suffix in settings)
  
  // Bedrijfsgegevens
  companyName: string;
  
  // Contacten (De eerste in de array is vaak isPrimary)
  contacts: ContactPerson[];
  
  // Adresgegevens
  address: Address;
  
  // Algemene Contactgegevens (Bedrijfsniveau)
  email?: string;
  phone?: string;
  mobile?: string;
  fax?: string;
  website?: string;
  
  // Financiële & Juridische gegevens
  bankDetails?: BankDetails;
  cocNumber?: string; // Kamer van Koophandel (KVK)
  vatNumber?: string; // BTW nummer
  
  // Systeem & Organisatie
  groupId?: string; // Koppeling met CustomerGroup
  internalNotes?: string;
  
  // Timestamps
  createdAt: string; // ISO 8601 Date string
  updatedAt: string; // ISO 8601 Date string
}

// --- REPOSITORY INTERFACES (Interfaces voor de Datalaag Motoren) ---

export interface CustomerRepository {
  getById(id: string): Promise<Customer | null>;
  list(filters?: { groupId?: string; searchTerm?: string }): Promise<Customer[]>;
  create(data: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Promise<Customer>;
  update(id: string, data: Partial<Customer>): Promise<Customer>;
  delete(id: string): Promise<void>;
}

export interface CustomerGroupRepository {
  getById(id: string): Promise<CustomerGroup | null>;
  list(): Promise<CustomerGroup[]>;
  create(data: Omit<CustomerGroup, 'id'>): Promise<CustomerGroup>;
  update(id: string, data: Partial<CustomerGroup>): Promise<CustomerGroup>;
  delete(id: string): Promise<void>;
}

// --- PRODUCTEN (Products) ---

export interface ProductGroup {
  id: string;
  name: string;
}

export interface Product {
  id: string; // product number, bv. PRD-0001
  name: string;
  shortDescription: string;
  longDescription?: string;
  unit: string; // bv. stuk, uur, liter
  groupId?: string;
  priceInclVat: number;
  priceExclVat: number;
  vatRate: number; // bv. 0, 6, 21
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}
