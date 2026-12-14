import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
  ]),
  // Batas lapisan arsitektur (PRD bagian 4 & TR-08).
  {
    files: ["src/domain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@prisma/*",
                "@supabase/*",
                "react",
                "react-dom",
                "next",
                "next/*",
                "server-only",
                "**/generated/prisma*",
                "**/server/*",
                "**/lib/*",
                "**/components/*",
                "**/app/*",
              ],
              message: "Lapisan domain harus berupa logika TypeScript murni tanpa I/O atau ketergantungan framework.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/server/services/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/app/*", "**/components/*", "**/server/actions/*", "**/server/queries/*"],
              message: "server/services tidak boleh mengimpor app, components, atau actions.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/server/policies/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/app/*", "**/components/*", "**/server/actions/*", "**/server/services/*", "**/server/queries/*"],
              message: "server/policies tidak boleh mengimpor app, components, actions, atau services.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/server/actions/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@prisma/*", "**/generated/prisma*", "**/lib/prisma", "**/lib/prisma.*"],
              message: "server/actions tidak boleh mengakses Prisma langsung; gunakan services dan policies.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@prisma/*",
                "**/generated/prisma*",
                "**/lib/prisma",
                "**/lib/prisma.*",
                "**/server/services/*",
                "**/server/policies/*",
              ],
              message: "app dan components tidak boleh mengimpor Prisma, services, atau policies langsung; gunakan server/actions atau server/queries.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
