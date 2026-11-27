import { useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

const navClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link');

export default function Layout({ children }) {
  const { user, isAdmin, logout } = useAuth();
  const { count } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const initials = (user?.fullName || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true">🥗</span>
            <span className="brand-text">
              <strong>DeliFood</strong>
              <small>Distribuidora de alimentos</small>
            </span>
          </Link>

          <nav className="nav" aria-label="Navegación principal">
            <NavLink to="/" end className={navClass}>Inicio</NavLink>
            <NavLink to="/tienda" className={navClass}>Tienda</NavLink>
            <NavLink to="/suscripcion" className={navClass}>Suscripción</NavLink>
            {isAdmin && <NavLink to="/admin" className={navClass}>Panel</NavLink>}
          </nav>

          <div className="header-actions">
            <NavLink to="/carrito" className="cart-link">
              <span aria-hidden="true">🛒</span>
              <span className="cart-label">Carrito</span>
              {count > 0 && <span className="cart-count">{count}</span>}
            </NavLink>

            {user ? (
              <div className="user-menu">
                <Link to="/cuenta" className="user-chip" title="Mi cuenta">
                  {initials || 'Yo'}
                </Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                  Salir
                </button>
              </div>
            ) : (
              <div className="user-menu">
                <Link to="/ingresar" className="btn btn-ghost btn-sm">Ingresar</Link>
                <Link to="/registro" className="btn btn-primary btn-sm">Crear cuenta</Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="site-main">{children}</main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <div className="brand brand--footer">
              <span className="brand-mark" aria-hidden="true">🥗</span>
              <span className="brand-text">
                <strong>DeliFood</strong>
                <small>Distribuidora de alimentos</small>
              </span>
            </div>
            <p>
              Llevamos alimentos frescos a domicilio en La Paz y El Alto. Compra por unidad o
              suscríbete y recibe tu pedido cada semana sin volver a hacer el mercado.
            </p>
          </div>

          <div className="footer-col">
            <h4>Tienda</h4>
            <Link to="/tienda">Catálogo completo</Link>
            <Link to="/suscripcion">Planes de suscripción</Link>
            <Link to="/carrito">Mi carrito</Link>
          </div>

          <div className="footer-col">
            <h4>Mi cuenta</h4>
            <Link to="/cuenta">Mis pedidos</Link>
            <Link to="/cuenta">Mis suscripciones</Link>
            <Link to="/ingresar">Ingresar</Link>
          </div>

          <div className="footer-col">
            <h4>Contacto</h4>
            <a href="tel:+59170000000">+591 700 00000</a>
            <a href="mailto:hola@delifood.bo">hola@delifood.bo</a>
            <span>Av. Arce 1234, La Paz</span>
            <span>Lun a Sáb · 08:00 a 20:00</span>
          </div>
        </div>

        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} DeliFood. Todos los derechos reservados.</span>
          <span>Pagos en efectivo, transferencia o QR.</span>
        </div>
      </footer>
    </div>
  );
}
