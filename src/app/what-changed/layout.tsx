import type { Metadata } from "next"
import AppShell from "@/components/layout/AppShell"

export const metadata: Metadata = {
  title: "What Changed | Nexora",
  description: "Evidence-first variance analysis tracking business performance changes.",
  robots: { index: false, follow: false },
}

export default function WhatChangedLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>
}
