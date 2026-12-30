import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";

import { readImage } from "@/lib/images";

import { shareTitle } from "./findability";
import type { SitePicture, Words } from "./shared";

/** De afbeelding bij een gedeelde link, in WhatsApp, LinkedIn en andere apps. */

export const SHARE_SIZE = { width: 1200, height: 630 };

let assets: Promise<{ font: Buffer; logo: string }> | undefined;
const getAssets = () => (assets ??= Promise.all([readFile(path.join(process.cwd(), "assets/fonts/PlayfairDisplay-Regular.ttf")), readFile(path.join(process.cwd(), "public/logo/logo-donker.svg"))]).then(([font, logo]) => ({ font, logo: `data:image/svg+xml;base64,${logo.toString("base64")}` })));

const bands = [
  { d: "M0 0L120 0L200 340L80 340Z", from: "#FFB52E", to: "#FF2F74" },
  { d: "M180 0L300 0L200 340L80 340Z", from: "#C2188F", to: "#6A12B8" },
  { d: "M360 0L480 0L400 340L280 340Z", from: "#2BD0FF", to: "#2F8BFF" },
  { d: "M180 0L300 0L400 340L280 340Z", from: "#FF4FA3", to: "#7A2BFF" },
];

/** Een korte titel mag groot, een lange moet in vier regels passen. */
const sizeOf = (title: string) => (title.length < 30 ? 92 : title.length < 50 ? 76 : title.length < 75 ? 62 : 50);

async function draw(title: string) {
  const { font, logo } = await getAssets();
  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b0c10", color: "#fff", fontFamily: "Playfair" }}>
        <svg width="890" height="630" viewBox="0 0 480 340" style={{ position: "absolute", left: 730, top: 0 }}>
          <defs>
            {bands.map((band, index) => (
              <linearGradient key={band.d} id={`band${index}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={band.from} />
                <stop offset="1" stopColor={band.to} />
              </linearGradient>
            ))}
          </defs>
          {bands.map((band, index) => <path key={band.d} d={band.d} fill={`url(#band${index})`} />)}
        </svg>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 760, padding: "64px 0 64px 72px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={logo} width={263} height={48} />
          <div style={{ display: "flex", fontSize: sizeOf(title), lineHeight: 1.12, letterSpacing: "-0.02em" }}>{title}</div>
        </div>
      </div>
    ),
    { ...SHARE_SIZE, fonts: [{ name: "Playfair", data: new Uint8Array(font).buffer, weight: 400, style: "normal" }] },
  );
  return Buffer.from(await image.arrayBuffer());
}

type SharedPage = { title: string; seoTitle: string; shareImage: SitePicture | null; cover: SitePicture | null };

/** Eerst de eigen afbeelding, dan de omslag, en anders een met de titel. Altijd JPG, want niet elke app kent WebP. */
export async function createShareImage(page: SharedPage, words: Words) {
  const picture = page.shareImage ?? page.cover;
  const source = picture ? await readImage("website", picture.id, "groot").catch(() => null) : null;
  return sharp(source ?? (await draw(shareTitle(page, words)))).resize({ ...SHARE_SIZE, fit: "cover" }).flatten({ background: "#ffffff" }).jpeg({ quality: 86 }).toBuffer();
}
