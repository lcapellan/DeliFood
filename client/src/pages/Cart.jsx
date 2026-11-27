import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getStoreConfig } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { money } from '../lib/format.js';

export default function Cart() {
  const { items, setQuantity, remove, clear, subtotalCents, count } = useCart();
  const [config, setConfig] = useState(null);

  useEffect(() => {
    let active = true;
    getStoreConfig().then((data) => {
      if (active) setConfig(data);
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
  const missingForFree = Math.max(freeFrom - subtotalCents, 0);

  if (items.length === 0) {
    return (
      <div className="page">
        <div className="container">
          <div className="empty-state">
            <p className="empty-icon" aria-hidden="true">🛒</p>
            <h2>Tu carrito está vacío</h2>
            <p>Agrega productos del catálogo o elige una caja semanal para empezar.</p>
            <div className="empty-actions">
              <Link to="/tienda" className="btn btn-primary">Ir a la tienda</Link>
              <Link to="/suscripcion" className="btn btn-outline">Ver suscripciones</Link>
            </div>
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
            <span className="eyebrow">Paso 1 de 2</span>
            <h1 className="page-title">Tu carrito</h1>
            <p className="page-sub">
              {count} {count === 1 ? 'unidad' : 'unidades'} en {items.length}{' '}
              {items.length === 1 ? 'producto' : 'productos'}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={clear}>
            Vaciar carrito
          </button>
        </header>

        <div className="cart-layout">
          <div className="cart-list">
            {items.map((item) => (
              <article className="cart-row" key={item.productId}>
                <div className="cart-thumb" aria-hidden="true">{item.emoji || '🍽️'}</div>

                <div className="cart-info">
                  <h3>{item.name}</h3>
                  <p className="muted">
                    {money(item.priceCents)} · por {item.unit}
                  </p>
                  <button
                    type="button"
                    className="link-danger"
                    onClick={() => remove(item.productId)}
                  >
                    Quitar
                  </button>
                </div>

                <div className="qty" role="group" aria-label={`Cantidad de ${item.name}`}>
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => setQuantity(item.productId, item.quantity - 1)}
                    aria-label="Quitar una unidad"
                  >
                    −
                  </button>
                  <span className="qty-value">{item.quantity}</span>
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => setQuantity(item.productId, item.quantity + 1)}
                    aria-label="Agregar una unidad"
                  >
                    +
                  </button>
                </div>

                <p className="cart-line-total">{money(item.priceCents * item.quantity)}</p>
              </article>
            ))}
          </div>

          <aside className="summary">
            <h2 className="summary-title">Resumen del pedido</h2>

            <div className="summary-row">
              <span>Subtotal</span>
              <span>{money(subtotalCents)}</span>
            </div>

            <div className="summary-row">
              <span>Envío</span>
              <span>{deliveryFee === null ? '…' : deliveryFee === 0 ? 'Gratis' : money(deliveryFee)}</span>
            </div>

            {missingForFree > 0 && (
              <p className="summary-hint">
                Agrega {money(missingForFree)} más y el envío corre por nuestra cuenta.
              </p>
            )}

            <div className="summary-row summary-total">
              <span>Total</span>
              <strong>{total === null ? '…' : money(total)}</strong>
            </div>

            <Link to="/checkout" className="btn btn-primary btn-block btn-lg">
              Continuar al checkout
            </Link>

            <Link to="/tienda" className="btn btn-ghost btn-block">
              Seguir comprando
            </Link>

            <p className="summary-note">
              Pagas al recibir: efectivo, transferencia o QR. El envío se confirma al elegir tu
              zona.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
