# WeFactly Architectuur & Database Strategie

## 1. Projectdoelstelling: eerst één sterke basis
WeFactly wordt gebouwd als een modern facturatie- en administratiesysteem met twee mogelijke distributievormen:

1. **Self-hosted / standalone editie** — gebruikers kunnen WeFactly zelf draaien, bij voorkeur via Docker.
2. **SaaS editie** — een door ons gehoste versie met organisaties, abonnementen, marketplace-modules en centrale updates.

Belangrijke wijziging: **Appwrite is voorlopig geschrapt/geparkeerd.**  
We bouwen WeFactly nu niet op Appwrite. Eerst moet er een goed, snel en verplaatsbaar product komen. Als WeFactly later succesvol genoeg is, kunnen we opnieuw onderzoeken of Appwrite, Supabase of een andere backend-laag waarde toevoegt.

## 2. Database-strategie: losse en verplaatsbare database
De database moet los van de applicatie kunnen draaien, zodat WeFactly eenvoudig kan worden verhuisd naar een andere server.

### Voorkeursrichting
- **PostgreSQL** als primaire database voor de eerste echte implementatie.
- Database bereikbaar via `DATABASE_URL` / environment variables.
- Geen vendor lock-in in de core.
- Backups, restore en migraties moeten vanaf het begin serieus genomen worden.
- Docker Compose moet later zowel applicatie als database kunnen starten, maar de database mag ook extern draaien.

### Waarom geen Appwrite nu?
Appwrite kan nuttig zijn, maar nu veroorzaakt het vooral extra complexiteit:

- WeFactly is nog in product-/corefase.
- De huidige app werkt nog met mock data.
- Eerst moeten Facturen, Offertes, Dashboard en Administratie-menu goed staan.
- Multi-tenancy en marketplace kunnen prima op PostgreSQL ontworpen worden.
- Als het product succes krijgt, kan een migratie of extra backend-laag later altijd onderzocht worden.

## 3. Multi-tenancy zonder Appwrite
Voor de SaaS-editie ontwerpen we zelf een simpele, controleerbare multi-tenant structuur.

Basisconcept:

```text
users
organizations
organization_memberships
customers
products
quotes
invoices
settings
modules
organization_modules
subscriptions
```

Vrijwel alle bedrijfsdata krijgt een `organization_id`.

Voorbeelden:

```text
customers.organization_id
products.organization_id
quotes.organization_id
invoices.organization_id
settings.organization_id
organization_modules.organization_id
```

Belangrijke regel:

> Geen enkele query in de SaaS mag bedrijfsdata ophalen zonder tenant/organization-scope.

## 4. Architectuurpatroon: Repository Pattern / Ports & Adapters
De UI mag niet direct afhankelijk zijn van mock data, PostgreSQL of een toekomstige backend.

We gebruiken een repository-laag:

```text
UI / Pages / Components
        ↓
Repository interfaces
        ↓
Mock repositories / PostgreSQL repositories / toekomstige adapters
```

Voorbeeld:

```typescript
export interface InvoiceRepository {
  getById(id: string, organizationId: string): Promise<Invoice | null>;
  create(organizationId: string, data: CreateInvoiceInput): Promise<Invoice>;
  list(organizationId: string): Promise<Invoice[]>;
}
```

## 5. Ontwikkelvolgorde voor data
WeFactly is nu nog snel en mock-data based. Dat is goed voor UI/UX en flow-validatie.

Volgorde:

1. **Mock repositories behouden** zolang de core flows nog niet af zijn.
2. Facturen, Offertes, Dashboard en Administratie-menu eerst functioneel maken in mock mode.
3. Domeinmodellen stabiliseren.
4. PostgreSQL schema + migraties toevoegen.
5. Repositories stapsgewijs omzetten van mock naar echte database.
6. Pas daarna SaaS billing, marketplace en self-hosted licenties technisch aansluiten.

## 6. Verplaatsbaarheidseisen
WeFactly moet makkelijk te verhuizen zijn.

Daarom:

- Config via environment variables.
- Database los benaderbaar.
- Geen harde paden of server-specifieke aannames.
- Uploads/PDF-bestanden later via abstracte storage-laag.
- Backups moeten minimaal database + uploads + configuratie omvatten.

## 7. Toekomstige heroverweging
Appwrite blijft niet verboden, maar wel geparkeerd.

We heroverwegen Appwrite/Supabase/andere BaaS pas als:

- Core product staat.
- SaaS-klanten of echte gebruikers er zijn.
- Multi-tenancy, billing en marketplace concrete schaalproblemen krijgen.
- De voordelen groter zijn dan de migratiekosten.
