import Link from "next/link";

export default function Navbar() {
  return (
    <header className="site-header">
      <nav className="site-nav" aria-label="Main navigation">
        <Link href="/" className="brand" aria-label="Ghost Contracts home">
          ghost<span>.</span>
        </Link>
        <div className="nav-links">
          <Link href="/#how-it-works">The approach</Link>
        </div>
        <Link href="/workspace" className="nav-cta">
          Enter workspace <span aria-hidden="true">↗</span>
        </Link>
      </nav>
    </header>
  );
}
