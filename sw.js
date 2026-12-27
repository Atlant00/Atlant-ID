import { initAtlantServiceWorker } from "./sw-kit.js";

const APP_ID = "id";
const VERSION = "1.0.4";
const BASE_PATH = new URL("./", self.location.href).pathname;

initAtlantServiceWorker({
  appId: APP_ID,
  version: VERSION,
  basePath: BASE_PATH,
  precacheUrls: [
    `${BASE_PATH}index.html`,
    `${BASE_PATH}index.js`,
    `${BASE_PATH}manifest.webmanifest`,
    `${BASE_PATH}icon.svg`,
    `${BASE_PATH}sw-kit.js`,
    `${BASE_PATH}nav-lens.js`,
    `${BASE_PATH}portal-app.js`,
    `${BASE_PATH}profile-view.js`,
    `${BASE_PATH}account-number.js`,
    `${BASE_PATH}atlant-id.css`,
    `${BASE_PATH}atlant-id.js`,
    `${BASE_PATH}version.json`, `${BASE_PATH}silver.css`, `${BASE_PATH}atlant-streak.js`
  ]
});
