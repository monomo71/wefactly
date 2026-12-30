import type { Metadata } from "next";
import { headers } from "next/headers";
import { Geist, Playfair_Display } from "next/font/google";
import { ThemeProvider } from "next-themes";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import "./globals.css";

const headingFont = Playfair_Display({ subsets: ["latin"], variable: "--font-heading" });
const sansFont = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: { default: "weFactly", template: "%s | weFactly" },
  description: "Facturatie en administratie",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Zonder deze code voert de browser het script voor licht en donker niet uit, zie src/proxy.ts.
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="nl"
      suppressHydrationWarning
      className={cn("font-sans antialiased", sansFont.variable, headingFont.variable)}
    >
      <body>
        <ThemeProvider nonce={nonce} attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <TooltipProvider delay={200}>{children}</TooltipProvider>
          <Toaster position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
