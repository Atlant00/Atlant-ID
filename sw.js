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
