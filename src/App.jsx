import { useState, useEffect } from "react";

// Сюда вставь токен от @BotFather и свой Telegram ID (узнать можно у бота @userinfobot)
const BOT_TOKEN = import.meta.env.VITE_TELEGRAM_BOT_TOKEN;
const OWNER_CHAT_ID = import.meta.env.VITE_TELEGRAM_OWNER_CHAT_ID;

const PRODUCTS = [
  { id: 1, name: "Классик Бургер", price: 280 },
  { id: 2, name: "Двойной Чизбургер", price: 360 },
  { id: 3, name: "Картофель Фри", price: 140 },
  { id: 4, name: "Айс Ти 0.5л", price: 90 },
];

export default function App() {
  const [cart, setCart] = useState([]);
  const [phone, setPhone] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Получаем объект Telegram WebApp
  const tg = window.Telegram?.WebApp;
  const user = tg?.initDataUnsafe?.user;

  useEffect(() => {
    if (tg) {
      tg.ready(); // Сообщаем Telegram, что приложение готово
      tg.expand(); // Разворачиваем на весь экран телефона
    }
  }, [tg]);

  const addToCart = (product) => {
    setCart((prev) => [...prev, product]);
  };

  const totalPrice = cart.reduce((sum, item) => sum + item.price, 0);

  // Отправка заказа владельцу бизнеса через fetch
  const sendOrder = async () => {
    if (cart.length === 0 || !phone.trim()) return;
    setIsSending(true);

    const itemsText = cart.map((item, i) => `${i + 1}. ${item.name} — ${item.price} сом`).join("\n");
    const clientInfo = user
      ? `${user.first_name} (@${user.username || "нет юзернейма"})`
      : "Тестовый клиент из браузера";

    const message = `🔥 Новый заказ из Mini App!\n\n👤 Клиент: ${clientInfo}\n📞 Телефон: ${phone}\n\n🛒 Состав заказа:\n${itemsText}\n\n💰 Итого: ${totalPrice} сом`;

    try {
      const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: OWNER_CHAT_ID,
          text: message,
        }),
      });

      const data = await response.json();

      if (data.ok) {
        setIsSuccess(true);
        setCart([]);
        setTimeout(() => tg?.close(), 2000);
      } else {
        alert(`Ошибка Telegram: ${data.description}`);
      }
      }
  catch (error) {
    alert("Ошибка отправки. Проверь токен или интернет.");
  } finally {
    setIsSending(false);
  }
  };

  if (isSuccess) {
    return (
      <div style={{ padding: 24, textAlign: "center", fontFamily: "sans-serif" }}>
        <h2>✅ Заказ принят!</h2>
        <p>Менеджер свяжется с вами в ближайшее время.</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 16, fontFamily: "sans-serif", maxWidth: 480, margin: "0 auto" }}>
      <h2>Привет, {user?.first_name || "Гость"}! 👋</h2>
      <p style={{ color: "#666", marginBottom: 16 }}>Выберите позиции для заказа:</p>

      <div style={{ display: "grid", gap: 10, marginBottom: 20 }}>
        {PRODUCTS.map((item) => (
          <div
            key={item.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: 12,
              border: "1px solid #ddd",
              borderRadius: 10,
            }}
          >
            <div>
              <strong>{item.name}</strong>
              <div style={{ color: "#555", fontSize: 14 }}>{item.price} сом</div>
            </div>
            <button
              onClick={() => addToCart(item)}
              style={{
                padding: "8px 14px",
                background: "#2563eb",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                cursor: "pointer",
              }}
            >
              + В корзину
            </button>
          </div>
        ))}
      </div>

      {cart.length > 0 && (
        <div style={{ padding: 14, background: "#f8fafc", borderRadius: 12, border: "1px solid #cbd5e1" }}>
          <h3>🛒 В корзине: {cart.length} шт. на {totalPrice} сом</h3>
          <input
            type="tel"
            placeholder="Ваш номер (0500...)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            style={{
              width: "100%",
              padding: 10,
              margin: "10px 0",
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              boxSizing: "border-box",
            }}
          />
          <button
            onClick={sendOrder}
            disabled={isSending}
            style={{
              width: "100%",
              padding: 12,
              background: "#16a34a",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            {isSending ? "Отправка..." : `Оформить заказ (${totalPrice} сом)`}
          </button>
        </div>
      )}
    </div>
  );
}
