import { Router } from "express";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

const swaggerUiDir = path.dirname(
  require.resolve("swagger-ui-dist/package.json"),
);
const pagePath = path.join(import.meta.dirname, "swagger-ui.html");
export const openApiPath = path.join(
  import.meta.dirname,
  "../../docs/openapi.yaml",
);

// Only the files the page loads. The package also has its own index.html and
// initializer, which show a demo API, so the folder is not served as a whole.
export const swaggerUiFiles = [
  "swagger-ui.css",
  "swagger-ui-bundle.js",
  "swagger-ui-standalone-preset.js",
  "favicon-32x32.png",
] as const;

export const docsRouter = Router();

docsRouter.get("/", (_req, res) => {
  res.sendFile(pagePath);
});

docsRouter.get("/openapi.yaml", (_req, res) => {
  res.sendFile(openApiPath);
});

for (const file of swaggerUiFiles) {
  docsRouter.get(`/${file}`, (_req, res) => {
    res.sendFile(file, { root: swaggerUiDir });
  });
}
