import { FlatCompat } from "@eslint/eslintrc";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import globals from "globals";

const compat = new FlatCompat({
  baseDirectory: dirname(fileURLToPath(import.meta.url)),
});

export default [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["workers/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    ignores: [".next/**", "out/**", "build/**", "android/**", "next-env.d.ts"],
  },
];
