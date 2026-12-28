import Link from "next/link";

type AuthLayoutProps = {
  mode: "login" | "register" | "forgot";
};

const content = {
  login: {
    eyebrow: "WELCOME BACK",
    title: "Your next world awaits.",
    description: "Sign in to continue creating, publishing, and playing.",
    fields: ["Email address", "Password"],
    button: "Sign in",
    footer: "New here?",
    footerLink: "Create an account",
    footerHref: "/register",
  },
  register: {
    eyebrow: "JOIN THE COMMUNITY",
    title: "Start your creator journey.",
    description: "Create an account to save projects and build your gaming profile.",
    fields: ["Display name", "Email address", "Password", "Confirm password"],
    button: "Create account",
    footer: "Already have an account?",
    footerLink: "Sign in",
    footerHref: "/login",
  },
  forgot: {
    eyebrow: "ACCOUNT RECOVERY",
    title: "Get back to your account.",
    description: "Enter the email address associated with your account.",
    fields: ["Email address"],
    button: "Send reset link",
    footer: "Remembered your password?",
    footerLink: "Back to sign in",
    footerHref: "/login",
  },
};

export function AuthLayout({ mode }: AuthLayoutProps) {
  const item = content[mode];
  return (
    <main className="auth-page">
      <section className="auth-visual" aria-label="Platform introduction">
        <Link href="/" className="auth-brand"><span>G</span> GAME<span>SPACE</span></Link>
        <div className="auth-visual-copy">
          <span className="auth-kicker">CREATE · PUBLISH · PLAY</span>
          <h1>Ideas become<br /><em>playable worlds.</em></h1>
          <p>A space for curious players and ambitious creators.</p>
        </div>
        <div className="auth-orbit auth-orbit-one" />
        <div className="auth-orbit auth-orbit-two" />
        <div className="auth-core">✳</div>
        <span className="auth-visual-foot">A NEW UNIVERSE IS TAKING SHAPE</span>
      </section>
      <section className="auth-form-side">
        <Link href="/" className="auth-back">← Back to platform</Link>
        <div className="auth-card">
          <span className="auth-kicker">{item.eyebrow}</span>
          <h2>{item.title}</h2>
          <p className="auth-description">{item.description}</p>
          <div className="auth-preview-note"><span>PREVIEW</span> Account services are not connected yet. These forms are a visual foundation only.</div>
          <form>
            {item.fields.map((field) => {
              const password = field.toLowerCase().includes("password");
              return (
                <label className="auth-field" key={field}>
                  <span>{field}</span>
                  <input
                    type={password ? "password" : field === "Email address" ? "email" : "text"}
                    placeholder={field === "Email address" ? "you@example.com" : password ? "Enter your password" : field}
                    autoComplete="off"
                    disabled
                  />
                </label>
              );
            })}
            <button className="auth-submit" type="button" disabled>{item.button} <span>↗</span></button>
          </form>
          {mode === "login" ? <Link className="auth-forgot" href="/forgot-password">Forgot password?</Link> : null}
          <p className="auth-switch">{item.footer} <Link href={item.footerHref}>{item.footerLink}</Link></p>
          <p className="auth-legal">By continuing, you agree to the platform’s future Terms and Privacy Policy.</p>
        </div>
      </section>
    </main>
  );
}
