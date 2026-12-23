import type { Metadata, Viewport } from "next";
import { Afacad_Flux } from "next/font/google";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { Shell } from "@/shell/Shell";
import { LanguageRuntime } from "./language";
import { product } from "./product";
import "./globals.css";

// The weight says how many hours something takes, the slant that it has not happened yet.
// Letters beyond the Latin ones are in files of their own, which load as soon as a text has one of them.
const flux = Afacad_Flux({ subsets: ["latin"], axes: ["slnt"], display: "swap", adjustFontFallback: false, variable: "--font-flux" });

export const metadata: Metadata = {
  metadataBase: new URL(product.url),
  title: `${product.name}: ${product.headline}`,
  description: product.about,
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
  openGraph: {
    title: product.name,
    description: product.headline,
    url: product.url,
    siteName: product.name,
    type: "website",
    images: [{ url: "/social/en.png", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["/social/en.png"] },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f2f8" },
    { media: "(prefers-color-scheme: dark)", color: "#15162f" },
  ],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={flux.variable} suppressHydrationWarning>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        <Shell>{children}</Shell>
        <LanguageRuntime />
      </body>
    </html>
  );
}
