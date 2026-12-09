import type { Metadata } from "next";

// Private area: keep it out of search engines and the sitemap.
export const metadata: Metadata = {
  title: "Agent Desk",
  robots: { index: false, follow: false },
};

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return children;
}
