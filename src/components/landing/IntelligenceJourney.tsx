"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowRight, Boxes, Check, Database, GitCompare, LockKeyhole, Search, ShoppingBag } from "lucide-react"

const chapters = [
  { id: "understand", label: "Understand", product: "Business Brain", title: "See the whole business.", detail: "Combine sales, orders, inventory, and customer records. In this example, a popular product is selling faster than it can be replenished." },
  { id: "investigate", label: "Investigate", product: "Business Autopsy", title: "Find what changed.", detail: "Trace the low stock signal to the order trend and recent deliveries. The evidence points to stronger demand and a longer supplier lead time." },
  { id: "evaluate", label: "Evaluate", product: "Decision Simulator", title: "Compare the trade-offs.", detail: "Test whether a larger reorder would buy more days of stock. Move the slider to see how stock cover changes alongside the cash required." },
  { id: "act", label: "Act", product: "Governed Autopilot", title: "Keep the decision yours.", detail: "Turn the chosen option into a proposal. A named reviewer can inspect the assumptions and decide whether the business should act." },
] as const

function Scene({ stage, quantity, setQuantity, reviewed, toggleReview }: {
  stage: number
  quantity: number
  setQuantity: (value: number) => void
  reviewed: boolean
  toggleReview: () => void
}) {
  const cover = Math.round((60 + quantity) / 10)
  const cash = quantity * 18

  return (
    <div className="journey-scene">
      <div className="journey-scene-bar"><span>{chapters[stage].product}</span><span>Sample data</span></div>
      <div className="journey-scene-body">
        {stage === 0 && <>
          <h3>Business context</h3>
          <div className="journey-sources">{["Sales", "Orders", "Inventory", "Customers"].map((source, index) => <div key={source} style={{ "--source-index": index } as React.CSSProperties}><Database size={15} aria-hidden />{source}</div>)}</div>
          <div className="journey-feed" aria-hidden><i /><i /><i /><i /></div>
          <div className="journey-result"><strong>Inventory snapshot</strong><div className="journey-values"><div><small>Units available</small><b>60</b></div><div><small>Daily demand</small><b>10</b></div><div><small>Stock cover</small><b>6 days</b></div></div></div>
        </>}
        {stage === 1 && <>
          <h3>Stock cover is falling</h3>
          <div className="journey-evidence">
            <div><ShoppingBag size={19} aria-hidden /><span><b>Daily sales rose</b><small>7 → 10 units per day</small></span></div>
            <div><Boxes size={19} aria-hidden /><span><b>Delivery took longer</b><small>5 → 8 days</small></span></div>
            <div><Search size={19} aria-hidden /><span><b>Supplier lead time now exceeds stock cover</b><small>Two days of potential exposure before the next delivery</small></span></div>
          </div>
        </>}
        {stage === 2 && <>
          <h3>Model a reorder</h3>
          <label className="journey-assumption"><span>Reorder quantity <b>{quantity} units</b></span><input type="range" min="20" max="140" step="10" value={quantity} onChange={(event) => setQuantity(event.currentTarget.valueAsNumber)} /></label>
          <div className="journey-bars">
            <div><span>Current stock <b>6 days</b></span><i style={{ "--bar": 0.3 } as React.CSSProperties} /></div>
            <div><span>Stock plus reorder <b>{cover} days</b></span><i style={{ "--bar": cover / 20 } as React.CSSProperties} /></div>
          </div>
          <div className="journey-note"><GitCompare size={17} aria-hidden /><span>Cash needed for this order</span><b>{"$" + cash.toLocaleString("en-US")}</b></div>
        </>}
        {stage === 3 && <>
          <h3>Review a reorder of {quantity} units</h3>
          <ol className="journey-timeline">
            <li><Check size={16} aria-hidden /><span><b>Proposal prepared</b><small>Evidence and assumptions attached</small></span></li>
            <li><LockKeyhole size={16} aria-hidden /><span><b>{reviewed ? "Review acknowledged in demo" : "Human review required"}</b><small>Workspace owner is the reviewer</small></span></li>
            <li><ArrowRight size={16} aria-hidden /><span><b>Execution held</b><small>No purchase or business action has been placed</small></span></li>
          </ol>
          <button className="journey-review" type="button" aria-pressed={reviewed} onClick={toggleReview}>{reviewed ? "Reset demo review" : "Preview review acknowledgement"}</button>
        </>}
      </div>
    </div>
  )
}

export default function IntelligenceJourney() {
  const [stage, setStage] = useState(0)
  const [quantity, setQuantity] = useState(80)
  const [reviewed, setReviewed] = useState(false)
  const layout = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const sceneProps = {
    quantity,
    reviewed,
    setQuantity: (value: number) => {
      setQuantity(value)
      setReviewed(false)
    },
    toggleReview: () => setReviewed((current) => !current),
  }

  useEffect(() => {
    const element = layout.current
    const progress = track.current
    if (!element || !progress || !window.matchMedia || !window.IntersectionObserver) return
    const useSticky = window.matchMedia("(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)")
    const articles = [...element.querySelectorAll<HTMLElement>("[data-chapter]")]
    let frame = 0
    function measure() {
      frame = 0
      if (!useSticky.matches || !progress) return
      const readingLine = window.innerHeight * 0.48
      const offsets = articles.map((article) => article.getBoundingClientRect().top)
      const active = offsets.findLastIndex((top) => top <= readingLine)
      setStage(Math.max(0, active))
      const range = offsets.at(-1)! - offsets[0]
      const fraction = range ? Math.min(1, Math.max(0, (readingLine - offsets[0]) / range)) : 0
      progress.style.setProperty("--journey-progress", String(fraction))
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(measure)
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        window.addEventListener("scroll", schedule, { passive: true })
        schedule()
      } else {
        window.removeEventListener("scroll", schedule)
      }
    }, { rootMargin: "160px" })
    observer.observe(element)
    window.addEventListener("resize", schedule)
    useSticky.addEventListener("change", schedule)
    return () => {
      observer.disconnect()
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      useSticky.removeEventListener("change", schedule)
      window.cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <section id="product-story" className="intelligence-journey">
      <div className="motion-width">
        <div className="journey-intro" id="how-it-works"><h2>Follow one decision<br />through Nexora.</h2><p>A sample inventory decision, from the first signal to a proposal a person can review.</p></div>
        <div className="journey-layout" ref={layout}>
          <div className="journey-copy">
            {chapters.map((chapter, index) => <article id={chapter.id} data-chapter={index} key={chapter.id}>
              <div className="journey-index"><span>0{index + 1}</span><span>{chapter.label} / {chapter.product}</span></div>
              <h3>{chapter.title}</h3><p>{chapter.detail}</p>
              <div className="journey-inline"><Scene stage={index} {...sceneProps} /></div>
            </article>)}
          </div>
          <div className="journey-pin">
            <nav className="journey-nav" aria-label="Intelligence chapters">{chapters.map((chapter, index) => <a href={"#" + chapter.id} key={chapter.id} aria-current={index === stage ? "step" : undefined}>{chapter.label}</a>)}</nav>
            <div className="journey-track" ref={track} aria-hidden><i /></div>
            <div className="journey-scenes">{chapters.map((chapter, index) => <div className="journey-panel" key={chapter.id} data-active={index === stage} inert={index !== stage}><Scene stage={index} {...sceneProps} /></div>)}</div>
          </div>
        </div>
      </div>
    </section>
  )
}
