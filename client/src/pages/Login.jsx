import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromState = location.state?.from;
  const from = fromState ? `${fromState.pathname}${fromState.search ?? ''}` : '/cuenta';

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) navigate(from, { replace: true });
  }, [user, from, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(form.email.trim(), form.password);
      navigate(from, { replace: true });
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
            <span className="eyebrow">Mi cuenta</span>
            <h1 className="page-title">Ingresar</h1>
            <p className="page-sub">
              Accede para ver tus pedidos, gestionar tu suscripción y repetir tus compras.
            </p>

            <form className="form" onSubmit={handleSubmit}>
              <div className="field">
                <label className="field-label" htmlFor="email">Correo electrónico</label>
                <input
                  id="email"
                  className="input"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => setForm((c) => ({ ...c, email: event.target.value }))}
                  placeholder="tucorreo@ejemplo.com"
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="password">Contraseña</label>
                <input
                  id="password"
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  value={form.password}
                  onChange={(event) => setForm((c) => ({ ...c, password: event.target.value }))}
                  placeholder="••••••••"
                  required
                />
              </div>

              {error && <p className="alert alert-error">{error}</p>}

              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
                {loading ? 'Ingresando…' : 'Ingresar'}
              </button>
            </form>

            <p className="auth-switch">
              ¿No tienes cuenta? <Link to="/registro">Crear una cuenta</Link>
            </p>

            <div className="demo-box">
              <strong>Cuentas de prueba</strong>
              <p>Cliente: cliente@delifood.bo · Cliente2026!</p>
              <p>Admin: admin@delifood.bo · Admin2026!</p>
            </div>
          </div>
        </div>

        <aside className="auth-side">
          <h2>Tu despensa, siempre llena</h2>
          <ul>
            <li><span aria-hidden="true">📦</span> Repite tu último pedido en un clic.</li>
            <li><span aria-hidden="true">🚚</span> Sigue el estado de cada entrega.</li>
            <li><span aria-hidden="true">🔁</span> Pausa o cambia tu suscripción cuando quieras.</li>
            <li><span aria-hidden="true">💳</span> Elige efectivo, transferencia o QR.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
