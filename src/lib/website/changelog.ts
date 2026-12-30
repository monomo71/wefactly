import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import type { Release } from "./shared";

const plain = (text: string) => text.replace(/\*\*|`/g, "").trim();

/** Leest de uitgebrachte versies uit CHANGELOG.md. Wat nog niet is uitgebracht, blijft weg. */
export async function readReleases(): Promise<Release[]> {
  const text = await readFile(path.join(process.cwd(), "CHANGELOG.md"), "utf8").catch(() => "");
  return text
    .split(/^## /m)
    .slice(1)
    .flatMap((part) => {
      const [heading, ...lines] = part.split("\n");
      const version = heading.trim();
      if (!/^\d+\.\d+\.\d+$/.test(version)) return [];
      return [{ version, intro: plain(lines.filter((line) => line.trim() && !line.startsWith("- ")).join(" ")), items: lines.filter((line) => line.startsWith("- ")).map((line) => plain(line.slice(2))) }];
    });
}
