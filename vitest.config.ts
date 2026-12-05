import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Tests unitaires (règles métier, calculs) : environnement Node, sans navigateur.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
