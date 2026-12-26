import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Accedi al tuo workspace Chrono tramite OAuth o credenziali.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
