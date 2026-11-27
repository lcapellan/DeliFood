import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const EMPTY = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  password: '',
  confirm: '',
};

export default function Register() {
  const { register, user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) navigate('/cuenta', { replace: true });
  }, [user, navigate]);

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);

    try {
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        address: form.address.trim() || undefined,
        password: form.password,
      });
      navigate('/cuenta', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="container auth-layout">
        <div className="auth-card card">
          <div className="card-body">
            <span className="eyebrow">Primera vez</span>
            <h1 className="page-title">Crear cuenta</h1>
            <p className="page-sub">
              Guarda tus direcciones, revisa tus pedidos y activa tu suscripción en minutos.
            </p>

            <form className="form" onSubmit={handleSubmit}>
              <div className="field">
                <label className="field-label" htmlFor="fullName">Nombre completo</label>
                <input
                  id="fullName"
                  className="input"
                  value={form.fullName}
                  onChange={update('fullName')}
                  placeholder="María Quispe"
                  autoComplete="name"
                  required
                  minLength={2}
                />
              </div>

              <div className="form-grid">
                <div className="field">
                  <label className="field-label" htmlFor="email">Correo electrónico</label>
                  <input
                    id="email"
                    className="input"
                    type="email"
                    value={form.email}
                    onChange={update('email')}
                    placeholder="tucorreo@ejemplo.com"
                    autoComplete="email"
                    required
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="phone">Teléfono / WhatsApp</label>
                  <input
                    id="phone"
                    className="input"
                    value={form.phone}
                    onChange={update('phone')}
                    placeholder="+591 700 00000"
                    autoComplete="tel"
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="address">Dirección de entrega</label>
                <input
                  id="address"
                  className="input"
                  value={form.address}
                  onChange={update('address')}
                  placeholder="Calle, número, zona"
                  autoComplete="street-address"
                />
                <p className="field-hint">Puedes cambiarla en cada pedido.</p>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label className="field-label" htmlFor="password">Contraseña</label>
                  <input
                    id="password"
                    className="input"
                    type="password"
                    value={form.password}
                    onChange={update('password')}
                    placeholder="Mínimo 8 caracteres"
                    autoComplete="new-password"
                    required
                    minLength={8}
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="confirm">Repetir contraseña</label>
                  <input
                    id="confirm"
                    className="input"
                    type="password"
                    value={form.confirm}
                    onChange={update('confirm')}
                    placeholder="Repite tu contraseña"
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              {error && <p className="alert alert-error">{error}</p>}

              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
                {loading ? 'Creando cuenta…' : 'Crear mi cuenta'}
              </button>
            </form>

            <p className="auth-switch">
              ¿Ya tienes cuenta? <Link to="/ingresar">Ingresar</Link>
            </p>
          </div>
        </div>

        <aside className="auth-side">
          <h2>Comprar en DeliFood</h2>
          <ul>
            <li><span aria-hidden="true">🥬</span> Productos frescos seleccionados cada mañana.</li>
            <li><span aria-hidden="true">⏱️</span> Entregas en 24 horas en La Paz y El Alto.</li>
            <li><span aria-hidden="true">🎁</span> Envío gratis desde Bs 200.</li>
            <li><span aria-hidden="true">🔒</span> Tus datos solo se usan para tus entregas.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
