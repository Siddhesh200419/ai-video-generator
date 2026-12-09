
import {
  Inter,
  Outfit,
  Bricolage_Grotesque,
  JetBrains_Mono,
} from "next/font/google";

import "./globals.css";
import Provider from "./provider";

export const metadata = {
  title: "ReelForge - AI Short Video Generator",
  description:
    "Turn one idea into a Short people actually finish. ReelForge writes, voices, styles, and renders ready-to-post YouTube Shorts in minutes.",
};

// Shared UI typography; video caption fonts remain controlled by the editor.
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-code", display: "swap" });

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning={true}>
      <body className={`${outfit.variable} ${inter.className} ${inter.variable} ${bricolage.variable} ${jetbrainsMono.variable}`}>
        <Provider>
          {children}
        </Provider>
      </body>
    </html>
  );
}
