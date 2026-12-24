import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BRAND_NAME } from "@/config/brand";
import { siteUrl } from "@/config/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: BRAND_NAME,
  description: "Describe what you want to sell and get a complete online store.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-canvas font-sans text-fg">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:text-fg focus:shadow-float"
        >
          {/* The shared layout does not know the language of the address: both are offered, each with its language. */}
          <span lang="en">Skip to content</span> · <span lang="es">Ir al contenido</span>
        </a>
        {children}
      </body>
    </html>
  );
}
