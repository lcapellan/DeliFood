import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ordersApi } from '../api.js';
import {
  PAYMENT_LABELS,
  formatDate,
  formatDateTime,
  money,
  statusMeta,
} from '../lib/format.js';

export default function OrderDetail() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isNew = searchParams.get('nuevo') === '1';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);

    ordersApi
      .get(id)
      .then((data) => {
        if (active) setOrder(data.order);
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
  }, [id]);

  if (loading) {
    return (
      <div className="page">
        <div className="container">
          <p className="loading">Cargando tu pedido…</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="page">
        <div className="container">
          <div className="empty-state">
            <p className="empty-icon" aria-hidden="true">🧾</p>
            <h2>No pudimos abrir este pedido</h2>
            <p>{error || 'El pedido no existe o no te pertenece.'}</p>
            <Link to="/cuenta" className="btn btn-primary">Volver a mi cuenta</Link>
          </div>
        </div>
      </div>
    );
  }

  const meta = statusMeta(order.status);

  return (
    <div className="page">
      <div className="container">
        <header className="page-head">
          <div>
            <span className="eyebrow">Pedido</span>
            <h1 className="page-title">{order.orderNumber}</h1>
            <p className="page-sub">
              Realizado el {formatDateTime(order.createdAt)} · {PAYMENT_LABELS[order.paymentMethod]}
            </p>
          </div>
          <span className={`badge badge-${meta.tone}`}>{meta.label}</span>
        </header>

        {isNew && (
          <p className="alert alert-success alert-row">
            <span>
              ¡Gracias! Recibimos tu pedido. Te contactaremos por WhatsApp para coordinar la
              entrega.
            </span>
          </p>
        )}

        <div className="checkout-layout">
          <div className="stack">
            <section className="card">
              <div className="card-body">
                <h2 className="form-title">Productos</h2>

                <ul className="checkout-items">
                  {order.items.map((item, index) => (
                    <li key={`${order.id}-${index}`}>
                      <span className="checkout-emoji" aria-hidden="true">🍽️</span>
                      <span className="checkout-item-name">
                        {item.productName}
                        <small>{item.quantity} × {money(item.unitPriceCents)}</small>
                      </span>
                      <span className="checkout-item-total">{money(item.lineTotalCents)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="card">
              <div className="card-body">
                <h2 className="form-title">Datos de entrega</h2>

                <div className="field">
                  <span className="field-label">Dirección</span>
                  <span>{order.deliveryAddress}</span>
                </div>

                <div className="field">
                  <span className="field-label">Fecha y franja</span>
                  <span>
                    {formatDate(order.deliveryDate)} · {order.deliverySlot || 'sin franja'}
                  </span>
                </div>

                {order.notes && (
                  <div className="field">
                    <span className="field-label">Notas</span>
                    <span>{order.notes}</span>
                  </div>
                )}
              </div>
            </section>
          </div>

          <aside className="summary">
            <h2 className="summary-title">Resumen</h2>

            <div className="summary-row">
              <span>Subtotal</span>
              <span>{money(order.subtotalCents)}</span>
            </div>
            <div className="summary-row">
              <span>Envío</span>
              <span>{order.deliveryFeeCents === 0 ? 'Gratis' : money(order.deliveryFeeCents)}</span>
            </div>
            <div className="summary-row summary-total">
              <span>Total</span>
              <strong>{money(order.totalCents)}</strong>
            </div>

            <Link to="/cuenta" className="btn btn-primary btn-block">Ir a mis pedidos</Link>
            <Link to="/tienda" className="btn btn-ghost btn-block">Seguir comprando</Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
