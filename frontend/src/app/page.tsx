import Link from "next/link";
import Navbar from "@/components/Navbar";

const steps = [
  {
    number: "01",
    title: "Bring the agreement",
    description:
      "Upload a PDF or Word document. Ghost Contracts extracts the text while keeping the original document close at hand.",
  },
  {
    number: "02",
    title: "See what deserves attention",
    description:
      "AI-assisted review surfaces potentially significant clauses, explains the language, and identifies who may carry the risk.",
  },
  {
    number: "03",
    title: "Move forward with clarity",
    description:
      "Use grounded evidence and plain-language explanations to prepare better questions and more informed conversations.",
  },
];

function JusticeIllustration() {
  return (
    <div className="hero-art" aria-label="Decorative line illustration of the scales of justice" role="img">
      <div className="hero-art-frame">
        <span className="hero-art-caption">A clearer view of every clause</span>
        <svg viewBox="0 0 520 560" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M260 70V410M164 144H356M260 92L164 144L112 250M260 92L356 144L408 250" stroke="currentColor" strokeWidth="3" />
          <path d="M164 144L112 250M164 144L216 250M356 144L304 250M356 144L408 250" stroke="currentColor" strokeWidth="2" />
          <path d="M84 250C94 302 234 302 244 250H84ZM276 250C286 302 426 302 436 250H276Z" stroke="currentColor" strokeWidth="3" />
          <path d="M220 410H300M236 432H284M206 456H314M184 482H336" stroke="currentColor" strokeWidth="3" />
          <path d="M260 70C246 70 236 59 236 46C236 33 247 22 260 22C273 22 284 33 284 46C284 59 274 70 260 70Z" stroke="currentColor" strokeWidth="3" />
          <path d="M260 410C224 410 194 430 184 482H336C326 430 296 410 260 410Z" stroke="currentColor" strokeWidth="3" />
          <path d="M130 330C154 350 190 360 224 360M390 330C366 350 330 360 296 360" stroke="currentColor" strokeWidth="1.5" strokeDasharray="5 8" />
          <circle cx="260" cy="144" r="7" fill="currentColor" />
          <path d="M70 520H450M92 536H428" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <span className="hero-art-seal">GC</span>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden">
      <Navbar />

      <section className="editorial-hero">
        <div className="editorial-hero-inner">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-rule" /> Contract intelligence, considered</p>
            <h1>
              Clarity in every clause.
              <br />
              <em>Confidence in every decision.</em>
            </h1>
            <p className="hero-description">
              A more thoughtful way to understand your agreements. Discover
              potentially risky terms, see who they affect, and approach your
              next decision with greater clarity.
            </p>
            <div className="hero-actions">
              <Link href="/workspace" className="button-primary">
                Analyse a contract <span aria-hidden="true">↗</span>
              </Link>
              <Link href="#how-it-works" className="button-text">
                Discover how it works <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="hero-footnote">
              <span>AI-assisted review</span>
              <span className="footnote-dot" />
              <span>Evidence-led findings</span>
              <span className="footnote-dot" />
              <span>PDF &amp; DOCX</span>
            </div>
          </div>
          <JusticeIllustration />
        </div>
        <div className="hero-bottomline">
          <span>Understand the agreement beyond the fine print.</span>
          <span>01 / 03</span>
        </div>
      </section>

      <section id="how-it-works" className="editorial-section process-section">
        <div className="section-intro">
          <p className="eyebrow"><span className="eyebrow-rule" /> The process</p>
          <h2>A considered approach<br /><em>to every agreement.</em></h2>
          <p>
            Contract review should feel less like deciphering and more like
            understanding. Ghost Contracts brings the important details into
            focus, one step at a time.
          </p>
        </div>
        <div className="process-grid">
          {steps.map((step) => (
            <article key={step.number} className="process-item">
              <span className="process-number">{step.number}</span>
              <div className="process-line" />
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>


      <footer className="site-footer">
        <div className="footer-main">
          <div>
            <Link href="/" className="brand brand-footer">ghost<span>.</span></Link>
            <p className="footer-tagline">A clearer perspective on contracts.</p>
          </div>
          <div className="footer-links">
            <Link href="#how-it-works">How it works</Link>
            <Link href="/workspace">Workspace</Link>
            <Link href="/workspace">Analyse a contract</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Ghost Contracts</span>
          <span>AI-assisted contract review. Not a substitute for legal advice.</span>
        </div>
      </footer>
    </main>
  );
}
