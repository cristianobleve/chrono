import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create account",
  description: "Registrati a Chrono per gestire progetti, issue e roadmap del team.",
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
