import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LandVision — Planning & Development Intelligence",
  description: "The Bloomberg Terminal for Planning & Development.",
};

export const viewport: Viewport = {
  themeColor: "#00D4FF",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
