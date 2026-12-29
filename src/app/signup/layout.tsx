import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create account",
  description: "Sign up for Chrono to manage projects, issues, and team roadmaps.",
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
