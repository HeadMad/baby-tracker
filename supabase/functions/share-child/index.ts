// Edge Function share-child — ссылки-приглашения «поделиться ребёнком» и
// журнал обновлений ребёнка (bt_updates).
//
// Владелец (нужен JWT Supabase):
//   create   — создать приглашение: childId, childName, payload снимка, label, canWrite
//   list     — список приглашений ребёнка + метаданные bt_updates
//   listAll  — все активные приглашения пользователя (для фоновой отправки)
//   revoke   — отозвать приглашение по id
//   push     — записать актуальный снимок ребёнка в bt_updates (версия +1)
//
// Получатель ссылки (JWT не обязателен):
//   peek     — метаданные приглашения по токену (имя ребёнка, число записей, версия)
//   accept   — получить актуальный снимок данных ребёнка по токену
//   pull     — получить снимок по токену (с since: unchanged, если версия не новее)
//
// Жизненный цикл bt_updates: если обновлений не было 7 дней, запись уезжает в
// bt_update_backups и удаляется из bt_updates (bt_archive_stale_updates в cron).
// В bt_shares по-прежнему хранится только sha256 токена; сам токен живёт в ссылке.

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY =
  Deno.env.get("BT_SERVICE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLISHABLE_KEY =
  Deno.env.get("BT_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

const SHARE_TTL_DAYS = 30;
const UPDATES_TTL_DAYS = 7;
const MAX_PAYLOAD_CHARS = 900_000;
const MAX_LABEL = 40;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers":
    "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", ...CORS },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function serviceHeaders(extra: Record<string, string> = {}) {
  return {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    "content-type": "application/json",
    ...extra,
  };
}

async function restGet<T = any>(path: string): Promise<T> {
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
    headers: serviceHeaders({ Accept: "application/json" }),
  });
  if (!res.ok) throw new Error(`rest ${path}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

async function restSend(
  path: string,
  method: "POST" | "PATCH",
  body: unknown,
  prefer = "return=representation",
): Promise<any> {
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method,
    headers: serviceHeaders({ Prefer: prefer }),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`rest ${method} ${path}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function restDelete(path: string): Promise<void> {
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method: "DELETE",
    headers: serviceHeaders({ Prefer: "return=minimal" }),
  });
  if (!res.ok) throw new Error(`rest DELETE ${path}: ${res.status} ${await res.text()}`);
}

async function rpc<T = any>(fn: string, args: unknown): Promise<T> {
  const res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: serviceHeaders(),
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`rpc ${fn}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function currentUser(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const jwt = auth.replace(/^Bearer\s+/i, "").trim();
  if (!jwt || jwt === PUBLISHABLE_KEY) return null;
  const res = await fetch(`${SB_URL}/auth/v1/user`, {
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${jwt}` },
  });
  if (!res.ok) return null;
  return (await res.json()) as { id: string; email?: string };
}

function cleanLabel(value: unknown): string {
  const text = String(value ?? "").trim().slice(0, MAX_LABEL);
  return text || "Родитель";
}

function recordCount(payload: any): number {
  const records = payload?.records;
  if (!records || typeof records !== "object") return 0;
  let total = 0;
  for (const list of Object.values(records)) {
    if (Array.isArray(list)) total += list.length;
  }
  return total;
}

