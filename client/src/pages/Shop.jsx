import { useEffect, useMemo, useState } from 'react';
import { catalogApi } from '../api.js';
import ProductCard from '../components/ProductCard.jsx';

export default function Shop() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([catalogApi.products(), catalogApi.categories()])
      .then(([productsData, categoriesData]) => {
        if (!active) return;
        setProducts(productsData.products);
        setCategories(categoriesData.categories);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchCategory = !category || product.category === category;
      const matchTerm =
        !term ||
        product.name.toLowerCase().includes(term) ||
        product.description.toLowerCase().includes(term);
      return matchCategory && matchTerm;
    });
  }, [products, category, search]);

  return (
    <div className="page">
      <div className="container">
        <header className="page-head">
          <div>
            <span className="eyebrow">Alimentos para la semana · La Paz y El Alto</span>
            <h1 className="page-title">Del mercado a tu mesa</h1>
            <p className="page-sub">
              Precios por unidad, con entrega a domicilio en 24 horas. Arma tu pedido y paga al
              recibirlo.
            </p>
          </div>
        </header>

        <div className="shop-toolbar">
          <div className="chips" role="tablist" aria-label="Filtrar por categoría">
            <button
              type="button"
              className={`chip${category === '' ? ' active' : ''}`}
              onClick={() => setCategory('')}
            >
              Todos
            </button>
            {categories.map((item) => (
              <button
                key={item.name}
                type="button"
                className={`chip${category === item.name ? ' active' : ''}`}
                onClick={() => setCategory(item.name)}
              >
                {item.name}
                <span className="chip-count">{item.total}</span>
              </button>
            ))}
          </div>

          <input
            className="input search-input"
            type="search"
            placeholder="Buscar producto…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Buscar producto"
          />
        </div>

        {loading && <p className="loading">Cargando productos…</p>}
        {error && <p className="alert alert-error">{error}</p>}
        {!loading && !error && (
          <p className="shop-result-count" aria-live="polite">
            {visible.length === 1 ? '1 producto' : `${visible.length} productos`} en el catálogo
          </p>
        )}

        {!loading && !error && visible.length === 0 && (
          <div className="empty-state">
            <p className="empty-icon" aria-hidden="true">🔍</p>
            <h3>No encontramos productos con ese filtro</h3>
            <p>Prueba con otra categoría o limpia la búsqueda.</p>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setCategory('');
                setSearch('');
              }}
            >
              Limpiar filtros
            </button>
          </div>
        )}

        <div className="product-grid">
          {visible.map((product) => (
            <ProductCard product={product} key={product.id} />
          ))}
        </div>
      </div>
    </div>
  );
}
