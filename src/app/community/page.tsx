import { PlatformShell } from "@/components/platform-shell";

export default function CommunityPage() {
  return <PlatformShell active="Community">
    <div className="page-heading"><div className="section-kicker">PLAY TOGETHER, CREATE TOGETHER</div><h1 className="workspace-title">The <span>community.</span></h1><p className="workspace-subtitle">A place for players and creators to share ideas, showcase games, and connect.</p></div>
    <div className="community-hero"><span className="community-mark">◎</span><div><span className="banner-label"><i /> COMMUNITY SPACE</span><h2>Good games bring people together.</h2><p>Creator posts, game showcases, discussions, and community events will live here.</p></div></div>
    <div className="community-columns"><article><span>01 / SHOWCASE</span><h3>Share what you make</h3><p>Post your latest game, development progress, and creative experiments.</p></article><article><span>02 / DISCOVER</span><h3>Find your people</h3><p>Follow creators and join conversations around the games you love.</p></article><article><span>03 / PARTICIPATE</span><h3>Take part in events</h3><p>Community challenges and creator events will be introduced in a future stage.</p></article></div>
    <div className="empty-note">Community features are planned and are not live yet.</div>
  </PlatformShell>;
}
