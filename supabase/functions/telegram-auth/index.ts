// Edge Function telegram-auth — единый вход через Telegram и привязка Telegram
// к существующему аккаунту Supabase.
//
// Действия (POST, JSON):
//   login-start   — выдать одноразовый код и deep-link для входа (без авторизации)
//   login-poll    — проверить подтверждение; вернуть token_hash для verifyOtp
//   link-start    — (нужен JWT) выдать deep-link для привязки Telegram к аккаунту
//   link-status   — (нужен JWT) привязан ли Telegram
//   unlink        — (нужен JWT) отвязать Telegram (если есть настоящая почта)
//
// Аккаунт один: auth.users.id. Почта/Google — штатные identity Supabase,
// Telegram хранится в bt_profiles.telegram_chat_id и всегда указывает на тот же
// user_id. Если чат уже привязан к другому аккаунту — не сливаем молча.

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY =
  Deno.env.get("BT_SERVICE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLISHABLE_KEY =
  Deno.env.get("BT_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
const BOT_USERNAME = (Deno.env.get("TELEGRAM_BOT_USERNAME") ?? "AguDnevnikBot")
  .replace(/^@/, "");

const TG_EMAIL_DOMAIN = "users.noreply.baby-tracker.ru";
const CODE_TTL_MIN = 10;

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

function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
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
  if (!jwt) return null;
  const res = await fetch(`${SB_URL}/auth/v1/user`, {
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${jwt}` },
  });
  if (!res.ok) return null;
  return (await res.json()) as { id: string; email?: string };
}

async function adminGetUser(userId: string) {
  const res = await fetch(`${SB_URL}/auth/v1/admin/users/${userId}`, {
    headers: serviceHeaders(),
  });
  if (!res.ok) throw new Error(`admin user: ${res.status}`);
  return (await res.json()) as { id: string; email?: string };
}

async function adminCreateUser(email: string, chatId: number) {
  const res = await fetch(`${SB_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: serviceHeaders(),
    body: JSON.stringify({
      email,
      email_confirm: true,
      user_metadata: { telegram_chat_id: chatId },
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`admin create user: ${res.status} ${JSON.stringify(data)}`);
  }
  return (data.user ?? data) as { id: string; email?: string };
}

async function adminGenerateMagicLink(email: string) {
  const res = await fetch(`${SB_URL}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: serviceHeaders(),
    body: JSON.stringify({
      type: "magiclink",
      email,
      data: { source: "telegram" },
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`generate link: ${res.status} ${JSON.stringify(data)}`);
  }
  const hash = data.hashed_token ?? data.properties?.hashed_token ?? null;
  const outEmail = data.email ?? data.user?.email ?? email;
  if (!hash) throw new Error("generate link: no hashed_token");
  return { token_hash: hash as string, email: outEmail as string };
}

async function profileByChat(chatId: number) {
  const rows = await restGet<{ user_id: string }[]>(
    `bt_profiles?telegram_chat_id=eq.${chatId}&select=user_id`,
  );
  return rows[0] ?? null;
}

async function linkTelegram(userId: string, chatId: number) {
  return await restSend(
    "bt_profiles?on_conflict=user_id",
    "POST",
    { user_id: userId, telegram_chat_id: chatId },
    "resolution=merge-duplicates,return=representation",
  );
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
    if (action === "login-start") {
      const code = newCode();
      const code_hash = await sha256Hex(code);
      await restSend("bt_tg_codes", "POST", { code_hash, kind: "login" });
      return json({
        ok: true,
        code,
        deepLink: `https://t.me/${BOT_USERNAME}?start=login_${code}`,
        expiresIn: CODE_TTL_MIN * 60,
      });
    }

    if (action === "login-poll") {
      const code = String(body?.code ?? "");
      if (!/^[a-f0-9]{16,64}$/.test(code)) {
        return json({ ok: false, error: "bad_code" }, 400);
      }
      const code_hash = await sha256Hex(code);
      const rows = await restGet<any[]>(
        `bt_tg_codes?code_hash=eq.${code_hash}&kind=eq.login&select=*`,
      );
      const row = rows[0];
      if (!row) return json({ ok: false, error: "not_found" }, 404);
      if (row.consumed_at) return json({ ok: false, error: "consumed" }, 409);
      if (new Date(row.expires_at).getTime() < Date.now()) {
        return json({ ok: false, error: "expired" }, 410);
      }
      if (!row.confirmed_at || !row.chat_id) {
        return json({ ok: true, status: "pending" });
      }

      const chatId = Number(row.chat_id);
      let userId: string;
      let email: string;
      const linked = await profileByChat(chatId);

      if (linked) {
        userId = linked.user_id;
        const user = await adminGetUser(userId);
        email = user.email ?? `tg-${chatId}@${TG_EMAIL_DOMAIN}`;
      } else {
        email = `tg-${chatId}@${TG_EMAIL_DOMAIN}`;
        const created = await adminCreateUser(email, chatId);
        userId = created.id;
        email = created.email ?? email;
        // Триггер bt_on_auth_user_created уже создал профиль, но подстрахуемся.
        await linkTelegram(userId, chatId);
      }

      const link = await adminGenerateMagicLink(email);
      await restSend(
        `bt_tg_codes?code_hash=eq.${code_hash}`,
        "PATCH",
        { consumed_at: new Date().toISOString() },
      );

      return json({
        ok: true,
        status: "confirmed",
        token_hash: link.token_hash,
        email: link.email,
      });
    }

    if (action === "link-start") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);

      const profiles = await restGet<any[]>(
        `bt_profiles?user_id=eq.${user.id}&select=telegram_chat_id`,
      );
      if (profiles[0]?.telegram_chat_id) {
        return json({ ok: false, error: "already_linked" }, 409);
      }

      const code = newCode();
      const code_hash = await sha256Hex(code);
      await restSend("bt_tg_codes", "POST", {
        code_hash,
        kind: "link",
        user_id: user.id,
      });
      return json({
        ok: true,
        code,
        deepLink: `https://t.me/${BOT_USERNAME}?start=link_${code}`,
        expiresIn: CODE_TTL_MIN * 60,
      });
    }

    if (action === "link-status") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);
      const profiles = await restGet<any[]>(
        `bt_profiles?user_id=eq.${user.id}&select=telegram_chat_id`,
      );
      const chatId = profiles[0]?.telegram_chat_id ?? null;
      return json({ ok: true, linked: chatId !== null, chatId });
    }

    if (action === "unlink") {
      const user = await currentUser(req);
      if (!user) return json({ ok: false, error: "unauthorized" }, 401);
      if ((user.email ?? "").endsWith(`@${TG_EMAIL_DOMAIN}`)) {
        return json({ ok: false, error: "need_email" }, 400);
      }
      await restSend(
        `bt_profiles?user_id=eq.${user.id}`,
        "PATCH",
        { telegram_chat_id: null },
        "return=minimal",
      );
      return json({ ok: true });
    }

    return json({ ok: false, error: "unknown_action" }, 400);
  } catch (err) {
    console.error("telegram-auth error", err);
    return json({ ok: false, error: "server_error" }, 500);
  }
});
