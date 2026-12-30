import Image from "next/image";

import type { SitePicture } from "@/lib/website/shared";
import { cn } from "@/lib/utils";

/** Een zelf geüploade afbeelding, in het formaat dat bij het scherm past. */
export function Picture({ image, sizes, className }: { image: SitePicture; sizes: string; className?: string }) {
  return <Image src={`/api/website/${image.id}`} alt={image.alt} width={image.width} height={image.height} sizes={sizes} className={cn("h-auto max-w-full", className)} />;
}
