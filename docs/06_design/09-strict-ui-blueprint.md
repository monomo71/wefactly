# WEFACTLY STRICT UI & DESIGN BLUEPRINT

**DOEL VAN DIT DOCUMENT:**  
Dit document is de "Single Source of Truth" (SSOT) voor alle vormgeving, componenten en styling binnen Wefactly. Als er CSS-variabelen sneuvelen, componenten onbedoeld wijzigen, of de styling afwijkt van het ontwerp: **HERSTEL EXACT VOLGENS DEZE SPELREGELS.**

Elke AI (Copilot / LLM) MOET deze ruleset als absolute en onbreekbare wet beschouwen bij het schrijven van frontend code.

> **v7:** kleuren, hoeken en typografie staan in `src/app/globals.css`, de opmaak in `src/components/template`. Waar de losse klassen hieronder daarvan afwijken, geldt de template. Titels gebruiken Playfair Display.

---

## 1. KERNPRINCIPES (De "Sera / Neo-Brutalist" Stijl)
- **NOOIT afrondingen:** Werkelijk álles is hoekig. Gebruik **altijd** `rounded-none`. Geen `rounded-sm`, `rounded-md` of afrondingen in componenten.
- **Geen zachte dropshadows:** Behalve noodzakelijke overlay properties. Geen zweverige bloat, styling leunt op padding, lijnen en contrast.
- **Geen onnodige badges:** Status of tags worden afgebeeld in simpele gepaste typografie (bijv. tekst + simpel dot-icoontje, of gewoon strak geformatteerde tekst), in plaats van gekleurde pill-badges.
- **Tooltips voor tabel-acties:** Dropdown-menu's met acties in tabellen zijn uitgesloten. Gebruik in plaats daarvan altijd een rij ghost-knoppen (`Eye`, `Pen`, `Trash2`) met een strakke tooltip eromheen.

---

## 2. KLEURENPALET & ACHTERGRONDEN
De light-mode basis is ultra-strak met specifieke taupe/grijs tinten.

| Variabele / Gebruik | Kleurcode (Light) | Omschrijving / Toepassing |
| :--- | :--- | :--- |
| `--background` | `#ffffff` | Pure witte achtergrond voor de app & sheets. |
| `--foreground` | `#111111` | Zacht zwart/donkergrijs voor primaire tekst. |
| `--muted` | `#f3f1f1` | Lichte taupe/grijs. Gebruikt als standaard "zachte" achtergrondkleur of tabel-hover (`hover:bg-muted/50`). |
| **`TabsList` Menu BG** | `#e8e6e5` | De hardcoded specifieke donkerdere taupe achtergrond voor de inner navigatie (Tabs) in slide-outs. Moet contrasteren met `#f3f1f1`. (In dark mode: `dark:bg-muted`). |
| `--border` | Zacht grijs | Wordt ingezet voor alle scheidingslijnen (tabellen, formulieren, inputs). |

---

## 3. TYPOGRAFIE & LETTERTYPES
Font: **Geist Variable**

- **Labels, Tabelkoppen, Tabs, Knoppen (Micro-copy):**
  - **Klassen:** `text-[10px] tracking-widest uppercase font-bold text-muted-foreground`
  - *Let op:* `tracking-[0.15em]` of `tracking-[0.2em]` of `tracking-widest` is VERPLICHT voor deze elementen.
- **Reguliere Tabel Data:**
  - **Klassen:** `text-xs font-medium text-foreground`
- **Valuta & Prijs eenheden:**
  - Links of rechts uitlijnen in overleg, standaard strak `text-xs font-medium`.

---

## 4. SPECIFIEKE COMPONENT REGELS

### 4.1 Tabs & Menu's (In Slide-outs)
- Container (`TabsList`): Moet op exact **32 pixels hoog** staan zonder padding, zodat de knoppen muurvast zitten.
- **Klassen TabsList:** `flex w-full items-center justify-start h-8 p-0 transition-none bg-[#e8e6e5] dark:bg-muted rounded-none`
- **Klassen TabsTrigger:** `relative inline-flex h-full flex-1 items-center justify-center gap-1.5 rounded-none border-0 text-[10px] tracking-[0.15em] font-bold uppercase whitespace-nowrap outline-none transition-none text-muted-foreground hover:bg-muted-foreground/20 data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:shadow-none`

### 4.2 Tabellen (Algemeen)
- Rijen scheiden met harde onderste lijn: `border-b border-border`. Altijd `last:border-0`.
- Hover-effect per rij: Alleen zacht highlighten via `hover:bg-muted/50 transition-colors`.
- Actieknoppen (Bewerken/Verwijderen enz.) staan standaard op `opacity-0` en springen naar `group-hover:opacity-100`. Dit filtert ballast uit een tabel totdat de muis erop rust.
- Paginering is aanwezig in de tabel-voet (geen default auto-scroll), in dezelfde brutalist stijl als de rest met harde lijnen en `<Select>` met hoekige afrondingen (`rounded-none`).

### 4.3 Knoppen (Algemeen & Opslaan/Annuleren)
- Standaard knop hoogte is `h-8`. Afrondingen: NOOIT (`rounded-none`).
- Typografie is steevast de macro-stijl: `text-[10px] uppercase tracking-widest font-bold`.
- *Annuleren/Ghost styling:* `variant="outline"` plus `text-muted-foreground bg-background hover:bg-accent/50 border-border`.
- *Opslaan/Primaire styling:* Donkere button (`bg-primary text-primary-foreground`) met lichte bottom-border voor dat "inset" of extra scherpte gevoel (`border-b border-primary-foreground/30 hover:border-primary-foreground`).

### 4.4 Formulieren en Switches
- Switch / Toggle control: Geen native slider. Custom blok-switch gemaakt in `switch.tsx`. Aan/Uit = harde gevulde vierkanten of lege borders.

---

> **INSTRUCTIE AAN COPILOT OVER DIT BESTAND:**
> Bij de opdracht "Herstel volgens de richtlijnen", moet de AI dit document (`docs/06_design/09-strict-ui-blueprint.md`) ophalen en elke CSS variabele, font-size of spatie op de specifieke pagina die is opgegeven verifiëren tegen deze wetten en fouten hierin genadeloos overschrijven.
