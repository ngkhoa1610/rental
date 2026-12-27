import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    // eslint-config-next already ignores .next, out, build and next-env.d.ts.
    ".next-http/**",
    "src/generated/prisma/**",
  ]),
]);

export default eslintConfig;
