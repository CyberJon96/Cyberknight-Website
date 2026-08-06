import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://sentinel-keep-command-center.cyberjon.chatgpt.site"),
  title: "Sentinel Keep Cyber Advisory | Cybersecurity Readiness & GRC",
  description:
    "Practical cybersecurity readiness, GRC advisory, and security roadmaps for growing organizations.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  openGraph: {
    title: "Sentinel Keep Cyber Advisory",
    description:
      "Practical cybersecurity readiness, GRC advisory, and security roadmaps for growing organizations.",
    images: [{ url: "/assets/og.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sentinel Keep Cyber Advisory",
    description:
      "Practical cybersecurity readiness, GRC advisory, and security roadmaps for growing organizations.",
    images: ["/assets/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
