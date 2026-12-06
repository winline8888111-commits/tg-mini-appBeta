import { useState, useEffect } from "react";

// Переменные автоматически подтянутся из твоего .env.local и настроек Vercel
const BOT_TOKEN = import.meta.env.VITE_TELEGRAM_BOT_TOKEN;
const OWNER_CHAT_ID = import.meta.env.VITE_TELEGRAM_OWNER_CHAT_ID;

// Данные заведения (точка отправления "Откуда" для Яндекс Доставки)
const SHOP_ADDRESS = "г. Кант, ул. Ленина, 64/1а";
const SHOP_LAT = "42.890708";
const SHOP_LON = "74.851384";

const PRODUCTS = [
  { id: 1, category: "Бургеры", name: "Классик Бургер", desc: "Говяжья котлета, сыр чеддер, фирменный соус", price: 280, emoji: "🍔" },
  { id: 2, category: "Бургеры", name: "Двойной Чизбургер", desc: "Две котлеты, двойной сыр, маринованные огурчики", price: 360, emoji: "🍔" },
  { id: 3, category: "Закуски", name: "Картофель Фри", desc: "Хрустящий картофель с солью (150 г)", price: 140, emoji: "🍟" },
  { id: 4, category: "Закуски", name: "Наггетсы (6 шт.)", desc: "Куриное филе в хрустящей панировке", price: 170, emoji: "🍗" },
  { id: 5, category: "Напитки", name: "Айс Ти 0.5л", desc: "Холодный чай со вкусом персика", price: 90, emoji: "🥤" },
  { id: 6, category: "Напитки", name: "Лимонад Домашний", desc: "Освежающий цитрусовый лимонад 0.4л", price: 120, emoji: "🍹" },
];

