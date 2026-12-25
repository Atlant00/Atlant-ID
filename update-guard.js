export class UpdateGuard {
  constructor({ onUpdateReady = null } = {}) {
    this._locks = new Map();
    this._waitingWorker = null;
    this._pendingReload = false;
    this._onUpdateReady = onUpdateReady;
    this._listeners = new Set();
  }

  acquire(reason = "operation") {
    const token = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    this._locks.set(token, { reason, acquiredAt: Date.now() });
    this._emit();
    return token;
  }

  release(token) {
    if (!this._locks.has(token)) return;
    this._locks.delete(token);
    this._emit();
    if (this._pendingReload && !this.isBusy()) this.applyUpdate();
  }

  isBusy() { return this._locks.size > 0; }
  getActiveReasons() { return Array.from(this._locks.values()).map((entry) => entry.reason); }
  hasPendingUpdate() { return Boolean(this._waitingWorker); }

  setWaitingWorker(worker) {
    this._waitingWorker = worker;
    this._emit();
    if (worker) this._onUpdateReady?.({ busy: this.isBusy(), reasons: this.getActiveReasons() });
  }

  requestUpdate() {
    if (!this._waitingWorker) return false;
    if (this.isBusy()) { this._pendingReload = true; this._emit(); return false; }
    return this.applyUpdate();
  }

  applyUpdate() {
    if (!this._waitingWorker || this.isBusy()) return false;
    this._pendingReload = false;
    this._waitingWorker.postMessage({ type: "ATLANT_SKIP_WAITING" });
    return true;
  }

  subscribe(fn) {
    this._listeners.add(fn);
    fn(this.getSnapshot());
    return () => this._listeners.delete(fn);
  }

  getSnapshot() {
    return { busy: this.isBusy(), reasons: this.getActiveReasons(), hasUpdate: this.hasPendingUpdate(), queuedReload: this._pendingReload };
  }

  _emit() {
    const snap = this.getSnapshot();
    for (const fn of this._listeners) fn(snap);
  }
}
