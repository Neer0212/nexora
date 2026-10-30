"use client"

import React, { useState, useRef, useEffect } from "react"
import Link from "next/link"
import {
  Brain,
  Sparkles,
  ArrowUp,
  ArrowRight,
  TrendingUp,
  Package,
  Truck,
  FolderKanban,
  Activity,
  Layers,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  AlertTriangle,
  Loader2,
  Database,
  BarChart3,
} from "lucide-react"
import type { AskResponse, AskDomain } from "@/lib/ask-engine"
import type { WorkspaceSourceComposition } from "@/lib/provenance"
import { askQuestionAction } from "@/app/ask/actions"

type Message = {
  id: string
  role: "user" | "assistant"
  text: string
  response?: AskResponse
  timestamp: Date
}

type AskNexoraProps = {
  initialAnswer: AskResponse
  currencyCode: string
  businessName: string
  sourceComposition?: WorkspaceSourceComposition
  datasetCount: number
  rowCount: number
}

let messageCounter = 0
function getNextId(prefix: string) {
  messageCounter += 1
  return `${prefix}-${messageCounter}`
}

function getDomainBadge(domain: AskDomain) {
  switch (domain) {
    case "sales":
      return { label: "Sales & Revenue", icon: TrendingUp, color: "text-emerald-700 bg-emerald-50 border-emerald-200" }
    case "products":
      return { label: "Product Intelligence", icon: Package, color: "text-blue-700 bg-blue-50 border-blue-200" }
    case "inventory":
      return { label: "Inventory & Stock", icon: BarChart3, color: "text-amber-700 bg-amber-50 border-amber-200" }
    case "suppliers":
      return { label: "Supplier Reliability", icon: Truck, color: "text-purple-700 bg-purple-50 border-purple-200" }
    case "projects":
      return { label: "Project Initiatives", icon: FolderKanban, color: "text-indigo-700 bg-indigo-50 border-indigo-200" }
    case "changes":
      return { label: "Variance & Changes", icon: Activity, color: "text-rose-700 bg-rose-50 border-rose-200" }
    case "overview":
    default:
      return { label: "Executive Overview", icon: Brain, color: "text-zinc-700 bg-zinc-100 border-zinc-200" }
  }
}

