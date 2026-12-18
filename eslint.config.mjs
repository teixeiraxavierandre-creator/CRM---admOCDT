import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Testes de ponta a ponta: as "fixtures" do Playwright usam uma função chamada `use`, que não é o hook do React.
  { files: ["e2e/**"], rules: { "react-hooks/rules-of-hooks": "off" } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Cliente Prisma gerado automaticamente:
    "src/generated/**",
    // Relatórios gerados pelos testes:
    "e2e-report/**",
    "e2e-results/**",
    "coverage/**",
  ]),
]);

export default eslintConfig;
