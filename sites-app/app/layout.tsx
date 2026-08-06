import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://sentinel-keep-command-center.cyberjon.chatgpt.site"),
  title: "Sentinel Keep Cybersecurity | Cybersecurity Readiness & GRC",
  description:
    "Practical cybersecurity readiness, GRC advisory, and security roadmaps for growing organizations.",
  icons: {
    icon: "/assets/favicon.png",
    shortcut: "/assets/favicon.png",
    apple: "/assets/favicon.png",
  },
  openGraph: {
    title: "Sentinel Keep Cybersecurity",
    description:
      "Practical cybersecurity readiness, GRC advisory, and security roadmaps for growing organizations.",
    images: [{ url: "/assets/og.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sentinel Keep Cybersecurity",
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
    <html lang="en" className="js">
      <head>
        {/* eslint-disable-next-line @next/next/no-css-tags -- synced canonical site stylesheet */}
        <link rel="stylesheet" href="/css/styles.css" />
      </head>
      <body>
        {children}
        <Script src="/js/main.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
