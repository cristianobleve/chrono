import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Color ASCII Art Generator",
  description: "Converti immagini PNG, JPG e WebP in arte ASCII a colori esportabile in PNG o testo.",
};

export default function AsciiGeneratorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
