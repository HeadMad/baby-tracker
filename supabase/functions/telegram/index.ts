// Telegram-бот: webhook, привязка чата и каркас под бэкапы/восстановление.
// Секреты приходят из переменных окружения Edge Function:
//   TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, TELEGRAM_ADMIN_CHAT_ID, BT_SERVICE_KEY
// На этом этапе бот отвечает на /start и /id; бэкапы и restore_jobs подключим,
// когда в приложении появится авторизация владельца.

const TELEGRAM_API = "https://api.telegram.org";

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

function helpText(chatId: number, isOwner: boolean): string {
  const lines = [
    "Привет! Это бот трекера «Малыш».",
    "",
    `Ваш чат: ${chatId}`,
  ];
  if (isOwner) lines.push("Чат привязан к владельцу трекера.");
  lines.push(
    "",
    "Что уже умею:",
    "/id — показать ID этого чата",
    "/help — эта справка",
    "",
    "Бэкапы и восстановление из чата появятся после входа в аккаунт в приложении.",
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
