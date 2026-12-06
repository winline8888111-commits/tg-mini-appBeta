import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import CatalogPage from './pages/CatalogPage';
import AdminPage from './pages/AdminPage';

function App() {
  // 1. Создаем стейт (память) для хранения массива товаров. Изначально он пустой []
  const [products, setProducts] = useState([]);

  // 2. ТРЕБОВАНИЕ ЭКЗАМЕНА: Использование useEffect и Fetch API
  useEffect(() => {
    // Делаем GET-запрос к вашей базе данных MockAPI
    fetch('https://6ade3f744e88f1bba4a50df6.mockapi.io/products/products')
      .then(response => response.json()) // Переводим ответ сервера в понятный JS-формат (JSON)
      .then(data => {
        setProducts(data); // Сохраняем полученные товары в наш стейт products
        console.log("Товары успешно загружены из API:", data);
      })
      .catch(error => console.error("Ошибка при получении данных:", error));
  }, []); // Пустые скобки означают, что запрос сработает ровно 1 раз при открытии сайта

  return (
    <Router>
      <div style={{ backgroundColor: '#111', color: '#fff', minHeight: '100vh', fontFamily: 'sans-serif' }}>
        
        {/* Хедер в стиле Nike */}
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 40px', borderBottom: '1px solid #222' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', letterSpacing: '2px' }}>PULSE.</div>
          <nav style={{ display: 'flex', gap: '30px' }}>
            <Link to="/" style={{ color: '#fff', textDecoration: 'none', fontWeight: '500' }}>Каталог</Link>
            <Link to="/admin" style={{ color: '#ff4d4d', textDecoration: 'none', fontWeight: 'bold' }}>Админка</Link>
          </nav>
        </header>

        {/* Переключатель страниц */}
        <Routes>
          {/* Передаем наш стейт с товарами (products) на главную страницу через пропсы */}
          <Route path="/" element={<CatalogPage products={products} />} />
          
          {/* В админку передаем и товары, и функцию их обновления setProducts */}
          <Route path="/admin" element={<AdminPage products={products} setProducts={setProducts} />} />
        </Routes>

      </div>
    </Router>
  );
}

export default App;