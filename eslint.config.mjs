import tsParser from "@typescript-eslint/parser";

export default [
  {
    ignores: [
      "**/dist/**",
      "**/generated/**",
      "**/node_modules/**",
      "**/coverage/**",
    ],
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}", "backend/src/**/*.ts"],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "no-debugger": "error",
      "no-duplicate-imports": "error",
      "no-constant-condition": ["error", { checkLoops: false }],
      "no-var": "error",
      eqeqeq: ["error", "always"],
    },
  },
];
