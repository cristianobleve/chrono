import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Request a reset link or set a new password for your Chrono account.",
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
