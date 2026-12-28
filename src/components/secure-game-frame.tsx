import type { CSSProperties } from "react";

type SecureGameFrameProps = {
  previewUrl: string;
  title: string;
  className?: string;
  style?: CSSProperties;
};

/**
 * Embed only a short-lived preview URL served by the separately deployed
 * game-runtime origin. Never pass a creator-supplied URL directly.
 */
export function SecureGameFrame({
  previewUrl,
  title,
  className,
  style,
}: SecureGameFrameProps) {
  const configuredOrigin = process.env.NEXT_PUBLIC_GAME_RUNTIME_ORIGIN;

  if (!configuredOrigin) {
    return (
      <div className={className} style={style} role="status">
        Game preview is not configured yet.
      </div>
    );
  }

  let runtimeOrigin: URL;
  let target: URL;
  try {
    runtimeOrigin = new URL(configuredOrigin);
    target = new URL(previewUrl);
  } catch {
    return (
      <div className={className} style={style} role="alert">
        Game preview is unavailable because its runtime URL is invalid.
      </div>
    );
  }

  if (
    runtimeOrigin.protocol !== "https:" ||
    target.protocol !== "https:" ||
    target.origin !== runtimeOrigin.origin ||
    target.username ||
    target.password
  ) {
    return (
      <div className={className} style={style} role="alert">
        Game preview was blocked because it did not come from the trusted runtime origin.
      </div>
    );
  }

  return (
    <iframe
      className={className}
      style={style}
      src={target.toString()}
      title={title}
      sandbox="allow-scripts allow-pointer-lock"
      allow="fullscreen"
      allowFullScreen
      referrerPolicy="no-referrer"
      loading="lazy"
    />
  );
}
