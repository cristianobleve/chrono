import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Richiedi o imposta una nuova password per il tuo account Chrono.",
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
