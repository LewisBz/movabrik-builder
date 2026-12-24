import { Bricolage_Grotesque, Geist } from "next/font/google";

export const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage-grotesque",
  subsets: ["latin"],
});

export const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const fontClassNames = `${bricolage.variable} ${geist.variable}`;
