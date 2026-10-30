"use server"

import { getWorkspaceData } from "@/lib/workspace-data"
import { answerBusinessQuestion, type AskResponse } from "@/lib/ask-engine"

/**
 * Server Action for Ask Nexora.
 *
 * Security & Isolation:
 * - Authenticates the request via session cookies on the server.
 * - Resolves the active business exclusively from verified database membership.
 * - Never trusts or accepts a client-supplied business_id.
 * - Executes deterministic, evidence-backed metric queries.
 */
export async function askQuestionAction(question: string): Promise<AskResponse> {
  if (!question || typeof question !== "string") {
    throw new Error("A valid question string is required.")
  }

  const trimmed = question.trim()
  if (trimmed.length > 500) {
    throw new Error("Question exceeds maximum supported length (500 characters).")
  }

  // Resolves authenticated session and verified workspace context
  const result = await getWorkspaceData()

  // Execute deterministic answer engine
  return answerBusinessQuestion(
    trimmed,
    result.rows,
    result.datasets,
    result.context.currencyCode
  )
}
