#!/usr/bin/env node
/**
 * Builds an immutable ATLANT-ID release bundle from release.config.json:
 * - releases/v<version>/atlant-id.css
 * - releases/v<version>/atlant-id.js (ESM bundle)
 * - releases/v<version>/release-manifest.json (with SHA-384 SRI hashes)
 * - releases/v<version>/version.json
 */

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function computeSri(buffer, algorithm = "sha384") {
  const digest = createHash(algorithm).update(buffer).digest("base64");
  return `${algorithm}-${digest}`;
}

function stripRelativeImports(source) {
  return source
    .replace(/^\s*import\s+[\s\S]*?from\s+["']\.\.?\/[^"']+["'];?\s*$/gm, "")
    .replace(/^\s*import\s+["']\.\.?\/[^"']+["'];?\s*$/gm, "")
    .trim();
}

async function build() {
  const configPath = path.join(ROOT, "release.config.json");
  const config = JSON.parse(await readFile(configPath, "utf8"));
  const outDir = path.join(ROOT, config.outputDir);
  const sriAlgo = config.sriAlgorithm || "sha384";

  await mkdir(outDir, { recursive: true });

  // 1. Bundle CSS
  const cssParts = [`/* ${config.name} v${config.version} — Immutable Release Stylesheet */`];
  for (const rel of config.cssEntries) {
    const content = await readFile(path.join(ROOT, rel), "utf8");
    const cleaned = content.replace(/^\s*@import\s+[^;]+;\s*$/gm, "").trim();
    cssParts.push(`/* --- ${rel} --- */\n${cleaned}`);
  }
  const cssBundle = `${cssParts.join("\n\n")}\n`;
  const cssBuffer = Buffer.from(cssBundle, "utf8");
  const cssOutPath = path.join(outDir, config.artifacts.css);
  await writeFile(cssOutPath, cssBuffer);

  // 2. Bundle JS (single native ES module)
  const jsParts = [`/* ${config.name} v${config.version} — Immutable Release ES Module */`];
  for (const rel of config.jsModules) {
    const content = await readFile(path.join(ROOT, rel), "utf8");
    const cleaned = stripRelativeImports(content);
    jsParts.push(`/* --- ${rel} --- */\n${cleaned}`);
  }
  const jsBundle = `${jsParts.join("\n\n")}\n`;
  const jsBuffer = Buffer.from(jsBundle, "utf8");
  const jsOutPath = path.join(outDir, config.artifacts.js);
  await writeFile(jsOutPath, jsBuffer);

  const builtAt = new Date().toISOString();
  const cssSri = computeSri(cssBuffer, sriAlgo);
  const jsSri = computeSri(jsBuffer, sriAlgo);

  // 3. release-manifest.json
  const manifest = {
    name: config.name,
    appId: config.appId,
    version: config.version,
    immutable: true,
    builtAt,
    basePath: config.basePath,
    sriAlgorithm: sriAlgo,
    files: {
      css: {
        file: config.artifacts.css,
        path: `${config.outputDir}/${config.artifacts.css}`,
        bytes: cssBuffer.byteLength,
        integrity: cssSri
      },
      js: {
        file: config.artifacts.js,
        path: `${config.outputDir}/${config.artifacts.js}`,
        bytes: jsBuffer.byteLength,
        integrity: jsSri
      }
    },
    networkOnlyPatterns: config.networkOnlyPatterns
  };

  await writeFile(
    path.join(outDir, config.artifacts.manifest),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8"
  );

  // 4. version.json
  const versionJson = {
    name: config.name,
    appId: config.appId,
    version: config.version,
    builtAt,
    manifest: `${config.outputDir}/${config.artifacts.manifest}`,
    integrity: {
      css: cssSri,
      js: jsSri
    }
  };

  await writeFile(
    path.join(outDir, config.artifacts.version),
    `${JSON.stringify(versionJson, null, 2)}\n`,
    "utf8"
  );

  console.log(`Built ${config.name} v${config.version} -> ${config.outputDir}`);
  console.log(`  CSS (${cssBuffer.byteLength} B): ${cssSri}`);
  console.log(`  JS  (${jsBuffer.byteLength} B): ${jsSri}`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
