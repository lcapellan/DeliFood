export function publicUser(row) {
  return {
    id: Number(row.id),
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    address: row.address,
    role: row.role,
    createdAt: row.created_at,
  };
}

export function publicProduct(row) {
  return {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    unit: row.unit,
    emoji: row.emoji,
    priceCents: row.price_cents,
    stock: row.stock,
    imageUrl: row.image_url,
    isActive: row.is_active,
  };
}

export function publicPlan(row) {
  return {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    priceCents: row.price_cents,
    deliveriesPerMonth: row.deliveries_per_month,
    contents: row.contents ?? [],
    isFeatured: row.is_featured,
    sortOrder: row.sort_order,
  };
}

export function publicOrder(row, items = []) {
  return {
    id: Number(row.id),
    orderNumber: row.order_number,
    status: row.status,
    paymentMethod: row.payment_method,
    subtotalCents: row.subtotal_cents,
    deliveryFeeCents: row.delivery_fee_cents,
    totalCents: row.total_cents,
    deliveryAddress: row.delivery_address,
    deliveryDate: row.delivery_date,
    deliverySlot: row.delivery_slot,
    notes: row.notes,
    createdAt: row.created_at,
    items,
  };
}

export function publicOrderItem(row) {
  return {
    productId: row.product_id === null || row.product_id === undefined ? null : Number(row.product_id),
    productName: row.product_name,
    unitPriceCents: row.unit_price_cents,
    quantity: row.quantity,
    lineTotalCents: row.line_total_cents,
  };
}

export function publicSubscription(row) {
  return {
    id: Number(row.id),
    planId: Number(row.plan_id),
    planName: row.plan_name,
    planSlug: row.plan_slug,
    priceCents: row.price_cents,
    frequency: row.frequency,
    status: row.status,
    deliveryAddress: row.delivery_address,
    notes: row.notes,
    nextDelivery: row.next_delivery,
    createdAt: row.created_at,
    canceledAt: row.canceled_at,
    ownerName: row.owner_name,
    ownerEmail: row.owner_email,
  };
}
