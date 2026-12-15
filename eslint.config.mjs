import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { localRules } from "./scripts/lib/eslint-rules.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    plugins: { local: localRules },
    rules: {
      "local/disable-needs-reason": "error",
      "local/no-zero-timeout": "error",
      "local/tailwind-literal": "error",
      "local/form-through-use-submit": "error",
      "local/form-post-fallback": "error",
    },
  },
  {
    files: ["src/app/**/page.tsx", "src/app/**/layout.tsx"],
    rules: { "local/page-reads-through-helper": "error" },
  },
  {
    files: ["src/lib/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/app/**", "@/components/**"],
              message: "src/lib holds plain logic that pages, components and server actions all use. Move the shared part into src/lib instead of importing upwards.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
