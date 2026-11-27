import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="page">
      <div className="container">
        <div className="empty-state">
          <p className="empty-icon" aria-hidden="true">🥔</p>
          <h1>Esta página se nos perdió en la ruta</h1>
          <p>Revisa la dirección o vuelve al inicio para seguir comprando.</p>
          <div className="empty-actions">
            <Link to="/" className="btn btn-primary">Volver al inicio</Link>
            <Link to="/tienda" className="btn btn-outline">Ir a la tienda</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
