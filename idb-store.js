const DB_VERSION = 1;
const LOCK_PREFIX = "atlant:idb-lock:";

export async function sha256Hex16(input) {
  const text = String(input ?? "");
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", data);
    const bytes = new Uint8Array(hashBuffer);
    let hex = "";
    for (let i = 0; i < 8; i += 1) hex += bytes[i].toString(16).padStart(2, "0");
    return hex;
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x01000193) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

export async function buildUserDbName(appId, userId) {
  if (!appId || !userId) throw new Error("Both appId and userId are required for user-scoped IndexedDB");
  const cleanApp = String(appId).toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const hash16 = await sha256Hex16(userId);
  return `atlant_${cleanApp}_${hash16}`;
}

function promisifyRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed"));
  });
}

function waitForTx(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
  });
}

export class AtlantIDBStore {
  constructor({ appId, userId }) {
    this.appId = appId;
    this.userId = userId;
    this.dbName = null;
    this.db = null;
  }

  async open() {
    if (this.db) return this.db;
    this.dbName = await buildUserDbName(this.appId, this.userId);
    this.db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("records")) {
          const records = db.createObjectStore("records", { keyPath: "pk" });
          records.createIndex("by_entity", "entity", { unique: false });
          records.createIndex("by_updated", "updated_at", { unique: false });
        }
        if (!db.objectStoreNames.contains("outbox")) {
          const outbox = db.createObjectStore("outbox", { keyPath: "mutation_id" });
          outbox.createIndex("by_created", "created_at", { unique: false });
        }
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
        if (!db.objectStoreNames.contains("sync_log")) db.createObjectStore("sync_log", { keyPath: "seq" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error(`Cannot open ${this.dbName}`));
      req.onblocked = () => reject(new Error(`IndexedDB ${this.dbName} is blocked`));
    });
    this.unlockForUser();
    return this.db;
  }

  close() {
    if (this.db) { this.db.close(); this.db = null; }
  }

  static makePk(entity, id) { return `${entity}:${id}`; }

  async _tx(storeNames, mode, fn) {
    const db = await this.open();
    const tx = db.transaction(storeNames, mode);
    const result = await fn(tx);
    await waitForTx(tx);
    return result;
  }

  async putRecord(entity, id, payload, meta = {}) {
    const record = {
      pk: AtlantIDBStore.makePk(entity, id),
      entity, id, payload,
      server_version: meta.server_version ?? 0,
      deleted_at: meta.deleted_at ?? null,
      updated_at: meta.updated_at ?? new Date().toISOString()
    };
    await this._tx(["records"], "readwrite", (tx) => tx.objectStore("records").put(record));
    return record;
  }

  async getRecord(entity, id) {
    const db = await this.open();
    return promisifyRequest(db.transaction(["records"], "readonly").objectStore("records").get(AtlantIDBStore.makePk(entity, id)));
  }

  async listRecords(entity, { includeDeleted = false } = {}) {
    const db = await this.open();
    const all = await promisifyRequest(db.transaction(["records"], "readonly").objectStore("records").index("by_entity").getAll(entity));
    return includeDeleted ? all : all.filter((r) => !r.deleted_at);
  }

  async removeRecordHard(entity, id) {
    await this._tx(["records"], "readwrite", (tx) => tx.objectStore("records").delete(AtlantIDBStore.makePk(entity, id)));
  }

  async enqueueMutation(mutation) {
    const entry = {
      mutation_id: mutation.mutation_id || crypto.randomUUID(),
      entity: mutation.entity,
      record_id: mutation.record_id,
      op: mutation.op,
      payload: mutation.payload ?? null,
      expected_server_version: mutation.expected_server_version ?? 0,
      created_at: mutation.created_at || new Date().toISOString(),
      attempts: mutation.attempts ?? 0,
      last_error: mutation.last_error ?? null
    };
    await this._tx(["outbox"], "readwrite", (tx) => tx.objectStore("outbox").put(entry));
    return entry;
  }

  async getOutbox() {
    const db = await this.open();
    return promisifyRequest(db.transaction(["outbox"], "readonly").objectStore("outbox").index("by_created").getAll());
  }

  async countOutbox() {
    const db = await this.open();
    return promisifyRequest(db.transaction(["outbox"], "readonly").objectStore("outbox").count());
  }

  async removeOutboxItem(mutationId) {
    await this._tx(["outbox"], "readwrite", (tx) => tx.objectStore("outbox").delete(mutationId));
  }

  async updateOutboxItem(entry) {
    await this._tx(["outbox"], "readwrite", (tx) => tx.objectStore("outbox").put(entry));
  }

  async getMeta(key, fallback = null) {
    const db = await this.open();
    const row = await promisifyRequest(db.transaction(["meta"], "readonly").objectStore("meta").get(key));
    return row ? row.value : fallback;
  }

  async setMeta(key, value) {
    await this._tx(["meta"], "readwrite", (tx) => tx.objectStore("meta").put({ key, value, updated_at: new Date().toISOString() }));
  }

  async exportSnapshot() {
    const db = await this.open();
    const tx = db.transaction(["records", "outbox", "meta"], "readonly");
    const [records, outbox, meta] = await Promise.all([
      promisifyRequest(tx.objectStore("records").getAll()),
      promisifyRequest(tx.objectStore("outbox").getAll()),
      promisifyRequest(tx.objectStore("meta").getAll())
    ]);
    return { schema: "atlant-idb-export/v1", appId: this.appId, dbName: this.dbName, exportedAt: new Date().toISOString(), records, outbox, meta };
  }

  lockForUser() {
    if (!this.dbName) return;
    try { localStorage.setItem(`${LOCK_PREFIX}${this.dbName}`, JSON.stringify({ locked: true, lockedAt: new Date().toISOString() })); } catch {}
    this.close();
  }

  unlockForUser() {
    if (!this.dbName) return;
    try { localStorage.removeItem(`${LOCK_PREFIX}${this.dbName}`); } catch {}
  }

  async isLocked() {
    const name = this.dbName || (await buildUserDbName(this.appId, this.userId));
    try { return Boolean(localStorage.getItem(`${LOCK_PREFIX}${name}`)); } catch { return false; }
  }

  async destroy() {
    const name = this.dbName || (await buildUserDbName(this.appId, this.userId));
    this.close();
    this.unlockForUser();
    await new Promise((resolve, reject) => {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error(`Delete blocked for ${name}`));
    });
  }
}
