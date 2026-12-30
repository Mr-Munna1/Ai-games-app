import Link from "next/link";

const navGroups = [
  {
    label: "DISCOVER",
    items: [
      { href: "/", label: "Overview", icon: "⌂" },
      { href: "/explore", label: "Explore games", icon: "◈" },
      { href: "/offline-games", label: "Offline library", icon: "↓" },
    ],
  },
  {
    label: "CREATE",
    items: [
      { href: "/studio", label: "AI Studio", icon: "✳", accent: true },
      { href: "/creator", label: "Creator space", icon: "▧" },
    ],
  },
  {
    label: "YOUR SPACE",
    items: [
      { href: "/community", label: "Community", icon: "◎" },
      { href: "/notifications", label: "Notifications", icon: "♧" },
      { href: "/activity", label: "Activity", icon: "◷" },
    ],
  },
];

const mobileItems = [
  { href: "/", label: "Home", icon: "⌂", active: "Overview" },
  { href: "/explore", label: "Explore", icon: "◈", active: "Explore games" },
  { href: "/studio", label: "Create", icon: "✳", active: "AI Studio" },
  { href: "/offline-games", label: "Offline", icon: "↓", active: "Offline library" },
  { href: "/profile", label: "Profile", icon: "◉", active: "Profile" },
];

export function PlatformShell({
  children,
  active = "Overview",
}: {
  children: React.ReactNode;
  active?: string;
}) {
  return (
    <div className="platform-layout redesign-shell">
      <a className="skip-link" href="#workspace-content">Skip to content</a>
      <aside className="sidebar">
        <Link className="platform-brand" href="/" aria-label="AI Games home">
          <span className="brand-symbol"><span>A</span><i /></span>
          <span className="brand-wordmark">AI GAMES<span className="brand-light">PLAY · CREATE · SHARE</span></span>
        </Link>
        <div className="sidebar-caption">YOUR GAME UNIVERSE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="sidebar-label">{group.label}</div>
              {group.items.map((item) => (
                <Link
                  className={`side-link ${active === item.label ? "active" : ""} ${item.accent ? "studio-link" : ""}`}
                  href={item.href}
                  key={item.href}
                  aria-current={active === item.label ? "page" : undefined}
                >
                  <span className="side-icon" aria-hidden="true">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.accent ? <span className="new-tag">AI</span> : null}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="plan-card">
            <span className="plan-eyebrow">CREATOR MODE</span>
            <strong>Your next idea starts here.</strong>
            <p>Turn a simple concept into a playable world with AI Studio.</p>
            <Link href="/studio">Open AI Studio <span aria-hidden="true">↗</span></Link>
          </div>
          <Link className="profile-mini" href="/profile">
            <span className="avatar" aria-hidden="true">P</span>
            <span><strong>Your profile</strong><small>Account and preferences</small></span>
            <span className="profile-arrow" aria-hidden="true">↗</span>
          </Link>
        </div>
      </aside>
      <div className="platform-main">
        <header className="topbar">
          <div className="breadcrumb"><span className="breadcrumb-root">AI GAMES</span><span aria-hidden="true">/</span>{active}</div>
          <div className="topbar-actions">
            <Link className="topbar-search" href="/explore"><span aria-hidden="true">⌕</span><span>Find your next game</span><kbd>/</kbd></Link>
            <Link className="topbar-utility-link" href="/notifications" aria-label="Open notifications">♧</Link>
            <Link className="topbar-avatar" href="/profile" aria-label="Open your profile">P</Link>
          </div>
        </header>
        <main className="workspace-content" id="workspace-content" tabIndex={-1}>{children}</main>
      </div>
      <nav className="mobile-nav redesign-mobile-nav" aria-label="Mobile navigation">
        {mobileItems.map((item) => (
          <Link
            className={active === item.active ? "mobile-active" : ""}
            href={item.href}
            key={item.href}
            aria-current={active === item.active ? "page" : undefined}
          >
            <span aria-hidden="true">{item.icon}</span>
            <small>{item.label}</small>
          </Link>
        ))}
      </nav>
    </div>
  );
}
