import "./layers.css";
import type { Metadata } from "next";
import { Geist, DM_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { ConsentProvider } from "@/components/privacy/ConsentProvider";
import { SupabaseRealtimeProvider } from "@/components/providers/SupabaseRealtimeProvider";
import { NotificationSchedulerProvider } from "@/components/providers/NotificationSchedulerProvider";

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
  description: "Chrono unifies projects, issues, milestones, and focus workflows in a real-time system for product and engineering teams.",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark h-full ${geist.variable} ${dmMono.variable} ${interDisplay.variable}`}>
      <body className="chrono-app bg-[#090a0d] text-ink h-full w-full overflow-x-clip antialiased font-sans">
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
