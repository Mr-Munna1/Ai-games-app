import Link from "next/link";

const navGroups = [
  {
    label: "PLAY",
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
    label: "COMMUNITY",
    items: [
      { href: "/community", label: "Community", icon: "◎" },
      { href: "/notifications", label: "Notifications", icon: "♧" },
      { href: "/activity", label: "Activity", icon: "◷" },
    ],
  },
];

const navigation = navGroups.flatMap((group) => group.items);

export function PlatformShell({
  children,
  active = "Overview",
}: {
  children: React.ReactNode;
  active?: string;
}) {
  return (
    <div className="platform-layout">
      <a className="skip-link" href="#workspace-content">Skip to content</a>
      <aside className="sidebar">
        <Link className="platform-brand" href="/" aria-label="Game Space home">
          <span className="brand-symbol">G</span>
          <span>GAME<span className="brand-light">SPACE</span></span>
        </Link>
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
            <span className="plan-eyebrow">A PLACE TO MAKE THINGS</span>
            <strong>Start with one idea.</strong>
            <p>Build a game, test it, and share it with the community.</p>
            <Link href="/studio">Open AI Studio ↗</Link>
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
          <div className="breadcrumb"><span className="breadcrumb-root">GAME SPACE</span><span aria-hidden="true">/</span>{active}</div>
          <div className="topbar-actions">
            <Link className="topbar-utility-link" href="/notifications" aria-label="Open notifications">♧</Link>
            <Link className="topbar-utility-link" href="/activity" aria-label="Open activity">◷</Link>
            <span className="online-status"><i /> Preview environment</span>
            <Link className="topbar-avatar" href="/profile" aria-label="Open your profile">P</Link>
          </div>
        </header>
        <main className="workspace-content" id="workspace-content" tabIndex={-1}>{children}</main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.slice(0, 5).map((item) => (
          <Link
            className={active === item.label ? "mobile-active" : ""}
            href={item.href}
            key={item.href}
            aria-current={active === item.label ? "page" : undefined}
          >
            <span aria-hidden="true">{item.icon}</span>
            <small>{item.label === "Explore games" ? "Explore" : item.label === "Creator space" ? "Creator" : item.label}</small>
          </Link>
        ))}
      </nav>
    </div>
  );
}
