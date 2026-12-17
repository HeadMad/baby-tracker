// Telegram-бот: webhook, привязка чата, вход и каркас под бэкапы/восстановление.
// Секреты Edge Function: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET,
// TELEGRAM_ADMIN_CHAT_ID, BT_SERVICE_KEY.
//
// Deep-link сценарии (из приложения):
//   t.me/<bot>?start=login_<code>  — подтвердить вход на устройстве
//   t.me/<bot>?start=link_<code>   — привязать Telegram к аккаунту
// Логика кодов живёт в функции telegram-auth, здесь только подтверждение.

const TELEGRAM_API = "https://api.telegram.org";
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY =
  Deno.env.get("BT_SERVICE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function tg(token: string, method: string, payload: unknown) {
  const res = await fetch(`${TELEGRAM_API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    console.error(`telegram ${method} failed: ${res.status} ${text}`);
  }
  return res.ok;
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
  if (!res.ok) throw new Error(`rest ${path}: ${res.status}`);
  return (await res.json()) as T;
}

async function restSend(
  path: string,
  method: "POST" | "PATCH",
  body: unknown,
  prefer = "return=representation",
) {
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method,
    headers: serviceHeaders({ Prefer: prefer }),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`rest ${method} ${path}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function confirmLogin(code: string, chatId: number): Promise<string> {
  const hash = await sha256Hex(code);
  const rows = await restGet<any[]>(
    `bt_tg_codes?code_hash=eq.${hash}&kind=eq.login&select=*`,
  );
  const row = rows[0];
  if (!row || row.consumed_at || row.confirmed_at) {
    return "Ссылка входа уже использована или устарела. Откройте приложение и начните вход заново.";
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return "Ссылка входа устарела (10 минут). Нажмите «Войти через Telegram» в приложении ещё раз.";
  }
  await restSend(`bt_tg_codes?code_hash=eq.${hash}`, "PATCH", {
    chat_id: chatId,
    confirmed_at: new Date().toISOString(),
  });
  return "Готово! Вернитесь в приложение — вход выполнится автоматически.";
}

async function confirmLink(code: string, chatId: number): Promise<string> {
  const hash = await sha256Hex(code);
  const rows = await restGet<any[]>(
    `bt_tg_codes?code_hash=eq.${hash}&kind=eq.link&select=*`,
  );
  const row = rows[0];
  if (!row || row.consumed_at) {
    return "Ссылка привязки уже использована. Откройте приложение и нажмите «Привязать Telegram» ещё раз.";
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return "Ссылка привязки устарела (10 минут). Нажмите «Привязать Telegram» в приложении ещё раз.";
  }

  const owners = await restGet<{ user_id: string }[]>(
    `bt_profiles?telegram_chat_id=eq.${chatId}&select=user_id`,
  );
  if (owners[0] && owners[0].user_id !== row.user_id) {
    return "Этот Telegram уже привязан к другому аккаунту. Отвяжите его там или войдите тем аккаунтом.";
  }

  await restSend(
    "bt_profiles?on_conflict=user_id",
    "POST",
    { user_id: row.user_id, telegram_chat_id: chatId },
    "resolution=merge-duplicates,return=minimal",
  );
  await restSend(`bt_tg_codes?code_hash=eq.${hash}`, "PATCH", {
    chat_id: chatId,
    confirmed_at: new Date().toISOString(),
    consumed_at: new Date().toISOString(),
  });
  return "Telegram привязан к вашему аккаунту. Вернитесь в приложение.";
}

function helpText(chatId: number, isOwner: boolean): string {
  const lines = [
    "Привет! Это бот трекера «Малыш».",
    "",
    `Ваш чат: ${chatId}`,
  ];
  if (isOwner) lines.push("Чат привязан к владельцу трекера.");
  lines.push(
    "",
    "Что умею:",
    "/id — показать ID этого чата",
    "/help — эта справка",
    "",
    "Вход и привязка Telegram — по кнопкам в приложении.",
    "Бэкапы и восстановление из чата появятся после входа в аккаунт.",
  );
  return lines.join("\n");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: true });

  const secret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET");
  if (secret) {
    const got = req.headers.get("x-telegram-bot-api-secret-token");
    if (got !== secret) return json({ ok: false, error: "forbidden" }, 401);
  }

  const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
  if (!token) return json({ ok: false, error: "no token" }, 500);

  const adminChatId = Deno.env.get("TELEGRAM_ADMIN_CHAT_ID") ?? "";
  let update: any;
  try {
    update = await req.json();
  } catch {
    return json({ ok: true });
  }

  try {
    const msg = update?.message;
    if (msg?.chat?.id) {
      const chatId = Number(msg.chat.id);
      const text = String(msg.text ?? "").trim();
      const isOwner = String(chatId) === adminChatId;

      if (text === "/start" || text.startsWith("/start@")) {
        await tg(token, "sendMessage", {
          chat_id: chatId,
          text: helpText(chatId, isOwner),
        });
      } else if (text.startsWith("/start ")) {
        const payload = text.slice(7).trim();
        let reply = "Неизвестная команда. Наберите /help.";
        if (payload.startsWith("login_")) {
          reply = await confirmLogin(payload.slice(6), chatId);
        } else if (payload.startsWith("link_")) {
          reply = await confirmLink(payload.slice(5), chatId);
        }
        await tg(token, "sendMessage", { chat_id: chatId, text: reply });
      } else if (text === "/id" || text.startsWith("/id@")) {
        await tg(token, "sendMessage", {
          chat_id: chatId,
          text: `ID этого чата: ${chatId}`,
        });
      } else if (text === "/help" || text.startsWith("/help@")) {
        await tg(token, "sendMessage", {
          chat_id: chatId,
          text: helpText(chatId, isOwner),
        });
      } else if (text === "/backup" || text.startsWith("/backup@")) {
        await tg(token, "sendMessage", {
          chat_id: chatId,
          text: "Бэкап пока недоступен: сначала войдите в аккаунт в приложении.",
        });
      } else {
        await tg(token, "sendMessage", {
          chat_id: chatId,
          text: "Я понимаю только команды. Наберите /help.",
        });
      }
    }

    const cb = update?.callback_query;
    if (cb?.id) {
      await tg(token, "answerCallbackQuery", {
        callback_query_id: cb.id,
        text: "Восстановление из бэкапа появится после входа в аккаунт.",
        show_alert: false,
      });
    }
  } catch (err) {
    console.error("telegram update error", err);
  }

  return json({ ok: true });
});
