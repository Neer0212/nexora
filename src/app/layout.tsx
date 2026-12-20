import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import Script from "next/script"
import "./globals.css"
import "./ui.css"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Nexora — Business intelligence for local businesses",
    template: "%s | Nexora",
  },
  description:
    "Understand business performance, investigate what is changing, evaluate decisions, and keep action governed with Nexora.",
  applicationName: "Nexora",
  generator: "Next.js",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F7EB" },
    { media: "(prefers-color-scheme: dark)", color: "#191E20" },
  ],
  colorScheme: "light dark",
}

const themeInit = `(()=>{try{const p=localStorage.getItem("nexora-theme");const d=window.matchMedia("(prefers-color-scheme: dark)").matches;const t=p==="dark"||(p!=="light"&&d)?"dark":"light";document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t}catch{document.documentElement.dataset.theme="light"}})()`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Nexora",
    url: siteUrl,
    logo: `${siteUrl}/nexora.logo.png`,
    description:
      "Understand business performance, investigate what is changing, evaluate decisions, and keep proposed actions governed with Nexora.",
  }

  const softwareSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Nexora",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description:
      "Business intelligence software for local businesses to understand business context, investigate changes, evaluate decisions, and govern proposed actions.",
    url: siteUrl,
  }

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <Script id="nexora-theme-init" strategy="beforeInteractive">
          {themeInit}
        </Script>
        {children}
        <Analytics />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
        />
      </body>
    </html>
  )
}
