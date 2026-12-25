export class SyncEngine {
  constructor({ store, transport, pageSize = 200, onConflict = null, onStatusChange = null }) {
    if (!store) throw new Error("SyncEngine requires an AtlantIDBStore instance");
    if (!transport) throw new Error("SyncEngine requires a transport adapter");
    this.store = store;
    this.transport = transport;
    this.pageSize = pageSize;
    this.onConflict = onConflict;
    this.onStatusChange = onStatusChange;
    this.status = navigator.onLine ? "idle" : "offline";
    this.lastSyncedAt = null;
    this.lastError = null;
    this._syncing = false;
    this._listeners = new Set();

    this._onOnline = () => { this._setStatus("idle"); this.syncNow().catch(() => {}); };
    this._onOffline = () => this._setStatus("offline");
    if (typeof window !== "undefined") {
      window.addEventListener("online", this._onOnline);
      window.addEventListener("offline", this._onOffline);
    }
  }

  destroy() {
    if (typeof window !== "undefined") {
      window.removeEventListener("online", this._onOnline);
      window.removeEventListener("offline", this._onOffline);
    }
    this._listeners.clear();
  }

  subscribe(listener) {
    this._listeners.add(listener);
    listener(this.getState());
    return () => this._listeners.delete(listener);
  }

  getState() { return { status: this.status, lastSyncedAt: this.lastSyncedAt, lastError: this.lastError }; }

  _setStatus(status, error = null) {
    this.status = status;
    this.lastError = error ? String(error.message || error) : null;
    const state = this.getState();
    this.onStatusChange?.(state);
    for (const listener of this._listeners) listener(state);
  }

  async queueChange({ entity, record_id, op, payload = null }) {
    const existing = await this.store.getRecord(entity, record_id);
    const expectedVersion = existing?.server_version ?? 0;
    const now = new Date().toISOString();
    await this.store.putRecord(entity, record_id, op === "delete" ? (existing?.payload ?? null) : payload, {
      server_version: expectedVersion,
      deleted_at: op === "delete" ? now : null,
      updated_at: now
    });
    const mutation = await this.store.enqueueMutation({
      mutation_id: crypto.randomUUID(),
      entity, record_id, op, payload,
      expected_server_version: expectedVersion
    });
    if (navigator.onLine) this.syncNow().catch(() => {});
    return mutation;
  }

  async pushOutbox() {
    const outbox = await this.store.getOutbox();
    let pushed = 0;
    for (const item of outbox) {
      const response = await this.transport.pushMutation({
        mutation_id: item.mutation_id,
        entity: item.entity,
        record_id: item.record_id,
        op: item.op,
        payload: item.payload,
        expected_server_version: item.expected_server_version
      });

      if (response.status === 200 || response.status === 201) {
        await this.store.putRecord(item.entity, item.record_id, response.record?.payload ?? item.payload, {
          server_version: response.record?.server_version ?? item.expected_server_version + 1,
          deleted_at: response.record?.deleted_at ?? (item.op === "delete" ? new Date().toISOString() : null),
          updated_at: response.record?.updated_at ?? new Date().toISOString()
        });
        await this.store.removeOutboxItem(item.mutation_id);
        pushed += 1;
        continue;
      }

      if (response.status === 410) {
        await this.store.putRecord(item.entity, item.record_id, null, {
          server_version: response.server_version ?? item.expected_server_version + 1,
          deleted_at: response.deleted_at || new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
        await this.store.removeOutboxItem(item.mutation_id);
        pushed += 1;
        continue;
      }

      if (response.status === 409) {
        const resolution = this.onConflict
          ? await this.onConflict({ localMutation: item, serverRecord: response.server_record })
          : { strategy: "server-wins" };
        if (resolution?.strategy === "retry-with-merged" && resolution.payload) {
          await this.store.updateOutboxItem({
            ...item,
            payload: resolution.payload,
            expected_server_version: response.server_record?.server_version ?? item.expected_server_version,
            attempts: item.attempts + 1,
            last_error: "409 merged retry"
          });
        } else {
          if (response.server_record) {
            await this.store.putRecord(item.entity, item.record_id, response.server_record.payload, {
              server_version: response.server_record.server_version,
              deleted_at: response.server_record.deleted_at ?? null,
              updated_at: response.server_record.updated_at ?? new Date().toISOString()
            });
          }
          await this.store.removeOutboxItem(item.mutation_id);
        }
        continue;
      }

      await this.store.updateOutboxItem({
        ...item,
        attempts: item.attempts + 1,
        last_error: response.error || `HTTP ${response.status}`
      });
      throw new Error(response.error || `Sync push failed with HTTP ${response.status}`);
    }
    return pushed;
  }

  async pullChanges() {
    let cursor = Number(await this.store.getMeta("last_seq", 0)) || 0;
    let totalPulled = 0;
    let hasMore = true;

    while (hasMore) {
      const page = await this.transport.pullChanges({ after_seq: cursor, limit: this.pageSize });
      const safeXmin = page.safe_xmin != null ? BigInt(page.safe_xmin) : null;
      const changes = Array.isArray(page.changes) ? page.changes : [];

      for (const change of changes) {
        if (safeXmin !== null && change.txid != null && BigInt(change.txid) >= safeXmin) {
          hasMore = false;
          break;
        }
        await this.store.putRecord(change.entity, change.record_id, change.deleted_at ? null : change.payload, {
          server_version: change.server_version,
          deleted_at: change.deleted_at ?? null,
          updated_at: change.updated_at ?? new Date().toISOString()
        });
        if (typeof change.seq === "number" && change.seq > cursor) cursor = change.seq;
        totalPulled += 1;
      }

      await this.store.setMeta("last_seq", cursor);
      if (safeXmin !== null) await this.store.setMeta("last_safe_xmin", safeXmin.toString());
      hasMore = Boolean(page.has_more) && changes.length > 0 && hasMore;
    }
    return totalPulled;
  }

  async syncNow() {
    if (!navigator.onLine) { this._setStatus("offline"); return { ok: false, reason: "offline" }; }
    if (this._syncing) return { ok: true, reason: "in-progress" };
    this._syncing = true;
    this._setStatus("syncing");
    try {
      const pushed = await this.pushOutbox();
      const pulled = await this.pullChanges();
      this.lastSyncedAt = new Date().toISOString();
      await this.store.setMeta("last_synced_at", this.lastSyncedAt);
      this._setStatus("synced");
      return { ok: true, pushed, pulled };
    } catch (error) {
      this._setStatus("error", error);
      return { ok: false, error };
    } finally {
      this._syncing = false;
    }
  }

  async flushBeforeLogout() {
    const pending = await this.store.countOutbox();
    if (pending === 0) return { clean: true, pending: 0 };
    const result = await this.syncNow();
    const remaining = await this.store.countOutbox();
    return { clean: result.ok && remaining === 0, pending: remaining, error: result.error || null };
  }
}
