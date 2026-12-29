// Shared archive path policy for both validation and runtime publication.
export function validateArchiveEntryName(name) {
  if (typeof name !== "string" || !name || name.includes("\\") || name.includes("\0")) {
    throw new Error("Archive contains an invalid path.");
  }
  if (name.startsWith("/") || /^[a-zA-Z]:/.test(name)) {
    throw new Error("Archive contains an absolute path.");
  }
  const parts = name.split("/");
  const pathParts = name.endsWith("/") ? parts.slice(0, -1) : parts;
  if (pathParts.length === 0 || pathParts.some((part) =>
    part.length === 0 || part === "." || part === ".." || part.includes(":")
  )) {
    throw new Error("Archive contains traversal or an invalid path.");
  }
  return name;
}
