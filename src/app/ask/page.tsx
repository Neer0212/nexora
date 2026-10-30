import { redirect } from "next/navigation"
import AskNexora from "@/components/ask/AskNexora"
import { getWorkspaceData } from "@/lib/workspace-data"
import { answerBusinessQuestion } from "@/lib/ask-engine"
import { detectWorkspaceSourceComposition } from "@/lib/provenance"

export default async function AskPage() {
  let result
  try {
    result = await getWorkspaceData()
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "AUTH_REQUIRED") redirect("/login")
    if (e instanceof Error && e.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    throw e
  }

  const sourceComposition = detectWorkspaceSourceComposition(result.datasets, result.rows)
  const initialAnswer = answerBusinessQuestion(
    "What is the general business health overview?",
    result.rows,
    result.datasets,
    result.context.currencyCode
  )

  return (
    <AskNexora
      initialAnswer={initialAnswer}
      currencyCode={result.context.currencyCode}
      businessName={result.context.businessName}
      sourceComposition={sourceComposition}
      datasetCount={result.datasets.length}
      rowCount={result.rows.length}
    />
  )
}
