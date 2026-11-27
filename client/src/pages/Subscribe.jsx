import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { catalogApi, subscriptionsApi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { addDaysISO, FREQUENCY_LABELS, formatDate, money, todayISO } from '../lib/format.js';

const FREQUENCIES = [
  { value: 'semanal', label: 'Cada semana', hint: 'Una caja por semana, siempre fresco.' },
  { value: 'quincenal', label: 'Cada 15 días', hint: 'Para despensas más pequeñas.' },
  { value: 'mensual', label: 'Cada mes', hint: 'Una reposición mensual completa.' },
];

export default function Subscribe() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [plans, setPlans] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);

  const [form, setForm] = useState({
    frequency: 'semanal',
    deliveryAddress: user?.address || '',
    startDate: addDaysISO(3),
    notes: '',
  });

  useEffect(() => {
    let active = true;

    catalogApi
      .plans()
      .then((data) => {
        if (!active) return;
        setPlans(data.plans);
        const wanted = data.plans.find((plan) => plan.slug === searchParams.get('plan'));
        const fallback = data.plans.find((plan) => plan.isFeatured) ?? data.plans[0];
        setSelectedId((wanted ?? fallback)?.id ?? null);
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
  }, [searchParams]);

  // Si la sesión termina de cargar después del montaje, aprovechamos la dirección guardada.
  useEffect(() => {
    if (user?.address) {
      setForm((current) =>
        current.deliveryAddress ? current : { ...current, deliveryAddress: user.address }
      );
    }
  }, [user]);

  const selected = plans.find((plan) => plan.id === selectedId) ?? null;

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!user) {
      navigate('/ingresar', { state: { from: location } });
      return;
    }
    if (!selected) {
      setError('Elige un plan para continuar.');
      return;
    }
    if (form.deliveryAddress.trim().length < 8) {
      setError('Escribe una dirección completa (calle, número y zona).');
      return;
    }

    setSubmitting(true);

    try {
      const data = await subscriptionsApi.create({
        planId: selected.id,
        frequency: form.frequency,
        deliveryAddress: form.deliveryAddress.trim(),
        startDate: form.startDate,
        notes: form.notes.trim() || undefined,
      });
      setCreated(data.subscription);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="page">
        <div className="container">
          <div className="success-card">
            <span className="success-icon" aria-hidden="true">🎉</span>
            <h1>¡Suscripción activa!</h1>
            <p>
              Tu plan <strong>{created.planName}</strong> empieza el{' '}
              <strong>{formatDate(created.nextDelivery)}</strong>. Te avisaremos por WhatsApp un
              día antes de cada entrega.
            </p>
            <div className="success-actions">
              <Link to="/cuenta" className="btn btn-primary">Ver mi suscripción</Link>
              <Link to="/tienda" className="btn btn-outline">Seguir comprando</Link>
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
            <span className="eyebrow">Suscripciones</span>
            <h1 className="page-title">Recibe tu pedido sin volver a pedirlo</h1>
            <p className="page-sub">
              Elige una caja, define la frecuencia y nosotros nos encargamos del resto.
            </p>
          </div>
        </header>

        {loading && <p className="loading">Cargando planes…</p>}
        {error && <p className="alert alert-error">{error}</p>}

        <div className="plan-picker">
          {plans.map((plan) => (
            <button
              type="button"
              key={plan.id}
              className={`plan-option${plan.id === selectedId ? ' selected' : ''}`}
              onClick={() => setSelectedId(plan.id)}
              aria-pressed={plan.id === selectedId}
            >
              <span className="plan-option-head">
                <strong>{plan.name}</strong>
                {plan.isFeatured && <span className="plan-badge plan-badge--inline">Popular</span>}
              </span>
              <span className="plan-option-price">{money(plan.priceCents)} / mes</span>
              <span className="plan-option-meta">{plan.deliveriesPerMonth} entregas · envío incluido</span>
            </button>
          ))}
        </div>

        <div className="checkout-layout">
          <form className="card form" onSubmit={handleSubmit}>
            <div className="card-body">
              <h2 className="form-title">Datos de tu suscripción</h2>

              {!user && (
                <p className="alert alert-info">
                  Necesitas una cuenta para activar la suscripción. <Link to="/ingresar" state={{ from: location }}>Ingresa aquí</Link>.
                </p>
              )}

              <div className="field">
                <span className="field-label">Frecuencia de entrega</span>
                <div className="frequency-options">
                  {FREQUENCIES.map((option) => (
                    <label
                      key={option.value}
                      className={`frequency-option${form.frequency === option.value ? ' selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="frequency"
                        value={option.value}
                        checked={form.frequency === option.value}
                        onChange={update('frequency')}
                      />
                      <span>
                        <strong>{option.label}</strong>
                        <small>{option.hint}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="address">Dirección de entrega</label>
                <textarea
                  id="address"
                  className="textarea"
                  rows={2}
                  value={form.deliveryAddress}
                  onChange={update('deliveryAddress')}
                  placeholder="Calle, número, zona y referencia"
                  required
                />
              </div>

              <div className="form-grid">
                <div className="field">
                  <label className="field-label" htmlFor="startDate">Primera entrega</label>
                  <input
                    id="startDate"
                    className="input"
                    type="date"
                    min={todayISO()}
                    value={form.startDate}
                    onChange={update('startDate')}
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="notes">Notas (opcional)</label>
                  <input
                    id="notes"
                    className="input"
                    value={form.notes}
                    onChange={update('notes')}
                    placeholder="Sin cebolla, dejar en portería…"
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
                {submitting ? 'Activando…' : user ? 'Activar suscripción' : 'Ingresar y suscribirme'}
              </button>
            </div>
          </form>

          <aside className="summary">
            <h2 className="summary-title">Resumen</h2>

            {selected ? (
              <>
                <div className="summary-plan">
                  <strong>{selected.name}</strong>
                  <small>{selected.tagline}</small>
                </div>

                <ul className="plan-list plan-list--tight">
                  {selected.contents.map((item) => (
                    <li key={item}><span aria-hidden="true">✓</span>{item}</li>
                  ))}
                </ul>

                <div className="summary-row">
                  <span>Frecuencia</span>
                  <span>{FREQUENCY_LABELS[form.frequency]}</span>
                </div>
                <div className="summary-row">
                  <span>Primera entrega</span>
                  <span>{formatDate(form.startDate)}</span>
                </div>
                <div className="summary-row summary-total">
                  <span>Total mensual</span>
                  <strong>{money(selected.priceCents)}</strong>
                </div>
              </>
            ) : (
              <p className="muted">Elige un plan para ver el resumen.</p>
            )}

            <p className="summary-note">
              Sin contratos: puedes pausar o cancelar desde tu cuenta cuando quieras.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
