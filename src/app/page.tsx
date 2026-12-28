const highlights = [
  {
    number: "01",
    title: "Create with AI",
    description: "Turn an idea into a playable browser game with an AI-assisted creation workflow.",
  },
  {
    number: "02",
    title: "Publish your games",
    description: "Bring your own browser-ready game build and publish it for players to discover.",
  },
  {
    number: "03",
    title: "Play and connect",
    description: "Explore games, follow creators, and take part in a growing gaming community.",
  },
];

export default function Home() {
  return (
    <main>
      <nav className="nav">
        <a className="wordmark" href="#" aria-label="Platform home">
          <span className="wordmark-mark">G</span>
          <span>GAME PLATFORM</span>
        </a>
        <span className="nav-note">A new world for game creators</span>
      </nav>
      <section className="hero">
        <div className="eyebrow"><span className="status-dot" /> THE CREATOR-FIRST GAMING PLATFORM</div>
        <h1>Imagine it.<br /><span>Build it. Play it.</span></h1>
        <p className="hero-copy">
          Create games with AI, publish the games you make, and discover experiences built by creators around the world.
        </p>
        <div className="hero-actions">
          <a className="primary-button" href="#vision">Explore the vision <span aria-hidden="true">↗</span></a>
          <span className="availability">Early development · Web first</span>
        </div>
        <div className="hero-orbit orbit-one" />
        <div className="hero-orbit orbit-two" />
        <div className="hero-core"><span className="core-symbol">✳</span><span className="core-label">IDEA → GAME</span></div>
      </section>
      <section className="vision" id="vision">
        <div className="section-heading">
          <span className="section-kicker">ONE PLATFORM, MORE POSSIBILITIES</span>
          <h2>From your first idea to your next favourite game.</h2>
        </div>
        <div className="feature-grid">
          {highlights.map((item) => (
            <article className="feature-card" key={item.number}>
              <span className="feature-number">{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="footer"><span>BUILDING THE FUTURE OF PLAY.</span><span>PROJECT FOUNDATION · 2026</span></footer>
    </main>
  );
}
