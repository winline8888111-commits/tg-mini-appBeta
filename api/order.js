import { createHmac, timingSafeEqual } from "node:crypto";
import { PRODUCTS } from "../src/products.js";

const MAX_INIT_DATA_AGE_SECONDS = 24 * 60 * 60;

function getTelegramUser(initData, botToken) {
  if (typeof initData !== "string" || initData.length > 4096) {
    return null;
  }

  const params = new URLSearchParams(initData);
  const entries = [...params.entries()];
  if (new Set(entries.map(([key]) => key)).size !== entries.length) {
    return null;
  }

  const receivedHash = params.get("hash");
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
    return null;
  }

  params.delete("hash");
  const dataCheckString = [...params.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expectedHash = createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest();
  const actualHash = Buffer.from(receivedHash, "hex");

  if (
    actualHash.length !== expectedHash.length ||
    !timingSafeEqual(actualHash, expectedHash)
  ) {
    return null;
  }

  const authDate = Number(params.get("auth_date"));
  const now = Math.floor(Date.now() / 1000);
  if (
    !Number.isInteger(authDate) ||
    authDate > now + 60 ||
    now - authDate > MAX_INIT_DATA_AGE_SECONDS
  ) {
    return null;
  }

  try {
    const user = JSON.parse(params.get("user") || "null");
    return user && Number.isInteger(user.id) && typeof user.first_name === "string"
      ? user
      : null;
  } catch {
    return null;
  }
}

function cleanText(value) {
  return value.trim().replace(/[\r\n]+/g, " ");
}

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "Метод не поддерживается." });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const ownerChatId = process.env.TELEGRAM_OWNER_CHAT_ID;
  if (!botToken || !ownerChatId) {
    console.error("Telegram order endpoint is missing server environment variables.");
    return response.status(500).json({ error: "Сервис заказов временно недоступен." });
  }

  const body = request.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return response.status(400).json({ error: "Некорректные данные заказа." });
  }

  const user = getTelegramUser(body.initData, botToken);
  if (!user) {
    return response.status(401).json({ error: "Не удалось подтвердить пользователя Telegram." });
  }

  const { items, deliveryType } = body;
  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > PRODUCTS.length ||
    !["Доставка", "Самовывоз"].includes(deliveryType)
  ) {
    return response.status(400).json({ error: "Некорректный состав заказа." });
  }

  const orderItems = [];
  const seenIds = new Set();
  for (const item of items) {
    if (
      !item ||
      !Number.isInteger(item.id) ||
      !Number.isInteger(item.qty) ||
      item.qty < 1 ||
      item.qty > 50 ||
      seenIds.has(item.id)
    ) {
      return response.status(400).json({ error: "Некорректный состав заказа." });
    }

    const product = PRODUCTS.find(({ id }) => id === item.id);
    if (!product) {
      return response.status(400).json({ error: "В заказе есть неизвестный товар." });
    }

    seenIds.add(item.id);
    orderItems.push({ ...product, qty: item.qty });
  }

  if (typeof body.phone !== "string" || !body.phone.trim() || body.phone.length > 40) {
    return response.status(400).json({ error: "Укажите корректный номер телефона." });
  }

  const phone = cleanText(body.phone);
  const address =
    typeof body.address === "string" ? cleanText(body.address) : "";
  if (deliveryType === "Доставка" && (!address || address.length > 300)) {
    return response.status(400).json({ error: "Укажите корректный адрес доставки." });
  }

  const itemsText = orderItems
    .map(
      (item, index) =>
        `${index + 1}. ${item.name} × ${item.qty} шт. = ${item.price * item.qty} сом`
    )
    .join("\n");
  const clientName = cleanText(user.first_name);
  const username =
    typeof user.username === "string" && user.username
      ? ` (@${cleanText(user.username)})`
      : "";
  const totalPrice = orderItems.reduce(
    (total, item) => total + item.price * item.qty,
    0
  );
  const addressLine =
    deliveryType === "Доставка" ? `📍 Адрес: ${address}` : "🏃 Самовывоз";
  const message =
    `🔥 НОВЫЙ ЗАКАЗ!\n\n` +
    `👤 Клиент: ${clientName}${username}\n` +
    `📞 Телефон: ${phone}\n` +
    `🚚 Способ: ${deliveryType}\n` +
    `${addressLine}\n\n` +
    `🛒 Заказ:\n${itemsText}\n\n` +
    `💰 ИТОГО: ${totalPrice} сом`;

  try {
    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: ownerChatId, text: message }),
        signal: AbortSignal.timeout(10000),
      }
    );
    const telegramData = await telegramResponse.json();

    if (!telegramResponse.ok || !telegramData.ok) {
      console.error("Telegram rejected an order:", telegramData.error_code);
      return response.status(502).json({ error: "Telegram не принял заказ. Попробуйте позже." });
    }
  } catch {
    console.error("Could not send order to Telegram.");
    return response.status(502).json({ error: "Не удалось связаться с Telegram." });
  }

  return response.status(200).json({ ok: true });
}
