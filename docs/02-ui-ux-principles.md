# UI/UX Principles

## 1. Algemene Layout (De App Shell)
- **Vaste Zijbalk (Links):** Bevat het hoofdmenu voor navigatie tussen de Core Modules (Klanten, Producten, Offertes, Facturen, Instellingen).
- **Top Header (Bovenaan):** Bevat het breadcrumb-pad (bijv. Klanten > Wefactly BV) en gestandaardiseerde Primaire Actieknoppen (zoals "Nieuwe Klant" of "Opslaan") altijd RECHTSBOVEN.

## 2. Object Creatie & Bewerking (SlideOver)
Voor het toevoegen of bewerken van entiteiten (Klanten, Facturen, etc.) gebruiken we nóóit losse pagina's of kleine modale pop-ups:
- **Formaat:** Slide-over (Drawer) die vanaf rechts inschuift en neemt exact **60% van de schermbreedte** in beslag.
- **Backdrop:** De resterende 40% van het scherm (links) krijgt een witte, semitransparante overlay met een `blur` effect. 
- **Verzenden:** Knoppen om het formulier op te slaan bevinden zich consistent binnen de header van deze SlideOver of onderaan.

## 3. CSS & Styling Code
- **GEEN Custom Page CSS:** Gebruik uitsluitend de gecentraliseerde Tailwind utility classes en de Shadcn-componenten.
- **Consistentie:** Alles moet naadloos hetzelfde aanvoelen. Marges, kleuren en typografie staan centraal gedefinieerd in `/src/index.css` via CSS-variabelen.

## 4. Tabellen & Lijsten
- Gebruik een universele `DataTable` (Shadcn gebaseerd) component voor alle overzichten, met filtering, paginering en tabel-acties in een vaste, herkenbare layout.