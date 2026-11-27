import { useEffect, useState } from 'react';
import { adminApi } from '../api.js';
import {
  FREQUENCY_LABELS,
  ORDER_STATUS,
  SUBSCRIPTION_STATUS,
  formatDate,
  formatDateTime,
  money,
  statusMeta,
} from '../lib/format.js';

const TABS = [
  { id: 'resumen', label: 'Resumen' },
  { id: 'pedidos', label: 'Pedidos' },
  { id: 'suscripciones', label: 'Suscripciones' },
  { id: 'productos', label: 'Productos' },
];

const EMPTY_PRODUCT = {
  name: '',
  description: '',
  category: '',
  unit: '1 kg',
  emoji: '🍽️',
  price: '',
  stock: '0',
  imageUrl: '',
};

export default function Admin() {
  const [tab, setTab] = useState('resumen');
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [showProductForm, setShowProductForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [savingProduct, setSavingProduct] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([
      adminApi.stats(),
      adminApi.orders(),
      adminApi.subscriptions(),
      adminApi.products(),
    ])
      .then(([statsData, ordersData, subscriptionsData, productsData]) => {
        if (!active) return;
        setStats(statsData.stats);
        setOrders(ordersData.orders);
        setSubscriptions(subscriptionsData.subscriptions);
        setProducts(productsData.products);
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

  const refreshStats = async () => {
    try {
      const data = await adminApi.stats();
      setStats(data.stats);
    } catch {
      /* silencioso: el resumen se actualiza en el siguiente ingreso */
    }
  };

  const changeOrderStatus = async (order, status) => {
    setError('');
    setBusyId(order.id);

    try {
      const data = await adminApi.updateOrder(order.id, status);
      setOrders((current) => current.map((item) => (item.id === order.id ? data.order : item)));
      setNotice(`Pedido ${order.orderNumber} → ${statusMeta(status).label}`);
      refreshStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const changeSubscriptionStatus = async (subscription, status) => {
    setError('');
    setBusyId(subscription.id);

    try {
      const data = await adminApi.updateSubscription(subscription.id, { status });
      setSubscriptions((current) =>
        current.map((item) => (item.id === subscription.id ? data.subscription : item))
      );
      setNotice('Suscripción actualizada.');
      refreshStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const openNewProduct = () => {
    setEditingId(null);
    setProductForm(EMPTY_PRODUCT);
    setShowProductForm(true);
    setError('');
  };

  const openEditProduct = (product) => {
    setEditingId(product.id);
    setProductForm({
      name: product.name,
      description: product.description,
      category: product.category,
      unit: product.unit,
      emoji: product.emoji,
      price: (product.priceCents / 100).toFixed(2),
      stock: String(product.stock),
      imageUrl: product.imageUrl || '',
    });
    setShowProductForm(true);
    setError('');
  };

  const handleProductSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const priceCents = Math.round(
      Number(String(productForm.price).replace(',', '.')) * 100
    );

    if (!Number.isFinite(priceCents) || priceCents < 0) {
      setError('El precio debe ser un número válido en bolivianos.');
      return;
    }

    const payload = {
      name: productForm.name.trim(),
      description: productForm.description.trim(),
      category: productForm.category.trim(),
      unit: productForm.unit.trim(),
      emoji: productForm.emoji.trim() || '🍽️',
      priceCents,
      stock: Number(productForm.stock) || 0,
      imageUrl: productForm.imageUrl.trim(),
    };

    setSavingProduct(true);

    try {
      const data = editingId
        ? await adminApi.updateProduct(editingId, payload)
        : await adminApi.createProduct(payload);

      setProducts((current) => {
        if (editingId) {
          return current.map((item) => (item.id === data.product.id ? data.product : item));
        }
        return [data.product, ...current];
      });

      setNotice(editingId ? 'Producto actualizado.' : 'Producto creado.');
      setShowProductForm(false);
      setEditingId(null);
      setProductForm(EMPTY_PRODUCT);
      refreshStats();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProduct(false);
    }
  };

  const toggleProduct = async (product) => {
    setError('');

    try {
      const data = await adminApi.updateProduct(product.id, { isActive: !product.isActive });
      setProducts((current) => current.map((item) => (item.id === product.id ? data.product : item)));
      setNotice(data.product.isActive ? 'Producto reactivado.' : 'Producto desactivado.');
      refreshStats();
    } catch (err) {
      setError(err.message);
    }
  };

  const statsCards = [
    { label: 'Ingresos (sin cancelados)', value: stats ? money(stats.revenueCents) : '—', tone: 'brand' },
    { label: 'Pedidos totales', value: stats?.ordersTotal ?? '—' },
    { label: 'Pedidos pendientes', value: stats?.ordersPending ?? '—', tone: 'warn' },
    { label: 'Clientes registrados', value: stats?.customersTotal ?? '—' },
    { label: 'Suscripciones activas', value: stats?.subscriptionsActive ?? '—', tone: 'success' },
    { label: 'Productos activos', value: stats?.productsActive ?? '—' },
  ];

  return (
    <div className="page">
      <div className="container">
        <header className="page-head">
          <div>
            <span className="eyebrow">Panel interno</span>
            <h1 className="page-title">Administración DeliFood</h1>
            <p className="page-sub">Gestiona pedidos, suscripciones y el catálogo en un solo lugar.</p>
          </div>
        </header>

        {notice && (
          <div className="alert alert-success alert-row">
            <span>{notice}</span>
            <button type="button" className="alert-close" onClick={() => setNotice('')} aria-label="Cerrar">
              ×
            </button>
          </div>
        )}
        {error && <p className="alert alert-error">{error}</p>}

        <div className="tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`tab${tab === item.id ? ' active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading && <p className="loading">Cargando panel…</p>}

        {!loading && tab === 'resumen' && (
          <section className="admin-stats">
            {statsCards.map((card) => (
              <article className={`stat-card${card.tone ? ` stat-card--${card.tone}` : ''}`} key={card.label}>
                <span className="stat-card-label">{card.label}</span>
                <strong className="stat-card-value">{card.value}</strong>
              </article>
            ))}
          </section>
        )}

        {!loading && tab === 'pedidos' && (
          <section className="table-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th>Cliente</th>
                    <th>Entrega</th>
                    <th>Total</th>
                    <th>Estado</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.orderNumber}</strong>
                        <small className="cell-sub">{formatDateTime(order.createdAt)}</small>
                      </td>
                      <td>
                        {order.customerName}
                        <small className="cell-sub">{order.customerEmail}</small>
                      </td>
                      <td>
                        {formatDate(order.deliveryDate)}
                        <small className="cell-sub">{order.deliverySlot || '—'}</small>
                      </td>
                      <td>{money(order.totalCents)}</td>
                      <td>
                        <select
                          className="select select-sm"
                          value={order.status}
                          disabled={busyId === order.id}
                          onChange={(event) => changeOrderStatus(order, event.target.value)}
                        >
                          {Object.entries(ORDER_STATUS).map(([value, meta]) => (
                            <option key={value} value={value}>{meta.label}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setExpanded(expanded === order.id ? null : order.id)}
                        >
                          {expanded === order.id ? 'Ocultar' : 'Detalle'}
                        </button>
                      </td>
                    </tr>
                  ))}

                  {orders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="cell-empty">Todavía no hay pedidos registrados.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {expanded && (() => {
              const order = orders.find((item) => item.id === expanded);
              if (!order) return null;

              return (
                <div className="order-detail">
                  <h3>Pedido {order.orderNumber}</h3>
                  <ul className="order-items">
                    {order.items.map((item, index) => (
                      <li key={`${order.id}-${index}`}>
                        <span>{item.quantity} × {item.productName}</span>
                        <span>{money(item.lineTotalCents)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="muted">Dirección: {order.deliveryAddress}</p>
                  {order.notes && <p className="muted">Notas: {order.notes}</p>}
                  <p className="muted">
                    Envío: {order.deliveryFeeCents === 0 ? 'Gratis' : money(order.deliveryFeeCents)} ·
                    Subtotal: {money(order.subtotalCents)}
                  </p>
                </div>
              );
            })()}
          </section>
        )}

        {!loading && tab === 'suscripciones' && (
          <section className="table-card">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Plan</th>
                    <th>Frecuencia</th>
                    <th>Próxima entrega</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.map((subscription) => (
                    <tr key={subscription.id}>
                      <td>
                        {subscription.ownerName}
                        <small className="cell-sub">{subscription.ownerEmail}</small>
                      </td>
                      <td>
                        {subscription.planName}
                        <small className="cell-sub">{money(subscription.priceCents)} / mes</small>
                      </td>
                      <td>{FREQUENCY_LABELS[subscription.frequency] || subscription.frequency}</td>
                      <td>{formatDate(subscription.nextDelivery)}</td>
                      <td>
                        <select
                          className="select select-sm"
                          value={subscription.status}
                          disabled={busyId === subscription.id}
                          onChange={(event) => changeSubscriptionStatus(subscription, event.target.value)}
                        >
                          {Object.entries(SUBSCRIPTION_STATUS).map(([value, meta]) => (
                            <option key={value} value={value}>{meta.label}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}

                  {subscriptions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="cell-empty">Todavía no hay suscripciones.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {!loading && tab === 'productos' && (
          <section className="stack">
            <div className="admin-toolbar">
              <p className="muted">{products.length} productos en el catálogo</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={openNewProduct}>
                + Nuevo producto
              </button>
            </div>

            {showProductForm && (
              <form className="card form" onSubmit={handleProductSubmit}>
                <div className="card-body">
                  <h2 className="form-title">
                    {editingId ? 'Editar producto' : 'Nuevo producto'}
                  </h2>

                  <div className="form-grid">
                    <div className="field">
                      <label className="field-label" htmlFor="p-name">Nombre</label>
                      <input
                        id="p-name"
                        className="input"
                        value={productForm.name}
                        onChange={(event) => setProductForm((c) => ({ ...c, name: event.target.value }))}
                        required
                        minLength={3}
                      />
                    </div>

                    <div className="field">
                      <label className="field-label" htmlFor="p-category">Categoría</label>
                      <input
                        id="p-category"
                        className="input"
                        value={productForm.category}
                        onChange={(event) => setProductForm((c) => ({ ...c, category: event.target.value }))}
                        placeholder="Carnes, Verduras, Despensa…"
                        required
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="p-description">Descripción</label>
                    <input
                      id="p-description"
                      className="input"
                      value={productForm.description}
                      onChange={(event) => setProductForm((c) => ({ ...c, description: event.target.value }))}
                    />
                  </div>

                  <div className="form-grid form-grid--3">
                    <div className="field">
                      <label className="field-label" htmlFor="p-price">Precio (Bs)</label>
                      <input
                        id="p-price"
                        className="input"
                        inputMode="decimal"
                        value={productForm.price}
                        onChange={(event) => setProductForm((c) => ({ ...c, price: event.target.value }))}
                        placeholder="32.00"
                        required
                      />
                    </div>

                    <div className="field">
                      <label className="field-label" htmlFor="p-unit">Unidad</label>
                      <input
                        id="p-unit"
                        className="input"
                        value={productForm.unit}
                        onChange={(event) => setProductForm((c) => ({ ...c, unit: event.target.value }))}
                      />
                    </div>

                    <div className="field">
                      <label className="field-label" htmlFor="p-stock">Stock</label>
                      <input
                        id="p-stock"
                        className="input"
                        inputMode="numeric"
                        value={productForm.stock}
                        onChange={(event) => setProductForm((c) => ({ ...c, stock: event.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="form-grid form-grid--3">
                    <div className="field">
                      <label className="field-label" htmlFor="p-emoji">Emoji</label>
                      <input
                        id="p-emoji"
                        className="input"
                        value={productForm.emoji}
                        onChange={(event) => setProductForm((c) => ({ ...c, emoji: event.target.value }))}
                        maxLength={4}
                      />
                    </div>

                    <div className="field field--wide">
                      <label className="field-label" htmlFor="p-image">Imagen (URL, opcional)</label>
                      <input
                        id="p-image"
                        className="input"
                        value={productForm.imageUrl}
                        onChange={(event) => setProductForm((c) => ({ ...c, imageUrl: event.target.value }))}
                        placeholder="https://…"
                      />
                    </div>
                  </div>

                  <div className="form-actions">
                    <button type="submit" className="btn btn-primary" disabled={savingProduct}>
                      {savingProduct ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Crear producto'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        setShowProductForm(false);
                        setEditingId(null);
                        setProductForm(EMPTY_PRODUCT);
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="table-card">
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Categoría</th>
                      <th>Precio</th>
                      <th>Stock</th>
                      <th>Estado</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr key={product.id}>
                        <td>
                          <span className="cell-emoji" aria-hidden="true">{product.emoji}</span>
                          {product.name}
                          <small className="cell-sub">por {product.unit}</small>
                        </td>
                        <td>{product.category}</td>
                        <td>{money(product.priceCents)}</td>
                        <td>{product.stock}</td>
                        <td>
                          <span className={`badge badge-${product.isActive ? 'success' : 'neutral'}`}>
                            {product.isActive ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td className="cell-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => openEditProduct(product)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${product.isActive ? 'btn-ghost link-danger' : 'btn-outline'}`}
                            onClick={() => toggleProduct(product)}
                          >
                            {product.isActive ? 'Desactivar' : 'Reactivar'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
