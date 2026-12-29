import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

const layer = (files, group, message) => ({ files, rules: { "no-restricted-imports": ["error", { patterns: [{ group, message }] }] } });

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/coverage/**", "**/reports/**", "**/stryker-tmp/**", "**/.expo/**", "apps/mobile/ios/**", "apps/mobile/android/**", "apps/mobile/expo-env.d.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.node } } },
  { files: ["apps/mobile/**/*.{ts,tsx}"], plugins: { "react-hooks": reactHooks }, rules: reactHooks.configs.recommended.rules },
  { files: ["apps/mobile/**/*.test.{ts,tsx}", "apps/mobile/jest.setup.ts"], languageOptions: { globals: { ...globals.jest } } },
  { files: ["**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },

  // The layers. Keep these last: they decide what each layer may import.
  layer(["apps/api/src/features/**/*.routes.ts"], ["**/*.repository*", "**/database/**", "drizzle-orm", "drizzle-orm/**"], "Routes call a service."),
  layer(["apps/api/src/features/**/*.service.ts"], ["fastify", "**/*.routes*", "**/database/**", "drizzle-orm", "drizzle-orm/**", "../*/*.repository*"], "A service holds the rules: no HTTP, no SQL, and another feature only through its service."),
  layer(["apps/api/src/features/**/*.repository.ts"], ["fastify", "**/*.routes*", "**/*.service*", "../*/*.repository*"], "A repository only reads and writes its own feature's data."),
  layer(["apps/mobile/src/app/**/*.{ts,tsx}"], ["**/api/**"], "A route only shows a screen of a feature."),
  layer(["apps/mobile/src/features/**/*.{ts,tsx}"], ["**/app/**"], "A feature doesn't know the routes."),
  layer(["apps/mobile/src/{components,api,lib}/**/*.{ts,tsx}"], ["**/app/**", "**/features/**"], "Shared code doesn't know the features."),
);