function cleanPayload(payload: any): any | null {
  if (!payload || typeof payload !== "object") return null;
  const rawChild = payload.child && typeof payload.child === "object" ? payload.child : {};
  const child = {
    name: String(rawChild.name ?? "").trim().slice(0, 40) || "Малыш",
    birthDate: typeof rawChild.birthDate === "string" ? rawChild.birthDate.slice(0, 10) : null,
    sex: ["m", "f"].includes(rawChild.sex) ? rawChild.sex : "",
    avatar: typeof rawChild.avatar === "string" ? rawChild.avatar.slice(0, 200_000) : "",
  };
  const records: Record<string, any[]> = {};
  if (payload.records && typeof payload.records === "object") {
    for (const kind of [
      "sleep",
      "feedings",
      "diapers",
      "baths",
      "symptoms",
      "medsChild",
      "medLogs",
    ]) {
      const list = (payload.records as any)[kind];
      if (Array.isArray(list)) records[kind] = list.slice(0, 5000);
    }
  }
  const clean = {
    v: 1,
    child,
    records,
    total: recordCount({ records }),
    exportedAt: typeof payload.exportedAt === "string" ? payload.exportedAt : new Date().toISOString(),
  };
  if (JSON.stringify(clean).length > MAX_PAYLOAD_CHARS) return null;
  return clean;
}

type ShareRow = {
  id: string;
  token_hash: string;
  child_id: string;
  created_by: string;
  label: string;
  can_write: boolean;
  payload: any;
  child_name: string | null;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  accepted_at: string | null;
};

type UpdateRow = {
  child_id: string;
  owner_id: string;
  state: any;
  version: number;
  checksum: string;
  size_bytes: number;
  updated_at: string;
  expires_at: string;
};

async function shareByToken(token: string): Promise<
  { row?: ShareRow; error?: string }
> {
  if (!/^[a-f0-9]{32,128}$/.test(token)) return { error: "bad_token" };
  const hash = await sha256Hex(token);
  const rows = await restGet<ShareRow[]>(
    `bt_shares?token_hash=eq.${hash}&select=*`,
  );
  const row = rows[0];
  if (!row) return { error: "invalid_token" };
  if (row.revoked_at) return { error: "revoked" };
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    return { error: "share_expired" };
  }
  return { row };
}

function activeShare(row: { expires_at: string | null; revoked_at?: string | null }): boolean {
  if (row.revoked_at) return false;
  return !row.expires_at || new Date(row.expires_at).getTime() > Date.now();
}

async function activeSharesForChild(childId: string, ownerId: string) {
  const rows = await restGet<{ id: string; expires_at: string | null; revoked_at: string | null }[]>(
    `bt_shares?child_id=eq.${encodeURIComponent(childId)}&created_by=eq.${ownerId}&select=id,expires_at,revoked_at`,
  );
  return rows.filter(activeShare);
}

async function loadUpdate(childId: string): Promise<UpdateRow | null> {
  const rows = await restGet<UpdateRow[]>(
    `bt_updates?child_id=eq.${encodeURIComponent(childId)}&select=child_id,owner_id,state,version,checksum,size_bytes,updated_at,expires_at`,
  );
  const row = rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  return row;
}

async function archiveStale(): Promise<void> {
  try {
    await rpc("bt_archive_stale_updates", { p_days: UPDATES_TTL_DAYS });
  } catch (err) {
    /* cron всё равно выполнит очистку; ошибка архивации не должна ломать выдачу */
    console.warn("archive_stale failed", err);
  }
}

async function pushUpdate(childId: string, ownerId: string, payload: any) {
  const { exportedAt: _exportedAt, ...stable } = payload;
  const checksum = await sha256Hex(JSON.stringify(stable));
  const size = JSON.stringify(payload).length;
  const rows = await rpc<any[]>("bt_push_update", {
    p_child_id: childId,
    p_owner_id: ownerId,
    p_state: payload,
    p_checksum: checksum,
    p_size: size,
    p_ttl_days: UPDATES_TTL_DAYS,
  });
  const row = Array.isArray(rows) ? rows[0] : rows;
  return {
    version: Number(row?.version) || 1,
    updatedAt: row?.updated_at ?? null,
    expiresAt: row?.expires_at ?? null,
    changed: Boolean(row?.changed),
  };
}

function totalOfLegacy(row: ShareRow): number {
  return recordCount(row.payload);
}

