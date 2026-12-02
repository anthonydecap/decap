// Test config of the configurator engine only (no database, unlike the site's vitest.config.mts):
//   npx vitest run --config src/modules/configurator/engine/vitest.config.mts
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: path.resolve(import.meta.dirname, "../../../.."),
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "../../..") } },
  test: { environment: "node", include: ["src/modules/configurator/engine/**/*.test.ts"] },
});
