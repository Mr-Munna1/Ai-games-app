import type { CapacitorConfig } from "@capacitor/cli";

// The web app needs a server, so the Android shell loads the deployed site.
// Set APP_URL (or the APP_URL repository variable in GitHub) to that HTTPS address.
const appUrl = process.env.APP_URL?.trim();
if (appUrl && !appUrl.startsWith("https://")) throw new Error("APP_URL must start with https://");

const config: CapacitorConfig = {
  appId: "com.aigames.platform",
  appName: "AI Games",
  webDir: "mobile/www",
  server: appUrl ? { url: appUrl, errorPath: "index.html" } : undefined,
};

export default config;