export default function App() {
  const [selectedCategory, setSelectedCategory] = useState("Все");
  const [cart, setCart] = useState({});
  const [deliveryType, setDeliveryType] = useState("Яндекс Доставка");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("+996 ");
  const [comment, setComment] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const tg = window.Telegram?.WebApp;
  const user = tg?.initDataUnsafe?.user;
  const isDark = tg?.colorScheme === "dark";

  useEffect(() => {
    if (tg) {
      tg.ready();
      tg.expand();
    }
  }, [tg]);

  const addItem = (id) => {
    tg?.HapticFeedback?.impactOccurred("light");
    setCart((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  };

  const removeItem = (id) => {
    tg?.HapticFeedback?.impactOccurred("light");
    setCart((prev) => {
      const updated = { ...prev };
      if (updated[id] > 1) {
        updated[id] -= 1;
      } else {
        delete updated[id];
      }
      return updated;
    });
  };

  const categories = ["Все", ...new Set(PRODUCTS.map((p) => p.category))];
  const filteredProducts =
    selectedCategory === "Все"
      ? PRODUCTS
      : PRODUCTS.filter((p) => p.category === selectedCategory);

  const cartItems = Object.entries(cart).map(([id, qty]) => {
    const product = PRODUCTS.find((p) => p.id === Number(id));
    return { ...product, qty };
  });

  const totalCount = cartItems.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);

  const sendOrder = async () => {
    if (cartItems.length === 0) return;

    if (!BOT_TOKEN || !OWNER_CHAT_ID) {
      alert("Не найдены переменные VITE_TELEGRAM_BOT_TOKEN или VITE_TELEGRAM_OWNER_CHAT_ID. Проверь .env.local и настройки Vercel.");
      return;
    }

    if (!phone.trim() || phone.trim() === "+996") {
      alert("Пожалуйста, укажите номер телефона!");
      return;
    }

    const isDelivery = deliveryType !== "Самовывоз";

    if (isDelivery && !address.trim()) {
      alert("Пожалуйста, укажите улицу, дом и ориентир для доставки!");
      return;
    }

    setIsSending(true);

    const itemsText = cartItems
      .map((item, i) => `${i + 1}. ${item.name} × ${item.qty} шт. = ${item.price * item.qty} сом`)
      .join("\n");

    const clientInfo = user
      ? `${user.first_name} (@${user.username || "без юзернейма"})`
      : "Тестовый клиент";

    const addressLine = isDelivery
      ? `📍 Куда: ${address.trim()}`
      : `🏃 Самовывоз (${SHOP_ADDRESS})`;

    const commentLine = comment.trim() ? `💬 Комментарий: ${comment.trim()}\n` : "";

    const message =
      `🔥 НОВЫЙ ЗАКАЗ!\n\n` +
      `👤 Клиент: ${clientInfo}\n` +
      `📞 Телефон: ${phone.trim()}\n` +
      `🚚 Способ: ${deliveryType}\n` +
      `🏪 Откуда: ${SHOP_ADDRESS}\n` +
      `${addressLine}\n` +
      `${commentLine}\n` +
      `🛒 Заказ:\n${itemsText}\n\n` +
      `💰 ИТОГО: ${totalPrice} сом`;

    // Ссылка для менеджера: открывает Яндекс Go с заполненной точкой "Откуда" и адресом клиента "Куда"
    const encodedClientAddress = encodeURIComponent(`Кыргызстан, Кант, ${address.trim()}`);
    const managerYandexUrl =
      `https://taxi.yandex.ru/?start-lon=${SHOP_LON}&start-lat=${SHOP_LAT}` +
      `&end-text=${encodedClientAddress}&lang=ru`;

    const payload = {
      chat_id: String(OWNER_CHAT_ID).trim(),
      text: message,
    };

    // Если клиент выбрал Яндекс Доставку — прикрепляем кнопку прямо под сообщением менеджера
    if (deliveryType === "Яндекс Доставка") {
      payload.reply_markup = {
        inline_keyboard: [
          [
            {
              text: "🚕 Вызвать Яндекс Доставку",
              url: managerYandexUrl,
            },
          ],
        ],
      };
    }

    try {
      const response = await fetch(
        `https://api.telegram.org/bot${String(BOT_TOKEN).trim()}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (data.ok) {
        tg?.HapticFeedback?.notificationOccurred("success");
        setIsSuccess(true);
        setCart({});
        setTimeout(() => {
          setIsSuccess(false);
          tg?.close();
        }, 2500);
      } else {
        alert(`Ошибка Telegram (${data.error_code}): ${data.description}`);
      }
    } catch (error) {
      alert(`Ошибка сети: ${error.message}`);
    } finally {
      setIsSending(false);
    }
  };

  const bg = isDark ? "#0f172a" : "#f8fafc";
  const cardBg = isDark ? "#1e293b" : "#ffffff";
  const text = isDark ? "#f8fafc" : "#0f172a";
  const subText = isDark ? "#94a3b8" : "#64748b";
  const border = isDark ? "#334155" : "#e2e8f0";

  if (isSuccess) {
    return (
      <div style={{ minHeight: "100vh", background: bg, color: text, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: 24, textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ fontSize: 54, marginBottom: 12 }}>✅</div>
        <h2 style={{ marginBottom: 8 }}>Заказ успешно оформлен!</h2>
        <p style={{ color: subText, maxWidth: 320 }}>
          Мы уже получили вашу заявку и скоро свяжемся с вами для подтверждения.
        </p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: bg, color: text, padding: "16px 16px 40px", fontFamily: "system-ui, sans-serif", maxWidth: 520, margin: "0 auto" }}>
      <header style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 22, marginBottom: 4 }}>Привет, {user?.first_name || "Гость"}! 👋</h2>
        <p style={{ color: subText, fontSize: 14 }}>Выберите блюда из меню ниже:</p>
      </header>

      <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8, marginBottom: 16 }}>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            style={{
              padding: "8px 14px",
              borderRadius: 10,
              border: `1px solid ${selectedCategory === cat ? "#2563eb" : border}`,
              background: selectedCategory === cat ? "#2563eb" : cardBg,
              color: selectedCategory === cat ? "#fff" : text,
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      <div style={{ display: "grid", gap: 12, marginBottom: 24 }}>
        {filteredProducts.map((item) => {
          const qty = cart[item.id] || 0;
          return (
            <div
              key={item.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                padding: 14,
                background: cardBg,
                border: `1px solid ${border}`,
                borderRadius: 14,
              }}
            >
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div style={{ fontSize: 32 }}>{item.emoji}</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{item.name}</div>
                  <div style={{ color: subText, fontSize: 12, margin: "2px 0 6px" }}>{item.desc}</div>
                  <div style={{ fontWeight: 700, color: "#2563eb", fontSize: 14 }}>{item.price} сом</div>
                </div>
              </div>

              {qty === 0 ? (
                <button
                  onClick={() => addItem(item.id)}
                  style={{
                    padding: "8px 14px",
                    background: "#2563eb",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  + Взять
                </button>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8, background: isDark ? "#0f172a" : "#f1f5f9", padding: 4, borderRadius: 10 }}>
                  <button
                    onClick={() => removeItem(item.id)}
                    style={{ width: 28, height: 28, borderRadius: 8, border: "none", background: "#ef4444", color: "#fff", fontWeight: "bold", cursor: "pointer" }}
                  >
                    −
                  </button>
                  <span style={{ fontWeight: 700, minWidth: 18, textAlign: "center" }}>{qty}</span>
                  <button
                    onClick={() => addItem(item.id)}
                    style={{ width: 28, height: 28, borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontWeight: "bold", cursor: "pointer" }}
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {totalCount > 0 && (
        <div style={{ padding: 16, background: cardBg, borderRadius: 16, border: `1px solid ${border}` }}>
          <h3 style={{ marginBottom: 12, fontSize: 17 }}>
            🛒 Ваш заказ ({totalCount} шт. · {totalPrice} сом)
          </h3>

          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            {["Яндекс Доставка", "Самовывоз"].map((type) => (
              <button
                key={type}
                onClick={() => setDeliveryType(type)}
                style={{
                  flex: 1,
                  padding: "8px",
                  borderRadius: 10,
                  border: `1px solid ${deliveryType === type ? "#16a34a" : border}`,
                  background: deliveryType === type ? "#16a34a" : cardBg,
                  color: deliveryType === type ? "#fff" : text,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {type}
              </button>
            ))}
          </div>

          {deliveryType === "Яндекс Доставка" && (
            <input
              type="text"
              placeholder="Улица, дом, ориентир"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              style={{
                width: "100%",
                boxSizing: "border-box",
                marginBottom: 10,
                padding: 10,
                borderRadius: 8,
                border: `1px solid ${border}`,
                background: isDark ? "#0f172a" : "#fff",
                color: text,
              }}
            />
          )}

          <input
            type="tel"
            placeholder="Номер телефона"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              marginBottom: 10,
              padding: 10,
              borderRadius: 8,
              border: `1px solid ${border}`,
              background: isDark ? "#0f172a" : "#fff",
              color: text,
            }}
          />

          <input
            type="text"
            placeholder="Комментарий к заказу"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              marginBottom: 10,
              padding: 10,
              borderRadius: 8,
              border: `1px solid ${border}`,
              background: isDark ? "#0f172a" : "#fff",
              color: text,
            }}
          />

          <button
            type="button"
            onClick={sendOrder}
            disabled={isSending}
            style={{
              width: "100%",
              padding: 12,
              borderRadius: 10,
              border: "none",
              background: isSending ? "#94a3b8" : "#16a34a",
              color: "#fff",
              fontWeight: 700,
              cursor: isSending ? "not-allowed" : "pointer",
            }}
          >
            {isSending ? "Отправка..." : `Оформить заказ (${totalPrice} сом)`}
          </button>
        </div>
      )}
    </div>
  );
}