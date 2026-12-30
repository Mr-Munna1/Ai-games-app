import type { CapacitorConfig } from "@capacitor/cli";
import { normalizeMobileAppUrl } from "./workers/lib/mobile-config.mjs";

// The platform requires a deployed HTTPS website. Without APP_URL the shell
// intentionally opens the bundled offline fallback page.
const appUrl = normalizeMobileAppUrl(process.env.APP_URL);

const config: CapacitorConfig = {
  appId: "com.aigames.platform",
  appName: "AI Games",
  webDir: "mobile/www",
  bundledWebRuntime: false,
  server: appUrl ? { url: appUrl, cleartext: false } : undefined,
  android: {
    allowMixedContent: false,
    captureInput: true,
  },
};

export default config;
