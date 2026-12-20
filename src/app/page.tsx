import type { Metadata } from "next"
import Navbar from "@/components/landing/Navbar"
import Hero from "@/components/landing/Hero"
import ProblemSection from "@/components/landing/ProblemSection"
import WorkflowSection from "@/components/landing/WorkflowSection"
import ModulesSection from "@/components/landing/ModulesSection"
import InteractiveStorySection from "@/components/landing/InteractiveStorySection"
import FinalCTA from "@/components/landing/FinalCTA"
import Footer from "@/components/landing/Footer"

export const metadata: Metadata = {
  title: "Nexora — Business intelligence for local businesses",
  description:
    "Understand business performance, investigate what is changing, evaluate decisions, and keep proposed actions governed with Nexora.",
  alternates: { canonical: "/" },
}

export default function Home() {
  return (
    <main className="min-h-dvh bg-canvas text-text-primary antialiased">
      <Navbar />
      <Hero />
      <ProblemSection />
      <WorkflowSection />
      <ModulesSection />
      <InteractiveStorySection />
      <FinalCTA />
      <Footer />
    </main>
  )
}
