import "./layers.css";
import type { Metadata } from "next";
import { Geist, DM_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { ConsentProvider } from "@/components/privacy/ConsentProvider";
import { SupabaseRealtimeProvider } from "@/components/providers/SupabaseRealtimeProvider";
import { NotificationSchedulerProvider } from "@/components/providers/NotificationSchedulerProvider";
import { ThemeSyncProvider } from "@/components/providers/ThemeSyncProvider";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

const interDisplay = localFont({
  src: [
    {
      path: "../../public/fonts/InterDisplay-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/InterDisplay-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/fonts/InterDisplay-SemiBold.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../public/fonts/InterDisplay-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-inter-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Chrono | The disciplined system for engineering teams",
    template: "%s | Chrono",
  },
  description:
    "Chrono unifies projects, issues, milestones, and focus workflows in a real-time system for product and engineering teams.",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

const THEME_BOOTSTRAP_SCRIPT = `
(function(){
  try {
    var path = location.pathname || "/";
    var isMarketing = path === "/product" || path === "/method" || path === "/security" || path === "/resources" || path === "/download" || path === "/installer" || path === "/privacy" || path === "/terms";
    if (isMarketing) return;
    var defaultTheme = ${JSON.stringify((process.env.NEXT_PUBLIC_DEFAULT_THEME || "dark").trim() || "dark")};
    var defaultPalette = ${JSON.stringify((process.env.NEXT_PUBLIC_DEFAULT_PALETTE || "monochrome").trim() || "monochrome")};
    var storedTheme = localStorage.getItem("chrono_theme") || defaultTheme;
    var storedPalette = localStorage.getItem("chrono_palette") || defaultPalette;
    if (storedTheme !== "dark" && storedTheme !== "light" && storedTheme !== "system") storedTheme = "dark";
    var resolved = storedTheme === "system"
      ? (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : storedTheme;
    var root = document.documentElement;
    root.dataset.chronoTheme = storedTheme;
    root.dataset.chronoResolvedTheme = resolved;
    root.dataset.chronoPalette = storedPalette;
    root.classList.toggle("dark", resolved === "dark");
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", storedTheme === "system" ? "light dark" : resolved);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark h-full ${geist.variable} ${dmMono.variable} ${interDisplay.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body className="chrono-app h-full w-full overflow-x-clip antialiased font-sans">
        <ThemeSyncProvider />
        <ConsentProvider>
          <SupabaseRealtimeProvider>
            <NotificationSchedulerProvider>
              <AppShell>{children}</AppShell>
            </NotificationSchedulerProvider>
          </SupabaseRealtimeProvider>
        </ConsentProvider>
      </body>
    </html>
  );
}
