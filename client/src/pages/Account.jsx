import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi, catalogApi, ordersApi, subscriptionsApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import {
  FREQUENCY_LABELS,
  formatDate,
  formatDateTime,
  money,
  statusMeta,
  subscriptionStatusMeta,
} from '../lib/format.js';

const TABS = [
  { id: 'orders', label: 'Mis pedidos' },
  { id: 'subscriptions', label: 'Mis suscripciones' },
  { id: 'profile', label: 'Mis datos' },
];

export default function Account() {
  const { user, updateProfile } = useAuth();
  const { add } = useCart();

  const [tab, setTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });
  const [saving, setSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirm: '',
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([ordersApi.mine(), subscriptionsApi.mine(), catalogApi.products()])
      .then(([ordersData, subscriptionsData, productsData]) => {
        if (!active) return;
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

  const repeatOrder = (order) => {
    let added = 0;

    order.items.forEach((item) => {
      const product = products.find((candidate) => candidate.id === item.productId);
      if (product) {
        add(product, item.quantity);
        added += 1;
      }
    });

    setNotice(
      added > 0
        ? `Agregamos ${added} producto(s) del pedido ${order.orderNumber} a tu carrito.`
        : 'Los productos de ese pedido ya no están disponibles.'
    );
  };

  const changeSubscription = async (id, status) => {
    setError('');

    try {
      const data = await subscriptionsApi.update(id, { status });
      setSubscriptions((current) =>
        current.map((item) => (item.id === data.subscription.id ? data.subscription : item))
      );
      setNotice('Actualizamos tu suscripción.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleProfile = async (event) => {
    event.preventDefault();
    setProfileError('');
    setProfileMessage('');
    setSaving(true);

    try {
      await updateProfile({
        fullName: profile.fullName.trim(),
        phone: profile.phone.trim(),
        address: profile.address.trim(),
      });
      setProfileMessage('Datos actualizados.');
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const activeSubscriptions = subscriptions.filter((item) => item.status === 'activa').length;

  const handlePassword = async (event) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordMessage('');

    if (passwordForm.newPassword.length < 8) {
      setPasswordError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirm) {
      setPasswordError('Las contraseñas nuevas no coinciden.');
      return;
    }

    setPasswordSaving(true);

    try {
      await authApi.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordMessage('Contraseña actualizada.');
      setPasswordForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="container">
        <header className="page-head">
          <div>
            <span className="eyebrow">Mi cuenta</span>
            <h1 className="page-title">Hola, {user?.fullName?.split(' ')[0] || 'vecino'}</h1>
            <p className="page-sub">
              {orders.length} pedido(s) · {activeSubscriptions} suscripción(es) activas
            </p>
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

        {loading && <p className="loading">Cargando tu información…</p>}

        {!loading && tab === 'orders' && (
          <section className="stack">
            {orders.length === 0 && (
              <div className="empty-state">
                <p className="empty-icon" aria-hidden="true">🧾</p>
                <h3>Todavía no tienes pedidos</h3>
                <p>Cuando hagas tu primera compra aparecerá aquí con su estado de entrega.</p>
                <Link to="/tienda" className="btn btn-primary">Ir a la tienda</Link>
              </div>
            )}

            {orders.map((order) => {
              const meta = statusMeta(order.status);

              return (
                <article className="order-card" key={order.id}>
                  <header className="order-head">
                    <div>
                      <strong>{order.orderNumber}</strong>
                      <small>{formatDateTime(order.createdAt)}</small>
                    </div>
                    <span className={`badge badge-${meta.tone}`}>{meta.label}</span>
                  </header>

                  <ul className="order-items">
                    {order.items.map((item, index) => (
                      <li key={`${order.id}-${index}`}>
                        <span>{item.quantity} × {item.productName}</span>
                        <span>{money(item.lineTotalCents)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="order-foot">
                    <div>
                      <p className="muted">
                        Entrega: {formatDate(order.deliveryDate)} · {order.deliverySlot || 'sin franja'}
                      </p>
                      <p className="muted">{order.deliveryAddress}</p>
                    </div>
                    <div className="order-total">
                      <small>Total</small>
                      <strong>{money(order.totalCents)}</strong>
                    </div>
                  </div>

                  <div className="order-actions">
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => repeatOrder(order)}>
                      Repetir pedido
                    </button>
                    <Link to={`/pedido/${order.id}`} className="btn btn-ghost btn-sm">Ver detalle</Link>
                    <Link to="/carrito" className="btn btn-ghost btn-sm">Ver carrito</Link>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {!loading && tab === 'subscriptions' && (
          <section className="stack">
            {subscriptions.length === 0 && (
              <div className="empty-state">
                <p className="empty-icon" aria-hidden="true">📦</p>
                <h3>Sin suscripciones por ahora</h3>
                <p>Una caja semanal te ahorra tiempo: nosotros hacemos el mercado por ti.</p>
                <Link to="/suscripcion" className="btn btn-primary">Ver planes</Link>
              </div>
            )}

            {subscriptions.map((subscription) => {
              const meta = subscriptionStatusMeta(subscription.status);

              return (
                <article className="order-card" key={subscription.id}>
                  <header className="order-head">
                    <div>
                      <strong>Plan {subscription.planName}</strong>
                      <small>{FREQUENCY_LABELS[subscription.frequency] || subscription.frequency}</small>
                    </div>
                    <span className={`badge badge-${meta.tone}`}>{meta.label}</span>
                  </header>

                  <div className="order-foot">
                    <div>
                      <p className="muted">Próxima entrega: {formatDate(subscription.nextDelivery)}</p>
                      <p className="muted">{subscription.deliveryAddress}</p>
                    </div>
                    <div className="order-total">
                      <small>Mensual</small>
                      <strong>{money(subscription.priceCents)}</strong>
                    </div>
                  </div>

                  {subscription.status !== 'cancelada' && (
                    <div className="order-actions">
                      {subscription.status === 'activa' ? (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => changeSubscription(subscription.id, 'pausada')}
                        >
                          Pausar
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => changeSubscription(subscription.id, 'activa')}
                        >
                          Reactivar
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm link-danger"
                        onClick={() => changeSubscription(subscription.id, 'cancelada')}
                      >
                        Cancelar suscripción
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {!loading && tab === 'profile' && (
          <section className="card">
            <div className="card-body">
              <form className="form" onSubmit={handleProfile}>
                <div className="field">
                  <label className="field-label" htmlFor="fullName">Nombre completo</label>
                  <input
                    id="fullName"
                    className="input"
                    value={profile.fullName}
                    onChange={(event) => setProfile((c) => ({ ...c, fullName: event.target.value }))}
                    required
                  />
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="email">Correo electrónico</label>
                    <input id="email" className="input" value={user?.email || ''} disabled />
                    <p className="field-hint">El correo no se puede cambiar.</p>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="phone">Teléfono / WhatsApp</label>
                    <input
                      id="phone"
                      className="input"
                      value={profile.phone}
                      onChange={(event) => setProfile((c) => ({ ...c, phone: event.target.value }))}
                      placeholder="+591 700 00000"
                    />
                  </div>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="address">Dirección de entrega</label>
                  <input
                    id="address"
                    className="input"
                    value={profile.address}
                    onChange={(event) => setProfile((c) => ({ ...c, address: event.target.value }))}
                    placeholder="Calle, número, zona"
                  />
                  <p className="field-hint">La usamos por defecto al generar tus pedidos.</p>
                </div>

                {profileMessage && <p className="alert alert-success">{profileMessage}</p>}
                {profileError && <p className="alert alert-error">{profileError}</p>}

                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando…' : 'Guardar cambios'}
                </button>
              </form>
            </div>
          </section>
        )}

        {!loading && tab === 'profile' && (
          <section className="card card--spaced">
            <div className="card-body">
              <h2 className="form-title">Cambiar contraseña</h2>

              <form className="form" onSubmit={handlePassword}>
                <div className="field">
                  <label className="field-label" htmlFor="currentPassword">Contraseña actual</label>
                  <input
                    id="currentPassword"
                    className="input"
                    type="password"
                    autoComplete="current-password"
                    value={passwordForm.currentPassword}
                    onChange={(event) =>
                      setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }))
                    }
                    required
                  />
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label className="field-label" htmlFor="newPassword">Nueva contraseña</label>
                    <input
                      id="newPassword"
                      className="input"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      value={passwordForm.newPassword}
                      onChange={(event) =>
                        setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))
                      }
                      required
                    />
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="confirmPassword">Repetir nueva contraseña</label>
                    <input
                      id="confirmPassword"
                      className="input"
                      type="password"
                      autoComplete="new-password"
                      value={passwordForm.confirm}
                      onChange={(event) =>
                        setPasswordForm((current) => ({ ...current, confirm: event.target.value }))
                      }
                      required
                    />
                  </div>
                </div>

                {passwordMessage && <p className="alert alert-success">{passwordMessage}</p>}
                {passwordError && <p className="alert alert-error">{passwordError}</p>}

                <button type="submit" className="btn btn-outline" disabled={passwordSaving}>
                  {passwordSaving ? 'Actualizando…' : 'Actualizar contraseña'}
                </button>
              </form>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
