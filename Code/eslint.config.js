// ESLint flat config enforcing camelCase naming and the project TypeScript rules
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules/**", "dist/**", ".cache/**", "exports/**", "test-results/**", "playwright-report/**"] },
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts", "**/*.js"],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaVersion: 2023, sourceType: "module" },
    },
    rules: {
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "default", format: ["camelCase"], leadingUnderscore: "forbid", trailingUnderscore: "forbid" },
        { selector: "import", format: ["camelCase", "PascalCase"] },
        { selector: "typeLike", format: ["PascalCase"] },
        { selector: "enumMember", format: ["camelCase"] },
        { selector: ["objectLiteralProperty", "typeProperty"], format: null, filter: { regex: "^(@|--|[0-9]|[A-Z][A-Za-z0-9]*$|[A-Z][A-Z0-9_]*$|.*[-:/ |.].*)", match: true } },
        { selector: ["objectLiteralProperty", "typeProperty"], format: ["camelCase"] },
      ],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^unused" }],
      "no-console": "off",
    },
  },
);
