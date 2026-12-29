import type { Customer, CustomerGroup, CustomerGroupRepository, CustomerRepository } from "@/types/domain";

// Helper: Kleine vertraging om een echte backend (zoals Appwrite) te simuleren a 400ms.
const delay = (ms = 400) => new Promise(resolve => setTimeout(resolve, ms));

// ==========================================
// 1. MOCK DATA: CUSTOMER GROUPS
// ==========================================

// Interne geheugenopslag (Mocking)
let mockCustomerGroups: CustomerGroup[] = [
  { id: "GRP-001", name: "B2B MKB", description: "Zakelijke klanten Midden- en Kleinbedrijf", color: "blue" },
  { id: "GRP-002", name: "Particulieren", description: "Consumenten", color: "green" },
  { id: "GRP-003", name: "VIP", description: "Strategic Accounts", color: "purple" }
];

export class MockCustomerGroupRepo implements CustomerGroupRepository {
  async getById(id: string): Promise<CustomerGroup | null> {
    await delay();
    return mockCustomerGroups.find(g => g.id === id) || null;
  }

  async list(): Promise<CustomerGroup[]> {
    await delay();
    return [...mockCustomerGroups];
  }

  async create(data: Omit<CustomerGroup, "id">): Promise<CustomerGroup> {
    await delay();
    const newGroup: CustomerGroup = {
      ...data,
      id: `GRP-${String(mockCustomerGroups.length + 1).padStart(3, '0')}`
    };
    mockCustomerGroups.push(newGroup);
    return newGroup;
  }

  async update(id: string, data: Partial<CustomerGroup>): Promise<CustomerGroup> {
    await delay();
    const index = mockCustomerGroups.findIndex(g => g.id === id);
    if (index === -1) throw new Error("CustomerGroup not found");
    
    mockCustomerGroups[index] = { ...mockCustomerGroups[index], ...data };
    return mockCustomerGroups[index];
  }

  async delete(id: string): Promise<void> {
    await delay();
    mockCustomerGroups = mockCustomerGroups.filter(g => g.id !== id);
  }
}

// ==========================================
// 2. MOCK DATA: CUSTOMERS
// ==========================================

// Seed genereren voor visueel testen (Enkele voorbeelden, inclusief extra contactpersonen)
let mockCustomers: Customer[] = [
  {
    id: "KLT-44201", // Placeholder format. Dit wordt later door Settings bepaald.
    companyName: "TechNova Solutions B.V.",
    groupId: "GRP-001",
    email: "info@technova.nl",
    phone: "020-1234567",
    website: "https://technovasolutions.nl",
    address: {
      street: "Sciencepark",
      houseNumber: "142A",
      zipCode: "1098 XG",
      city: "Amsterdam",
      country: "Nederland"
    },
    contacts: [
      {
        id: "cnt-1",
        salutation: "Mevr.",
        firstName: "Lisa",
        lastName: "van der Berg",
        email: "lisa@technova.nl",
        mobile: "06-12345678",
        isPrimary: true
      },
      {
        id: "cnt-2",
        salutation: "Dhr.",
        firstName: "Mark",
        lastName: "Jansen",
        email: "mark@technova.nl",
        isPrimary: false
      }
    ],
    bankDetails: {
      accountHolderName: "TechNova Solutions B.V.",
      iban: "NL23INGB0123456789",
      bankName: "ING Bank",
      bankCity: "Amsterdam"
    },
    cocNumber: "12345678",
    vatNumber: "NL123456789B01",
    internalNotes: "Vaste klant sinds 2023. Let op: Facturen direct naar admin@ sturen.",
    createdAt: new Date("2023-05-12T10:00:00Z").toISOString(),
    updatedAt: new Date("2023-11-20T14:30:00Z").toISOString()
  }
];

export class MockCustomerRepo implements CustomerRepository {
  async getById(id: string): Promise<Customer | null> {
    await delay();
    return mockCustomers.find(c => c.id === id) || null;
  }

  async list(filters?: { groupId?: string; searchTerm?: string }): Promise<Customer[]> {
    await delay();
    let results = [...mockCustomers];
    
    if (filters?.groupId) {
      results = results.filter(c => c.groupId === filters.groupId);
    }
    if (filters?.searchTerm) {
      const term = filters.searchTerm.toLowerCase();
      results = results.filter(c => 
        c.companyName.toLowerCase().includes(term) || 
        c.email?.toLowerCase().includes(term) ||
        c.id.toLowerCase().includes(term)
      );
    }
    
    return results;
  }

  async create(data: Omit<Customer, "id" | "createdAt" | "updatedAt">): Promise<Customer> {
    await delay();
    // Super simpele id generator (voor mock doeleinden).
    // Let op: De echte logica in Wefactly haalt later Prefix/Suffix uit Settings!
    const newId = `KLT-${String(mockCustomers.length + 1000).padStart(5, '0')}`;
    const now = new Date().toISOString();

    const newCustomer: Customer = {
      ...data,
      id: newId,
      createdAt: now,
      updatedAt: now
    };
    
    mockCustomers.push(newCustomer);
    return newCustomer;
  }

  async update(id: string, data: Partial<Customer>): Promise<Customer> {
    await delay();
    const index = mockCustomers.findIndex(c => c.id === id);
    if (index === -1) throw new Error("Customer not found");
    
    mockCustomers[index] = { 
      ...mockCustomers[index], 
      ...data,
      updatedAt: new Date().toISOString()
    };
    return mockCustomers[index];
  }

  async delete(id: string): Promise<void> {
    await delay();
    mockCustomers = mockCustomers.filter(c => c.id !== id);
  }
}