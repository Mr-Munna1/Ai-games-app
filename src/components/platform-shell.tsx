import Link from "next/link";

const navigation = [
  { href: "/", label: "Overview", icon: "⌂" },
  { href: "/explore", label: "Explore games", icon: "◈" },
  { href: "/studio", label: "AI Studio", icon: "✳", accent: true },
  { href: "/creator", label: "Creator space", icon: "▧" },
  { href: "/community", label: "Community", icon: "◎" },
  { href: "/notifications", label: "Notifications", icon: "♧" },
  { href: "/activity", label: "Activity", icon: "◷" },
];

export function PlatformShell({
  children,
  active = "Overview",
}: {
  children: React.ReactNode;
  active?: string;
}) {
  return (
    <div className="platform-layout">
      <aside className="sidebar">
        <Link className="platform-brand" href="/">
          <span className="brand-symbol">G</span>
          <span>GAME<span className="brand-light">SPACE</span></span>
        </Link>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <Link
              className={`side-link ${active === item.label ? "active" : ""} ${item.accent ? "studio-link" : ""}`}
              href={item.href}
              key={item.href}
            >
              <span className="side-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.accent ? <span className="new-tag">AI</span> : null}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="plan-card">
            <span className="plan-eyebrow">YOUR CREATOR JOURNEY</span>
            <strong>Make something great.</strong>
            <p>Your next game can start with one idea.</p>
            <Link href="/studio">Open AI Studio ↗</Link>
          </div>
          <Link className="profile-mini" href="/profile">
            <span className="avatar">P</span>
            <span><strong>Your profile</strong><small>View account</small></span>
            <span className="profile-arrow">↗</span>
          </Link>
        </div>
      </aside>
      <div className="platform-main">
        <header className="topbar">
          <div className="breadcrumb">WORKSPACE <span>/</span> {active.toUpperCase()}</div>
          <div className="topbar-actions">
            <Link className="topbar-utility-link" href="/notifications" aria-label="Notifications">♧</Link>
            <Link className="topbar-utility-link" href="/activity" aria-label="Player activity">◷</Link>
            <span className="online-status"><i /> Platform preview</span>
            <Link className="topbar-avatar" href="/profile">P</Link>
          </div>
        </header>
        <main className="workspace-content">{children}</main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.slice(0, 5).map((item) => (
          <Link className={active === item.label ? "mobile-active" : ""} href={item.href} key={item.href}>
            <span>{item.icon}</span><small>{item.label === "Explore games" ? "Explore" : item.label === "Creator space" ? "Creator" : item.label}</small>
          </Link>
        ))}
      </nav>
    </div>
  );
}
