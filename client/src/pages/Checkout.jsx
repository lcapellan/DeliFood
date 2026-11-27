import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getStoreConfig, ordersApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { addDaysISO, money, todayISO } from '../lib/format.js';

const PAYMENT_OPTIONS = [
  { value: 'efectivo', label: 'Efectivo al recibir', hint: 'Paga en la puerta cuando llegue tu pedido.' },
  { value: 'transferencia', label: 'Transferencia bancaria', hint: 'Te enviamos los datos por WhatsApp.' },
  { value: 'qr', label: 'QR Simple', hint: 'Escanea el código al momento de la entrega.' },
];

export default function Checkout() {
  const { user } = useAuth();
  const { items, subtotalCents, clear } = useCart();
  const navigate = useNavigate();

  const [config, setConfig] = useState(null);
  const [form, setForm] = useState({
    deliveryAddress: user?.address || '',
    deliveryDate: addDaysISO(1),
    deliverySlot: '09:00 - 12:00',
    paymentMethod: 'efectivo',
    notes: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    getStoreConfig().then((data) => {
      if (!active) return;
      setConfig(data);
      setForm((current) => ({
        ...current,
        deliverySlot: current.deliverySlot || data.deliverySlots?.[0] || '09:00 - 12:00',
      }));
    });
    return () => {
      active = false;
    };
  }, []);

  const freeFrom = config?.freeDeliveryFromCents ?? 20000;
  const deliveryFee = config
    ? subtotalCents >= freeFrom
      ? 0
      : config.deliveryFeeCents
    : null;
  const total = deliveryFee === null ? null : subtotalCents + deliveryFee;
  const slots = config?.deliverySlots ?? ['09:00 - 12:00', '15:00 - 18:00', '18:00 - 21:00'];

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (items.length === 0) {
      setError('Tu carrito está vacío.');
      return;
    }
    if (form.deliveryAddress.trim().length < 8) {
      setError('Escribe una dirección completa (calle, número y referencia).');
      return;
    }

    setSubmitting(true);

    try {
      const data = await ordersApi.create({
        items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        deliveryAddress: form.deliveryAddress.trim(),
        deliveryDate: form.deliveryDate,
        deliverySlot: form.deliverySlot,
        paymentMethod: form.paymentMethod,
        notes: form.notes.trim() || undefined,
      });

      clear();
      navigate(`/pedido/${data.order.id}?nuevo=1`, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="page">
        <div className="container">
          <div className="empty-state">
            <p className="empty-icon" aria-hidden="true">🧺</p>
            <h2>No hay nada para confirmar</h2>
            <p>Tu carrito está vacío. Agrega productos antes de pasar al checkout.</p>
            <Link to="/tienda" className="btn btn-primary">Ir a la tienda</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container">
        <header className="page-head">
          <div>
            <span className="eyebrow">Paso 2 de 2</span>
            <h1 className="page-title">Confirmar pedido</h1>
            <p className="page-sub">Revisa los datos de entrega y elige cómo prefieres pagar.</p>
          </div>
        </header>

        <div className="checkout-layout">
          <form className="form card" onSubmit={handleSubmit}>
            <div className="card-body">
              <h2 className="form-title">Datos de entrega</h2>

              <div className="field">
                <label className="field-label" htmlFor="address">Dirección</label>
                <textarea
                  id="address"
                  className="textarea"
                  rows={2}
                  value={form.deliveryAddress}
                  onChange={update('deliveryAddress')}
                  placeholder="Calle, número, zona y referencia"
                  required
                />
                <p className="field-hint">Ejemplo: Calle 21 de Calacoto 456, edificio Torres, piso 3.</p>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label className="field-label" htmlFor="date">Fecha de entrega</label>
                  <input
                    id="date"
                    className="input"
                    type="date"
                    min={todayISO()}
                    value={form.deliveryDate}
                    onChange={update('deliveryDate')}
                    required
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="slot">Franja horaria</label>
                  <select id="slot" className="select" value={form.deliverySlot} onChange={update('deliverySlot')}>
                    {slots.map((slot) => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="notes">Notas para el repartidor (opcional)</label>
                <textarea
                  id="notes"
                  className="textarea"
                  rows={2}
                  maxLength={400}
                  value={form.notes}
                  onChange={update('notes')}
                  placeholder="Timbre, nombre del edificio, indicaciones de acceso…"
                />
              </div>

              <h2 className="form-title">Método de pago</h2>

              <div className="payment-options">
                {PAYMENT_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`payment-option${form.paymentMethod === option.value ? ' selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={option.value}
                      checked={form.paymentMethod === option.value}
                      onChange={update('paymentMethod')}
                    />
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.hint}</small>
                    </span>
                  </label>
                ))}
              </div>

              {error && <p className="alert alert-error">{error}</p>}

              <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
                {submitting
                  ? 'Enviando pedido…'
                  : `Confirmar pedido${total === null ? '' : ` · ${money(total)}`}`}
              </button>

              <p className="summary-note">
                Al confirmar aceptas que te contactemos por WhatsApp para coordinar la entrega.
              </p>
            </div>
          </form>

          <aside className="summary">
            <h2 className="summary-title">Tu pedido</h2>

            <ul className="checkout-items">
              {items.map((item) => (
                <li key={item.productId}>
                  <span className="checkout-emoji" aria-hidden="true">{item.emoji || '🍽️'}</span>
                  <span className="checkout-item-name">
                    {item.name}
                    <small>{item.quantity} × {money(item.priceCents)}</small>
                  </span>
                  <span className="checkout-item-total">
                    {money(item.priceCents * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="summary-row">
              <span>Subtotal</span>
              <span>{money(subtotalCents)}</span>
            </div>
            <div className="summary-row">
              <span>Envío</span>
              <span>{deliveryFee === null ? '…' : deliveryFee === 0 ? 'Gratis' : money(deliveryFee)}</span>
            </div>
            <div className="summary-row summary-total">
              <span>Total</span>
              <strong>{total === null ? '…' : money(total)}</strong>
            </div>

            <Link to="/carrito" className="btn btn-ghost btn-block">Volver al carrito</Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
