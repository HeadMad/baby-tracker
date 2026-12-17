// Edge Function share-child — ссылки-приглашения «поделиться ребёнком».
//
// Владелец (нужен JWT Supabase):
//   create  — создать приглашение: childId, childName, payload снимка, label, canWrite
//   list    — список приглашений ребёнка (без токенов и payload)
//   revoke  — отозвать приглашение по id
//
// Получатель ссылки (JWT не обязателен):
//   peek    — метаданные приглашения по токену (имя ребёнка, число записей)
//   accept  — получить снимок данных ребёнка по токену
//
// Платная часть (запись payload) — только под сервисным ключом.
// В таблице хранится только sha256 токена; сам токен живёт в ссылке.

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY =
  Deno.env.get("BT_SERVICE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLISHABLE_KEY =
  Deno.env.get("BT_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

const SHARE_TTL_DAYS = 30;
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
        payload,
      });
      return json({
        ok: true,
        id: rows?.[0]?.id ?? null,
        token,
        expiresAt,
        label,
        canWrite: body?.canWrite !== false,
      });
    }

    if (action === "list") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);
      const childId = String(body?.childId ?? "").trim();
      if (!childId) return json({ ok: false, error: "bad_child" }, 400);
      const rows = await restGet<any[]>(
        `bt_shares?created_by=eq.${user.id}&child_id=eq.${encodeURIComponent(childId)}&select=id,label,can_write,created_at,expires_at,revoked_at,accepted_at,child_name&order=created_at.desc`,
      );
      return json({ ok: true, shares: rows });
    }

    if (action === "revoke") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);
      const id = String(body?.id ?? "").trim();
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ ok: false, error: "bad_id" }, 400);
      const rows = await restSend(
        `bt_shares?id=eq.${id}&created_by=eq.${user.id}`,
        "PATCH",
        { revoked_at: new Date().toISOString() },
      );
      if (!rows?.length) return json({ ok: false, error: "not_found" }, 404);
      return json({ ok: true });
    }

    if (action === "peek") {
      const { row, error } = await shareByToken(String(body?.token ?? ""));
      if (error || !row) return json({ ok: false, error: error ?? "invalid_token" }, 404);
      return json({
        ok: true,
        share: {
          id: row.id,
          childName: row.child_name || row.payload?.child?.name || "Малыш",
          label: row.label,
          canWrite: row.can_write,
          total: recordCount(row.payload),
          expiresAt: row.expires_at,
          acceptedAt: row.accepted_at,
        },
      });
    }

    if (action === "accept") {
      const { row, error } = await shareByToken(String(body?.token ?? ""));
      if (error || !row) return json({ ok: false, error: error ?? "invalid_token" }, 404);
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
        childName: row.child_name || row.payload?.child?.name || "Малыш",
        payload: row.payload,
      });
    }

    return json({ ok: false, error: "unknown_action" }, 400);
  } catch (err) {
    console.error("share-child error", err);
    return json({ ok: false, error: "server_error" }, 500);
  }
});
