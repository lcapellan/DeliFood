import { useEffect, useRef, useState } from 'react';
import { useCart } from '../context/CartContext.jsx';
import { money } from '../lib/format.js';

export default function ProductCard({ product }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const [imageBroken, setImageBroken] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const soldOut = Number(product.stock) <= 0;

  const handleAdd = () => {
    if (soldOut) return;
    add(product, 1);
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1400);
  };

  const showImage = product.imageUrl && !imageBroken;

  return (
    <article className="product-card">
      <div className="product-media">
        {showImage ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            onError={() => setImageBroken(true)}
          />
        ) : (
          <span className="product-emoji" aria-hidden="true">{product.emoji || '🍽️'}</span>
        )}
        <span className="product-tag">{product.category}</span>
      </div>

      <div className="product-body">
        <h3 className="product-name">{product.name}</h3>
        <p className="product-desc">{product.description}</p>

        <div className="product-foot">
          <div>
            <p className="price">{money(product.priceCents)}</p>
            <p className="product-unit">por {product.unit}</p>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleAdd}
            disabled={soldOut}
          >
            {soldOut ? 'Agotado' : added ? '¡Agregado!' : 'Agregar'}
          </button>
        </div>

        {!soldOut && Number(product.stock) <= 5 && (
          <p className="product-stock">Quedan {product.stock} disponibles</p>
        )}
      </div>
    </article>
  );
}
