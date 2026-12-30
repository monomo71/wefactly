import Image from "next/image";

type LinkPreviewProps = { host: string; title: string; description: string };

/** Zo staat een pagina ongeveer in Google. */
export function SearchPreview({ host, path, title, description }: LinkPreviewProps & { path: string }) {
  return (
    <figure className="flex min-w-0 flex-col gap-3 sm:col-span-2">
      <figcaption className="type-label text-muted-foreground">Voorbeeld</figcaption>
      <div className="flex flex-col gap-1 border p-5">
        <p className="truncate text-xs text-muted-foreground">{[host, ...path.split("/").filter(Boolean)].join(" › ")}</p>
        <p className="truncate text-lg text-[#1a0dab] dark:text-[#99c3ff]">{title}</p>
        <p className="line-clamp-2 text-sm text-muted-foreground">{description || "Geen omschrijving. Google kiest dan zelf een stukje tekst."}</p>
      </div>
    </figure>
  );
}

/** Zo ziet een gedeelde link er ongeveer uit in WhatsApp of LinkedIn. */
export function SharePreview({ host, image, title, description }: LinkPreviewProps & { image: string }) {
  return (
    <figure className="flex min-w-0 flex-col gap-3 sm:col-span-2">
      <figcaption className="type-label text-muted-foreground">Voorbeeld</figcaption>
      <div className="max-w-md border">
        <Image src={image} alt="Afbeelding bij delen" width={1200} height={630} unoptimized className="h-auto w-full border-b" />
        <div className="flex flex-col gap-1 p-4">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="truncate text-sm text-muted-foreground">{description}</p>
          <p className="text-xs text-muted-foreground">{host}</p>
        </div>
      </div>
    </figure>
  );
}
