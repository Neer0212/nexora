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
  title: "Nexora — Know your business. Understand what needs to change.",
  description:
    "Nexora brings your sales, inventory, suppliers, and financial data together to explain business performance, uncover operational problems, and help you make better-informed decisions.",
  alternates: { canonical: "/" },
}

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F7F6F2] text-[#2D232E] antialiased">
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
