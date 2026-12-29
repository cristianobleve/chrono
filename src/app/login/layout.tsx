import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Chrono workspace via OAuth or credentials.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
