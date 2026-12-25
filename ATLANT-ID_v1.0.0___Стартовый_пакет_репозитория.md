# ATLANT-ID v1.0.0 — Стартовый пакет репозитория

Этот файл заменяет ZIP-архив для удобного сохранения на iPhone и переноса в GitHub.
Сборка неизменяемого релиза (`releases/v1.0.0/`) запускается автоматически через GitHub Actions после загрузки файлов `src/**`.

---

## 1. `release.config.json`

```json
{
  "name": "ATLANT-ID",
  "appId": "id",
  "version": "1.0.0",
  "basePath": "/ATLANT-ID/",
  "cachePrefix": "atlant-id",
  "sriAlgorithm": "sha384",
  "outputDir": "releases/v1.0.0",
  "artifacts": {
    "css": "atlant-id.css",
    "js": "atlant-id.js",
    "manifest": "release-manifest.json",
    "version": "version.json"
  },
  "cssEntries": [
    "src/tokens/colors.css",
    "src/tokens/typography.css",
    "src/tokens/spacing.css",
    "src/tokens/radii-elevation.css",
    "src/tokens/motion.css",
    "src/styles/reset.css",
    "src/styles/safe-area.css",
    "src/styles/glass.css",
    "src/styles/animations.css",
    "src/styles/components.css"
  ],
  "jsModules": [
    "src/core/config.js",
    "src/core/viewport-keyboard.js",
    "src/core/sanitize.js",
    "src/core/validators.js",
    "src/core/money.js",
    "src/core/idb-store.js",
    "src/core/sync-engine.js",
    "src/core/update-guard.js",
    "src/core/sw-kit.js",
    "src/ui/icons.js",
    "src/ui/primitives.js",
    "src/ui/forms.js",
    "src/ui/feedback.js",
    "src/ui/nav-lens.js",
    "src/ui/modal-sheet.js",
    "src/ui/charts.js",
    "src/ui/calendar.js",
    "src/auth/intro-earth.js",
    "src/auth/particles-bg.js",
    "src/auth/session-manager.js",
    "src/auth/auth-screen.js",
    "src/auth/profile-view.js",
    "src/portal/portal-app.js"
  ],
  "networkOnlyPatterns": [
    "^https://[^/]+\\.supabase\\.co/"
  ],
  "ecosystem": [
    {
      "appId": "finance",
      "name": "ATLANT Finance",
      "subtitle": "Личные финансы и контроль",
      "basePath": "/ATLANT-Finance/",
      "icon": "wallet"
    },
    {
      "appId": "tasks",
      "name": "ATLANT Tasks",
      "subtitle": "Планирование и фокус",
      "basePath": "/ATLANT-Tasks/",
      "icon": "check-circle"
    },
    {
      "appId": "workout",
      "name": "ATLANT Workout",
      "subtitle": "Тренировки и прогресс",
      "basePath": "/ATLANT-Workout/",
      "icon": "dumbbell"
    },
    {
      "appId": "crm",
      "name": "ATLANT CRM",
      "subtitle": "Клиенты, сделки и воронка",
      "basePath": "/ATLANT-CRM/",
      "icon": "briefcase"
    }
  ]
}
```

---

## 2. `index.html`

```html
<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1, viewport-fit=cover"
    />
    <meta name="theme-color" content="#000000" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="ATLANT ID" />
    <title>ATLANT ID</title>
    <link rel="manifest" href="./manifest.webmanifest" />
    <link rel="icon" type="image/svg+xml" href="./assets/icon.svg" />
    <link rel="apple-touch-icon" href="./assets/icon.svg" />
    <link rel="stylesheet" href="./releases/v1.0.0/atlant-id.css" />
    <link rel="modulepreload" href="./releases/v1.0.0/atlant-id.js" />
  </head>
  <body>
    <div class="atl-ambient-bg" aria-hidden="true"></div>
    <div id="app"></div>

    <script>
      window.__ATLANT_CONFIG__ = Object.assign(
        {
          appId: "id",
          version: "1.0.0",
          basePath: new URL("./", window.location.href).pathname,
          supabaseUrl: "",
          supabaseAnonKey: ""
        },
        window.__ATLANT_CONFIG__ || {}
      );
    </script>

    <script type="module">
      import { mountAtlantPortal } from "./releases/v1.0.0/atlant-id.js";

      async function bootstrap() {
        const cfg = window.__ATLANT_CONFIG__ || {};
        let createClientFn = null;

        if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
          const mod = await import("https://esm.sh/@supabase/supabase-js@2");
          createClientFn = mod.createClient;
        }

        await mountAtlantPortal({
          root: document.getElementById("app"),
          config: cfg,
          createClientFn
        });
      }

      bootstrap();
    </script>
  </body>
</html>
```

---

## 3. `manifest.webmanifest`