function hasLegacyPayload(row: ShareRow): boolean {
  const payload = row.payload;
  if (!payload || typeof payload !== "object") return false;
  return Boolean(payload.child?.name) || totalOfLegacy(row) > 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "bad_json" }, 400);
  }
  const action = String(body?.action ?? "");

  try {
    if (action === "create") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);

      const childId = String(body?.childId ?? "").trim();
      if (!/^[a-zA-Z0-9_-]{4,64}$/.test(childId)) {
        return json({ ok: false, error: "bad_child" }, 400);
      }
      const payload = cleanPayload(body?.payload);
      if (!payload) return json({ ok: false, error: "too_large" }, 413);

      const existing = await restGet<{ id: string; owner_id: string }[]>(
        `bt_children?id=eq.${encodeURIComponent(childId)}&select=id,owner_id`,
      );
      if (existing[0] && existing[0].owner_id !== user.id) {
        return json({ ok: false, error: "child_busy" }, 409);
      }
      await restSend(
        "bt_children?on_conflict=id",
        "POST",
        { id: childId, owner_id: user.id, name: payload.child.name },
        "resolution=merge-duplicates,return=minimal",
      );

      await archiveStale();
      const update = await pushUpdate(childId, user.id, payload);

      const token = newToken();
      const token_hash = await sha256Hex(token);
      const label = cleanLabel(body?.label);
      const expiresAt = new Date(
        Date.now() + SHARE_TTL_DAYS * 24 * 60 * 60 * 1000,
      ).toISOString();
      const rows = await restSend("bt_shares", "POST", {
        token_hash,
        child_id: childId,
        created_by: user.id,
        label,
        can_write: body?.canWrite !== false,
        expires_at: expiresAt,
        child_name: payload.child.name,
        payload: {},
      });
      return json({
        ok: true,
        id: rows?.[0]?.id ?? null,
        token,
        expiresAt,
        label,
        canWrite: body?.canWrite !== false,
        version: update.version,
        updatedAt: update.updatedAt,
        updateExpiresAt: update.expiresAt,
      });
    }

    if (action === "push") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);

      const childId = String(body?.childId ?? "").trim();
      if (!/^[a-zA-Z0-9_-]{4,64}$/.test(childId)) {
        return json({ ok: false, error: "bad_child" }, 400);
      }
      const payload = cleanPayload(body?.payload);
      if (!payload) return json({ ok: false, error: "too_large" }, 413);

      const owned = await restGet<{ id: string }[]>(
        `bt_children?id=eq.${encodeURIComponent(childId)}&owner_id=eq.${user.id}&select=id`,
      );
      if (!owned.length) return json({ ok: false, error: "child_not_found" }, 404);

      const active = await activeSharesForChild(childId, user.id);
      if (!active.length) {
        await restDelete(`bt_updates?child_id=eq.${encodeURIComponent(childId)}`);
        return json({ ok: true, skipped: true, reason: "no_shares" });
      }

      const update = await pushUpdate(childId, user.id, payload);
      return json({ ok: true, ...update });
    }

    if (action === "list") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);
      const childId = String(body?.childId ?? "").trim();
      if (!childId) return json({ ok: false, error: "bad_child" }, 400);
      const rows = await restGet<any[]>(
        `bt_shares?created_by=eq.${user.id}&child_id=eq.${encodeURIComponent(childId)}&select=id,label,can_write,created_at,expires_at,revoked_at,accepted_at,child_name&order=created_at.desc`,
      );
      const update = await loadUpdate(childId);
      return json({
        ok: true,
        shares: rows,
        update: update
          ? {
              version: update.version,
              updatedAt: update.updated_at,
              expiresAt: update.expires_at,
              total: recordCount(update.state),
            }
          : null,
      });
    }

    if (action === "listAll") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);
      const rows = await restGet<any[]>(
        `bt_shares?created_by=eq.${user.id}&revoked_at=is.null&select=id,child_id,label,can_write,expires_at,child_name&order=created_at.desc`,
      );
      const seen = new Set<string>();
      const shares = [];
      for (const row of rows) {
        if (!activeShare(row)) continue;
        const key = String(row.child_id);
        if (seen.has(key)) continue;
        seen.add(key);
        shares.push({
          id: row.id,
          childId: row.child_id,
          childName: row.child_name || "Малыш",
          label: row.label,
          canWrite: row.can_write,
          expiresAt: row.expires_at,
        });
      }
      return json({ ok: true, shares });
    }

    if (action === "revoke") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);
      const id = String(body?.id ?? "").trim();
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ ok: false, error: "bad_id" }, 400);
      const found = await restGet<{ child_id: string }[]>(
        `bt_shares?id=eq.${id}&created_by=eq.${user.id}&select=child_id`,
      );
      if (!found.length) return json({ ok: false, error: "not_found" }, 404);
      const rows = await restSend(
        `bt_shares?id=eq.${id}&created_by=eq.${user.id}`,
        "PATCH",
        { revoked_at: new Date().toISOString() },
      );
      if (!rows?.length) return json({ ok: false, error: "not_found" }, 404);

      const childId = String(found[0].child_id);
      const active = await activeSharesForChild(childId, user.id);
      if (!active.length) {
        await restDelete(`bt_updates?child_id=eq.${encodeURIComponent(childId)}`);
      }
      return json({ ok: true });
    }

    if (action === "peek") {
      await archiveStale();
      const { row, error } = await shareByToken(String(body?.token ?? ""));
      if (error || !row) return json({ ok: false, error: error ?? "invalid_token" }, 404);

      const update = await loadUpdate(row.child_id);
      if (!update && !hasLegacyPayload(row)) {
        return json({ ok: false, error: "no_data" }, 404);
      }
      const state = update ? update.state : row.payload;
      return json({
        ok: true,
        share: {
          id: row.id,
          childName: update?.state?.child?.name || row.child_name || row.payload?.child?.name || "Малыш",
          label: row.label,
          canWrite: row.can_write,
          total: recordCount(state),
          expiresAt: row.expires_at,
          acceptedAt: row.accepted_at,
          version: update ? update.version : 0,
          updatedAt: update?.updated_at ?? null,
          updateExpiresAt: update?.expires_at ?? null,
        },
      });
    }

    if (action === "accept" || action === "pull") {
      await archiveStale();
      const token = String(body?.token ?? "");
      const { row, error } = await shareByToken(token);
      if (error || !row) return json({ ok: false, error: error ?? "invalid_token" }, 404);

      const update = await loadUpdate(row.child_id);
      const legacy = !update && hasLegacyPayload(row);
      if (!update && !legacy) {
        return json({ ok: false, error: "no_data" }, 404);
      }
      const version = update ? Number(update.version) : 0;
      const state = update ? update.state : row.payload;
      const meta = {
        id: row.id,
        childName: state?.child?.name || row.child_name || "Малыш",
        label: row.label,
        canWrite: row.can_write,
        version,
        updatedAt: update?.updated_at ?? null,
        updateExpiresAt: update?.expires_at ?? null,
        total: recordCount(state),
      };

      if (action === "pull") {
        const since = Number(body?.since);
        const unchanged = Number.isFinite(since) && since >= version;
        return json({
          ok: true,
          share: meta,
          unchanged,
          payload: unchanged ? undefined : state,
        });
      }

      const user = await currentUser(req);
      if (user && user.id !== row.created_by) {
        await restSend(
          `bt_shares?token_hash=eq.${row.token_hash}`,
          "PATCH",
          { accepted_by: user.id, accepted_at: new Date().toISOString() },
          "return=minimal",
        );
      }
      return json({
        ok: true,
        label: row.label,
        canWrite: row.can_write,
        childName: meta.childName,
        version,
        updatedAt: meta.updatedAt,
        payload: state,
      });
    }

    return json({ ok: false, error: "unknown_action" }, 400);
  } catch (err) {
    console.error("share-child error", err);
    return json({ ok: false, error: "server_error" }, 500);
  }
});
