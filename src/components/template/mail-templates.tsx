"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { PaletteIcon, PencilIcon } from "lucide-react";
import { toast } from "sonner";

import { DataTable, type Column } from "@/components/template/data-table";
import { ColorField, FormSection, SwitchField, TextareaField, TextField } from "@/components/template/form";
import { FormPanel } from "@/components/template/form-panel";
import { Page } from "@/components/template/page";
import { StatusPill } from "@/components/template/status-pill";
import { Button } from "@/components/ui/button";
import { type FormResult, withoutErrors } from "@/lib/form-result";
import { type MailLayout, renderMailHtml } from "@/lib/mail/layout";
import { fillSubject, fillTemplate, getDefinition, type MailStyle, type MailTemplateView, placeholders, sampleValues } from "@/lib/mail/templates";

type Values = Record<string, FormDataEntryValue>;
export type MailSender = { name: string; logoUrl: string | null; footer: string[] };

type MailTemplatesProps = {
  description: string;
  templates: MailTemplateView[];
  style: MailStyle;
  sender: MailSender;
  canEdit: boolean;
  actions: { saveTemplate: (kind: string, values: Values) => Promise<FormResult>; saveStyle: (values: Values) => Promise<FormResult> };
};

const columns: Column<MailTemplateView>[] = [
  {
    id: "title",
    header: "Mail",
    cell: ({ kind }) => (
      <span className="flex flex-col">
        <span className="font-medium">{getDefinition(kind).title}</span>
        <span className="text-xs text-muted-foreground">{getDefinition(kind).description}</span>
      </span>
    ),
    sortValue: ({ kind }) => getDefinition(kind).title,
  },
  { id: "subject", header: "Onderwerp", cell: ({ subject }) => <span className="block max-w-80 truncate">{subject}</span>, sortValue: ({ subject }) => subject },
  {
    id: "state",
    header: "Tekst",
    cell: ({ isCustom }) => <StatusPill tone={isCustom ? "blue" : "neutral"}>{isCustom ? "Aangepast" : "Standaard"}</StatusPill>,
    sortValue: ({ isCustom }) => (isCustom ? "Aangepast" : "Standaard"),
  },
];

const isColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

/** Teksten en huisstijl van de mails, voor een bedrijf of voor weFactly zelf. */
export function MailTemplates({ description, templates, style, sender, canEdit, actions }: MailTemplatesProps) {
  // Een nieuw nummer per keer openen geeft elk paneel een schone start.
  const [editor, setEditor] = useState<{ open: boolean; key: number; template: MailTemplateView | null }>({ open: false, key: 0, template: null });
  const [stylePanel, setStylePanel] = useState({ open: false, key: 0 });

  return (
    <Page
      title="Mailteksten"
      description={description}
      actions={
        canEdit && (
          <Button size="sm" onClick={() => setStylePanel((current) => ({ open: true, key: current.key + 1 }))}>
            <PaletteIcon data-icon="inline-start" /> Huisstijl
          </Button>
        )
      }
    >
      {!canEdit && <p className="text-sm text-muted-foreground">Alleen een eigenaar of beheerder kan dit aanpassen.</p>}
      <DataTable
        rows={templates}
        columns={columns}
        getRowId={(row) => row.kind}
        getRowLabel={(row) => getDefinition(row.kind).title}
        getSearchText={(row) => [getDefinition(row.kind).title, row.subject, row.body].join(" ")}
        searchPlaceholder="Zoek mailteksten"
        rowActions={canEdit ? [{ label: "Bewerken", icon: PencilIcon, onClick: (template) => setEditor((current) => ({ open: true, key: current.key + 1, template })) }] : []}
        emptyState={null}
      />
      {editor.template && (
        <TemplatePanel
          key={`tekst-${editor.key}`}
          open={editor.open}
          onOpenChange={(open) => setEditor((current) => ({ ...current, open }))}
          template={editor.template}
          style={style}
          sender={sender}
          save={actions.saveTemplate}
        />
      )}
      <StylePanel
        key={`stijl-${stylePanel.key}`}
        open={stylePanel.open}
        onOpenChange={(open) => setStylePanel((current) => ({ ...current, open }))}
        example={templates[0]}
        style={style}
        sender={sender}
        save={actions.saveStyle}
      />
    </Page>
  );
}

