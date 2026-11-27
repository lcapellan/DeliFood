const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function money(cents) {
  const value = Number(cents || 0) / 100;
  return new Intl.NumberFormat('es-BO', {
    style: 'currency',
    currency: 'BOB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** Acepta "2026-11-30" o un ISO completo y devuelve "30 nov 2026". */
export function formatDate(value) {
  if (!value) return '—';
  const raw = String(value).slice(0, 10);
  const [year, month, day] = raw.split('-');
  if (!year || !month || !day) return '—';
  const monthLabel = MONTHS[Number(month) - 1] ?? '';
  return `${Number(day)} ${monthLabel} ${year}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('es-BO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Fecha de hoy en formato AAAA-MM-DD (hora local, sin desfase UTC). */
export function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function addDaysISO(days) {
  const date = new Date();
  date.setDate(date.getDate() + Number(days || 0));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

export const ORDER_STATUS = {
  pendiente: { label: 'Pendiente', tone: 'warn' },
  confirmado: { label: 'Confirmado', tone: 'info' },
  preparando: { label: 'Preparando', tone: 'info' },
  en_camino: { label: 'En camino', tone: 'info' },
  entregado: { label: 'Entregado', tone: 'success' },
  cancelado: { label: 'Cancelado', tone: 'danger' },
};

export const SUBSCRIPTION_STATUS = {
  activa: { label: 'Activa', tone: 'success' },
  pausada: { label: 'Pausada', tone: 'warn' },
  cancelada: { label: 'Cancelada', tone: 'danger' },
};

export const FREQUENCY_LABELS = {
  semanal: 'Cada semana',
  quincenal: 'Cada 15 días',
  mensual: 'Cada mes',
};

export const PAYMENT_LABELS = {
  efectivo: 'Efectivo al recibir',
  transferencia: 'Transferencia bancaria',
  qr: 'Pago con QR',
};

export function statusMeta(status) {
  return ORDER_STATUS[status] ?? { label: status, tone: 'neutral' };
}

export function subscriptionStatusMeta(status) {
  return SUBSCRIPTION_STATUS[status] ?? { label: status, tone: 'neutral' };
}