```json
{
  "name": "ATLANT ID",
  "short_name": "ATLANT ID",
  "description": "Центральная платформа авторизации, профиля и дизайна экосистемы ATLANT 1.0",
  "id": "./",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#000000",
  "theme_color": "#000000",
  "lang": "ru",
  "icons": [
    {
      "src": "./assets/icon.svg",
      "sizes": "any",
      "type": "image/svg+xml",
      "purpose": "any maskable"
    }
  ]
}
```

---

## 4. `sw.js`

```js
import { initAtlantServiceWorker } from "./src/core/sw-kit.js";

const APP_ID = "id";
const VERSION = "1.0.0";
const BASE_PATH = new URL("./", self.location.href).pathname;

initAtlantServiceWorker({
  appId: APP_ID,
  version: VERSION,
  basePath: BASE_PATH,
  precacheUrls: [
    `${BASE_PATH}`,
    `${BASE_PATH}index.html`,
    `${BASE_PATH}manifest.webmanifest`,
    `${BASE_PATH}assets/icon.svg`,
    `${BASE_PATH}src/core/sw-kit.js`,
    `${BASE_PATH}releases/v${VERSION}/atlant-id.css`,
    `${BASE_PATH}releases/v${VERSION}/atlant-id.js`,
    `${BASE_PATH}releases/v${VERSION}/version.json`
  ]
});
```

---

## 5. `assets/icon.svg`

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="22%" r="78%">
      <stop offset="0%" stop-color="#1A1E26"/>
      <stop offset="55%" stop-color="#080A0E"/>
      <stop offset="100%" stop-color="#000000"/>
    </radialGradient>
    <linearGradient id="stroke" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#C8D4E3"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="116" fill="url(#bg)"/>
  <rect x="8" y="8" width="496" height="496" rx="110" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="4"/>
  <path d="M168 188C118 188 84 218 84 256s34 68 84 68c50 0 78-44 88-68 10-24 38-68 88-68 50 0 84 30 84 68s-34 68-84 68c-50 0-78-44-88-68-10-24-38-68-88-68Z"
        fill="none" stroke="url(#stroke)" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

---

## 6. `src/index.js`

```js
export * from "./core/config.js";
export * from "./core/viewport-keyboard.js";
export * from "./core/sanitize.js";
export * from "./core/validators.js";
export * from "./core/money.js";
export * from "./core/idb-store.js";
export * from "./core/sync-engine.js";
export * from "./core/update-guard.js";
export * from "./core/sw-kit.js";
export * from "./auth/intro-earth.js";
export * from "./auth/particles-bg.js";
export * from "./auth/session-manager.js";
export * from "./auth/auth-screen.js";
export * from "./auth/profile-view.js";
export * from "./ui/index.js";
export * from "./portal/portal-app.js";
```

---

## 7. `scripts/build-release.mjs`

```js
#!/usr/bin/env node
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

  const cssParts = [`/* ${config.name} v${config.version} — Immutable Release Stylesheet */`];
  for (const rel of config.cssEntries) {
    const content = await readFile(path.join(ROOT, rel), "utf8");
    const cleaned = content.replace(/^\s*@import\s+[^;]+;\s*$/gm, "").trim();
    cssParts.push(`/* --- ${rel} --- */\n${cleaned}`);
  }
  const cssBuffer = Buffer.from(`${cssParts.join("\n\n")}\n`, "utf8");
  await writeFile(path.join(outDir, config.artifacts.css), cssBuffer);

  const jsParts = [`/* ${config.name} v${config.version} — Immutable Release ES Module */`];
  for (const rel of config.jsModules) {
    const content = await readFile(path.join(ROOT, rel), "utf8");
    const cleaned = stripRelativeImports(content);
    jsParts.push(`/* --- ${rel} --- */\n${cleaned}`);
  }
  const jsBuffer = Buffer.from(`${jsParts.join("\n\n")}\n`, "utf8");
  await writeFile(path.join(outDir, config.artifacts.js), jsBuffer);

  const builtAt = new Date().toISOString();
  const cssSri = computeSri(cssBuffer, sriAlgo);
  const jsSri = computeSri(jsBuffer, sriAlgo);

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

  const versionJson = {
    name: config.name,
    appId: config.appId,
    version: config.version,
    builtAt,
    manifest: `${config.outputDir}/${config.artifacts.manifest}`,
    integrity: { css: cssSri, js: jsSri }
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
```

---

## 8. `.github/workflows/build-release.yml`

```yaml
name: Build ATLANT-ID Release
on:
  workflow_dispatch:
  push:
    branches: [main]
    paths:
      - "src/**"
      - "release.config.json"
      - "scripts/build-release.mjs"

permissions:
  contents: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: node scripts/build-release.mjs
      - name: Commit release artifacts
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add releases/
          git diff --cached --quiet || git commit -m "build: generate immutable release"
          git push
```