type PanelProps = { open: boolean; onOpenChange: (open: boolean) => void; style: MailStyle; sender: MailSender };

function TemplatePanel({ open, onOpenChange, template, style, sender, save }: PanelProps & { template: MailTemplateView; save: MailTemplatesProps["actions"]["saveTemplate"] }) {
  const definition = getDefinition(template.kind);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  /** Het veld waarin een invulwoord terechtkomt. */
  const target = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const errors = result.ok ? {} : (result.errors ?? {});
  function change(field: "subject" | "body", value: string) {
    if (field === "subject") setSubject(value);
    else setBody(value);
    setResult((current) => withoutErrors(current, field));
  }

  const isStandard = subject === definition.subject && body === definition.body;

  function insert(word: string) {
    const field = target.current;
    const isSubject = field?.name === "subject";
    const value = isSubject ? subject : body;
    const start = field?.selectionStart ?? value.length;
    const next = value.slice(0, start) + word + value.slice(field?.selectionEnd ?? start);
    change(isSubject ? "subject" : "body", next);
    // Pas na het tekenen staat de nieuwe tekst in het veld.
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(start + word.length, start + word.length);
    });
  }

  function submit() {
    startTransition(async () => {
      const next = await save(template.kind, { subject, body });
      setResult(next);
      if (!next.ok) return;
      toast.success("Mailtekst opgeslagen");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title={definition.title}
      description={definition.description}
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={submit}
    >
      <FormSection title="Tekst">
        <TextField
          name="subject"
          label="Onderwerp"
          required
          wide
          value={subject}
          onFocus={(event) => (target.current = event.currentTarget)}
          onChange={(event) => change("subject", event.target.value)}
          error={errors.subject}
        />
        <TextareaField
          name="body"
          label="Bericht"
          required
          rows={12}
          description="Een lege regel begint een nieuwe alinea."
          value={body}
          onFocus={(event) => (target.current = event.currentTarget)}
          onChange={(event) => change("body", event.target.value)}
          error={errors.body}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start"
          disabled={isStandard}
          onClick={() => {
            change("subject", definition.subject);
            change("body", definition.body);
          }}
        >
          Standaardtekst terugzetten
        </Button>
      </FormSection>
      <FormSection title="Invulwoorden">
        <p className="text-sm text-muted-foreground sm:col-span-2">Klik op een woord om het in de tekst te zetten. In de mail komt daar de echte waarde.</p>
        <ul className="grid gap-x-10 gap-y-4 sm:col-span-2 sm:grid-cols-2">
          {definition.fields.map((field) => (
            <li key={field} className="flex flex-col items-start gap-1.5">
              <Button type="button" variant="outline" size="xs" className="tracking-normal normal-case" onClick={() => insert(`[${field}]`)}>[{field}]</Button>
              <span className="text-xs text-muted-foreground">{placeholders[field].description}</span>
            </li>
          ))}
        </ul>
      </FormSection>
      <FormSection title="Voorbeeld">
        <MailPreview template={{ ...template, subject, body }} style={style} sender={sender} />
      </FormSection>
    </FormPanel>
  );
}

function StylePanel({ open, onOpenChange, example, style, sender, save }: PanelProps & { example: MailTemplateView; save: MailTemplatesProps["actions"]["saveStyle"] }) {
  const [draft, setDraft] = useState(style);
  const [result, setResult] = useState<FormResult>({ ok: true });
  const [pending, startTransition] = useTransition();
  const errors = result.ok ? {} : (result.errors ?? {});
  // Een half ingetypte kleur telt nog niet mee in het voorbeeld.
  const visible = {
    accentColor: isColor(draft.accentColor) ? draft.accentColor : style.accentColor,
    backgroundColor: isColor(draft.backgroundColor) ? draft.backgroundColor : style.backgroundColor,
    showLogo: draft.showLogo,
  };

  function changeColor(field: "accentColor" | "backgroundColor", value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setResult((current) => withoutErrors(current, field));
  }

  function submit(data: FormData) {
    startTransition(async () => {
      const next = await save(Object.fromEntries(data));
      setResult(next);
      if (!next.ok) return;
      toast.success("Huisstijl opgeslagen");
      onOpenChange(false);
    });
  }

  return (
    <FormPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Huisstijl"
      description="Geldt voor alle mails"
      pending={pending}
      error={result.ok ? undefined : result.message}
      onSubmit={submit}
    >
      <FormSection title="Kleuren">
        <ColorField
          name="accentColor"
          label="Hoofdkleur"
          description="Voor de balk bovenaan en de knop."
          value={draft.accentColor}
          onValueChange={(value) => changeColor("accentColor", value)}
          error={errors.accentColor}
        />
        <ColorField
          name="backgroundColor"
          label="Achtergrond"
          description="Rondom de brief."
          value={draft.backgroundColor}
          onValueChange={(value) => changeColor("backgroundColor", value)}
          error={errors.backgroundColor}
        />
        {sender.logoUrl ? (
          <SwitchField
            name="showLogo"
            label="Logo bovenaan"
            description="Uit betekent dat de naam er als tekst staat."
            defaultChecked={draft.showLogo}
            onCheckedChange={(showLogo) => setDraft((current) => ({ ...current, showLogo }))}
          />
        ) : (
          // Bewaart de keuze, zodat een logo dat later komt meteen in de mails staat.
          draft.showLogo && <input type="hidden" name="showLogo" value="on" />
        )}
      </FormSection>
      <FormSection title="Voorbeeld">
        <MailPreview template={example} style={visible} sender={sender} />
      </FormSection>
    </FormPanel>
  );
}

const emptyDocument = "<!doctype html><title>Voorbeeld</title>";

/** De mail zoals die aankomt, met voorbeeldgegevens. */
function MailPreview({ template, style, sender }: { template: MailTemplateView; style: MailStyle; sender: MailSender }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(480);
  const definition = getDefinition(template.kind);
  const values = sampleValues(template.kind, sender.name);
  const layout: MailLayout = {
    accentColor: style.accentColor,
    backgroundColor: style.backgroundColor,
    name: sender.name,
    logo: style.showLogo && sender.logoUrl ? { src: sender.logoUrl } : null,
    footer: sender.footer,
  };
  const html = renderMailHtml({ text: fillTemplate(template.body, values), link: definition.button ? { label: definition.button, url: "https://voorbeeld.nl/link" } : undefined }, layout);

  function draw() {
    const page = frame.current?.contentDocument;
    if (!page?.documentElement) return;
    // De inhoud vervangen in plaats van het venster, anders knippert het voorbeeld bij elke letter.
    page.documentElement.innerHTML = html;
    const measure = () => setHeight(page.body.scrollHeight);
    page.querySelector("img")?.addEventListener("load", measure);
    measure();
  }
  useEffect(draw, [html]);

  return (
    <div className="flex min-w-0 flex-col gap-4 sm:col-span-2">
      <p className="text-sm wrap-anywhere">
        <span className="text-muted-foreground">Onderwerp: </span>
        {fillSubject(template.subject, values)}
      </p>
      {/* Zonder allow-scripts kan er in het voorbeeld nooit code draaien. */}
      <iframe ref={frame} title="Voorbeeld van de mail" sandbox="allow-same-origin" srcDoc={emptyDocument} onLoad={draw} tabIndex={-1} className="pointer-events-none w-full border" style={{ height }} />
    </div>
  );
}
