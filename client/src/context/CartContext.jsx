import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const STORAGE_KEY = 'delifood.cart';

function readCart() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        Number.isFinite(Number(item.productId)) &&
        Number.isFinite(Number(item.quantity)) &&
        Number(item.quantity) > 0
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* almacenamiento no disponible */
    }
  }, [items]);

  const add = useCallback((product, quantity = 1) => {
    const qty = Math.max(1, Number(quantity) || 1);
    const max = Number.isFinite(Number(product.stock)) ? Number(product.stock) : 99;

    setItems((current) => {
      const existing = current.find((item) => item.productId === Number(product.id));
      if (existing) {
        return current.map((item) =>
          item.productId === Number(product.id)
            ? { ...item, quantity: Math.min(item.quantity + qty, Math.max(max, 1), 99) }
            : item
        );
      }
      return [
        ...current,
        {
          productId: Number(product.id),
          name: product.name,
          unit: product.unit,
          emoji: product.emoji,
          priceCents: Number(product.priceCents),
          category: product.category,
          quantity: Math.min(qty, Math.max(max, 1)),
        },
      ];
    });
  }, []);

  const setQuantity = useCallback((productId, quantity) => {
    const qty = Number(quantity);
    setItems((current) => {
      if (!Number.isFinite(qty) || qty <= 0) {
        return current.filter((item) => item.productId !== Number(productId));
      }
      return current.map((item) =>
        item.productId === Number(productId)
          ? { ...item, quantity: Math.min(Math.floor(qty), 99) }
          : item
      );
    });
  }, []);

  const remove = useCallback((productId) => {
    setItems((current) => current.filter((item) => item.productId !== Number(productId)));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const { subtotalCents, count } = useMemo(() => {
    let total = 0;
    let units = 0;
    items.forEach((item) => {
      total += Number(item.priceCents) * Number(item.quantity);
      units += Number(item.quantity);
    });
    return { subtotalCents: total, count: units };
  }, [items]);

  const value = useMemo(
    () => ({ items, add, setQuantity, remove, clear, subtotalCents, count }),
    [items, add, setQuantity, remove, clear, subtotalCents, count]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart debe usarse dentro de <CartProvider>');
  return context;
}
