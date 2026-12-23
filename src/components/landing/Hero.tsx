import Link from "next/link"
import { ArrowDown, ArrowUpRight, Boxes, ScanLine } from "lucide-react"

const points = "0,140 70,130 138,138 210,99 280,112 350,73 420,83 490,43 560,32 630,10"

export default function Hero() {
  return (
    <section className="motion-hero">
      <div className="motion-width motion-hero-grid">
        <div className="motion-hero-copy">
          <h1><span><span>See the business</span></span>{" "}<span><span>behind the</span></span>{" "}<span><span>numbers.</span></span></h1>
          <p>Nexora brings business information into context. See what changed, compare what you could do next, and keep decisions in your hands.</p>
          <div className="motion-actions">
            <Link href="/signup" className="motion-primary">Create your account <ArrowUpRight size={17} aria-hidden /></Link>
            <a href="#product-story" className="motion-secondary">See how Nexora works <ArrowDown size={16} aria-hidden /></a>
          </div>
        </div>
        <div className="motion-hero-visual">
          <div className="motion-orbit" aria-hidden />
          <div className="motion-console">
            <div className="motion-console-bar"><span><ScanLine size={17} aria-hidden /> Business Brain</span><span>Illustrative product demo</span></div>
            <div className="motion-console-inner">
              <div className="motion-console-title"><div><small>APRIL / OPERATING VIEW</small><h2>Business performance</h2></div><span>30 days</span></div>
              <div className="motion-hero-metrics">
                <div><small>Revenue</small><strong>$48,600</strong></div>
                <div><small>Orders</small><strong>1,240</strong></div>
                <div><small>Stock cover</small><strong>6 days</strong></div>
              </div>
              <svg className="motion-hero-chart" viewBox="0 0 630 160" role="img" aria-label="Illustrative revenue trend rising across April" preserveAspectRatio="none">
                <title>Illustrative revenue trend</title>
                <path d="M0 40H630M0 80H630M0 120H630M0 159H630" className="motion-gridline" />
                <polygon points={points + " 630,160 0,160"} className="motion-chart-area" />
                <polyline points={points} pathLength="1" className="motion-chart-stroke" />
              </svg>
              <div className="motion-axis"><span>APR 01</span><span>APR 15</span><span>APR 30</span></div>
            </div>
          </div>
          <aside className="motion-signal"><Boxes size={20} aria-hidden /><div><small>INVENTORY SIGNAL</small><strong>Demand is outpacing stock</strong><span>Review the evidence before reordering.</span></div></aside>
        </div>
      </div>
      <div className="motion-width motion-hero-rail"><span>NEXORA / INTELLIGENCE IN MOTION</span><a href="#product-story">Follow the decision <ArrowDown size={15} aria-hidden /></a></div>
    </section>
  )
}
