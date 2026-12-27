// Current ATLANT UI kit. Explicit exports take precedence over the frozen v1.0 bundle.
export * from "./atlant-id.js";
export { accountNumber, numberLabel, formatAtlantId, getUserDisplayName } from "./account-number.js";
export { mountProfileView } from "./profile-view.js";
export { mountNavLens } from "./nav-lens.js";
export { mountAtlantPortal } from "./portal-app.js";
export { initAtlantServiceWorker, registerAtlantServiceWorker } from "./sw-kit.js";