export default function AskNexora({
  initialAnswer,
  businessName,
  sourceComposition,
  datasetCount,
  rowCount,
}: AskNexoraProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "initial",
      role: "assistant",
      text: initialAnswer.answer,
      response: initialAnswer,
      timestamp: new Date(),
    },
  ])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedEvidence, setExpandedEvidence] = useState<Record<string, boolean>>({
    initial: true,
  })

  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, isLoading])

  const toggleEvidence = (msgId: string) => {
    setExpandedEvidence((prev) => ({
      ...prev,
      [msgId]: !prev[msgId],
    }))
  }

  const handleSend = async (questionText: string) => {
    const q = questionText.trim()
    if (!q || isLoading) return

    setError(null)
    const userMsgId = getNextId("user")
    const assistantMsgId = getNextId("assistant")

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: "user",
        text: q,
        timestamp: new Date(),
      },
    ])
    setInput("")
    setIsLoading(true)

    try {
      const res = await askQuestionAction(q)
      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          role: "assistant",
          text: res.answer,
          response: res,
          timestamp: new Date(),
        },
      ])
      setExpandedEvidence((prev) => ({
        ...prev,
        [assistantMsgId]: true,
      }))
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Failed to retrieve answer."
      setError(errMsg)
      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          role: "assistant",
          text: `An error occurred while evaluating your question: ${errMsg}. Please verify your data connection and try again.`,
          timestamp: new Date(),
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const handleReset = () => {
    setMessages([
      {
        id: "initial",
        role: "assistant",
        text: initialAnswer.answer,
        response: initialAnswer,
        timestamp: new Date(),
      },
    ])
    setExpandedEvidence({ initial: true })
    setError(null)
  }

  const starterSuggestions = [
    "What changed in my revenue over the last 30 days?",
    "Which products drive the most revenue?",
    "Do I have any inventory or stockout risks?",
    "Which suppliers have high lead times?",
    "Are any projects overdue or over budget?",
  ]

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6">
      {/* Top Header & Context */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
              <Sparkles className="w-3.5 h-3.5" />
              L28 Grounded Intelligence
            </span>
            {businessName && (
              <span className="text-xs text-zinc-400 font-medium hidden sm:inline">
                • {businessName}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 mt-1">
            Ask Nexora
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Deterministic business intelligence. Every answer is grounded in connected workspace data, not fabricated.
          </p>
        </div>

        {/* Provenance Pill & Reset */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-zinc-200 bg-white text-xs text-zinc-600 shadow-xs">
            <Database className="w-3.5 h-3.5 text-zinc-400" />
            <span className="font-medium text-zinc-900">
              {sourceComposition?.label ?? "Workspace Data"}
            </span>
            <span className="text-zinc-300">|</span>
            <span>{rowCount.toLocaleString()} rows</span>
            <span className="text-zinc-300">|</span>
            <span>{datasetCount} dataset{datasetCount === 1 ? "" : "s"}</span>
          </div>

          <button
            onClick={handleReset}
            title="Reset conversation"
            className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-xl transition-colors border border-transparent hover:border-zinc-200"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Error Notice */}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className="text-rose-600 hover:text-rose-900 font-semibold ml-2 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Conversation Thread */}
      <div className="space-y-6 min-h-[400px]">
        {messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-2xl bg-zinc-950 text-white rounded-2xl rounded-tr-sm px-5 py-3.5 shadow-sm text-sm leading-relaxed">
                  {msg.text}
                </div>
              </div>
            )
          }

          const res = msg.response
          const domainBadge = res ? getDomainBadge(res.domain) : null
          const isEvidenceOpen = expandedEvidence[msg.id] ?? false

          return (
            <div key={msg.id} className="flex gap-3 sm:gap-4 max-w-4xl">
              <div className="shrink-0 w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center mt-1 shadow-xs">
                <Brain className="w-4 h-4" />
              </div>

              <div className="flex-1 space-y-4">
                {/* Main Response Box */}
                <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-sm space-y-4">
                  {/* Domain Tag */}
                  {domainBadge && (
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${domainBadge.color}`}
                        >
                          <domainBadge.icon className="w-3.5 h-3.5" />
                          {domainBadge.label}
                        </span>
                        {res?.summary && (
                          <span className="text-xs text-zinc-500 font-medium hidden sm:inline">
                            {res.summary}
                          </span>
                        )}
                      </div>
                      {res?.sources && res.sources.length > 0 && (
                        <span className="text-[11px] text-zinc-400">
                          Source: {res.sources.join(", ")}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Answer Text */}
                  <div className="text-sm sm:text-[15px] font-normal text-zinc-900 leading-relaxed whitespace-pre-line">
                    {msg.text}
                  </div>

                  {/* Limitations Callout (if any) */}
                  {res?.limitations && res.limitations.length > 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:p-4 text-xs text-amber-900 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-amber-950">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        Data Boundaries & Integrity Safeguards
                      </div>
                      <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                        {res.limitations.map((lim, i) => (
                          <li key={i}>{lim}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Evidence Drawer */}
                  {res && res.evidence && res.evidence.length > 0 && (
                    <div className="pt-2">
                      <button
                        onClick={() => toggleEvidence(msg.id)}
                        className="flex items-center justify-between w-full py-2 px-3 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-xs font-medium text-zinc-700 transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Layers className="w-3.5 h-3.5 text-blue-600" />
                          Verified Evidence ({res.evidence.length} items)
                        </span>
                        {isEvidenceOpen ? (
                          <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                        )}
                      </button>

                      {isEvidenceOpen && (
                        <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-200 bg-[#FAF9FC]">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-zinc-100 text-zinc-500 font-semibold border-b border-zinc-200">
                              <tr>
                                <th className="px-3.5 py-2">Metric</th>
                                <th className="px-3.5 py-2">Value</th>
                                <th className="px-3.5 py-2 hidden sm:table-cell">Period</th>
                                <th className="px-3.5 py-2">Source</th>
                                <th className="px-3.5 py-2 hidden md:table-cell">Explanation</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/60 font-medium">
                              {res.evidence.map((ev, i) => (
                                <tr key={i} className="hover:bg-white/80 transition-colors">
                                  <td className="px-3.5 py-2.5 text-zinc-900 font-semibold">
                                    {ev.metric}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-blue-700 font-mono">
                                    {String(ev.value)}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-zinc-500 hidden sm:table-cell">
                                    {ev.period ?? "—"}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-zinc-600">
                                    <span className="inline-block px-2 py-0.5 rounded text-[10px] bg-zinc-200/70 text-zinc-700">
                                      {ev.sourceType}
                                    </span>
                                  </td>
                                  <td className="px-3.5 py-2.5 text-zinc-500 hidden md:table-cell">
                                    {ev.explanation}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Deep Investigation Link */}
                  {res?.investigateUrl && (
                    <div className="pt-2 border-t border-zinc-100 flex items-center justify-between">
                      <Link
                        href={res.investigateUrl}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        Investigate full dataset details
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </div>

                {/* Suggested Follow-Ups */}
                {res?.suggestedFollowUps && res.suggestedFollowUps.length > 0 && (
                  <div className="space-y-1.5 pl-1">
                    <p className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                      Suggested Follow-Ups
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {res.suggestedFollowUps.map((chip, i) => (
                        <button
                          key={i}
                          disabled={isLoading}
                          onClick={() => handleSend(chip)}
                          className="text-xs bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 text-zinc-600 border border-zinc-200 rounded-full px-3 py-1.5 transition-colors disabled:opacity-50 text-left"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        })}

        {isLoading && (
          <div className="flex gap-3 sm:gap-4 max-w-4xl">
            <div className="shrink-0 w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center mt-1">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-sm text-xs text-zinc-500 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              <span>Analyzing connected workspace records...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="sticky bottom-4 z-10 pt-2">
        <div className="bg-white rounded-2xl border border-zinc-300 shadow-lg p-2 transition-shadow focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSend(input)
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              placeholder="Ask anything about revenue, products, inventory, suppliers, or projects..."
              className="flex-1 bg-transparent px-4 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="shrink-0 h-10 w-10 rounded-xl bg-zinc-950 text-white flex items-center justify-center hover:bg-blue-600 transition-colors disabled:opacity-40 disabled:hover:bg-zinc-950 cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowUp className="w-4 h-4" />
              )}
            </button>
          </form>
        </div>

        {/* Quick Prompts below input if few messages */}
        {messages.length <= 2 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
            <span className="font-medium mr-1 text-zinc-500">Try asking:</span>
            {starterSuggestions.map((suggestion, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSend(suggestion)}
                className="text-zinc-500 hover:text-blue-600 hover:underline text-[12px] bg-zinc-100 hover:bg-blue-50 px-2.5 py-1 rounded-md transition-colors"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
