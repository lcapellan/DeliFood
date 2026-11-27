import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { catalogApi } from '../api.js';
import ProductCard from '../components/ProductCard.jsx';
import { money } from '../lib/format.js';

const FEATURES = [
  {
    icon: '🚚',
    title: 'Entrega en el día',
    text: 'Pedidos confirmados antes de las 15:00 llegan la misma tarde en La Paz y El Alto.',
  },
  {
    icon: '🧊',
    title: 'Cadena de frío',
    text: 'Carnes y lácteos viajan en cajas térmicas desde el centro de distribución hasta tu puerta.',
  },
  {
    icon: '🔁',
    title: 'Suscripción flexible',
    text: 'Pausa, cambia de plan o cancela cuando quieras. Sin contratos ni penalidades.',
  },
];

const STEPS = [
  {
    title: 'Arma tu carrito',
    text: 'Elige productos por unidad o selecciona una caja del catálogo semanal.',
  },
  {
    title: 'Confirma la entrega',
    text: 'Indica tu dirección, la fecha y la franja horaria que te acomoda.',
  },
  {
    title: 'Recibe y repite',
    text: 'Si te gustó, suscríbete y tu pedido se repite automáticamente cada semana.',
  },
];

export default function Home() {
  const [plans, setPlans] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([catalogApi.plans(), catalogApi.products()])
      .then(([plansData, productsData]) => {
        if (!active) return;
        setPlans(plansData.plans);
        setProducts(productsData.products.slice(0, 8));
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
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">Distribuidora de alimentos · La Paz</span>
            <h1 className="hero-title">
              Comida fresca en tu puerta,
              <span className="hero-accent"> cada semana</span>
            </h1>
            <p className="hero-lead">
              Compra por unidad cuando lo necesites o suscríbete a una caja semanal con pollo,
              carne, verduras y despensa. Nosotros hacemos el mercado por ti.
            </p>

            <div className="hero-actions">
              <Link to="/tienda" className="btn btn-primary btn-lg">Ver la tienda</Link>
              <Link to="/suscripcion" className="btn btn-outline btn-lg">Suscribirme</Link>
            </div>

            <dl className="hero-stats">
              <div className="stat">
                <dt className="stat-label">Familias atendidas</dt>
                <dd className="stat-value">+580</dd>
              </div>
              <div className="stat">
                <dt className="stat-label">Productos frescos</dt>
                <dd className="stat-value">15</dd>
              </div>
              <div className="stat">
                <dt className="stat-label">Entregas al mes</dt>
                <dd className="stat-value">4</dd>
              </div>
            </dl>
          </div>

          <div className="hero-art" aria-hidden="true">
            <div className="hero-card">
              <div className="hero-card-head">
                <span className="hero-card-dot" />
                <span>Pedido de la semana</span>
              </div>
              <ul className="hero-card-list">
                <li><span>🍗</span> Pechuga de pollo <b>1 kg</b></li>
                <li><span>🥔</span> Papa imilla <b>5 kg</b></li>
                <li><span>🍅</span> Tomate perita <b>3 kg</b></li>
                <li><span>🥬</span> Lechuga hidropónica <b>2 u</b></li>
              </ul>
              <div className="hero-card-foot">
                <span>Total</span>
                <strong>{money(8900)}</strong>
              </div>
            </div>
            <div className="hero-badge">Entrega en 24 h ⏱️</div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="features">
            {FEATURES.map((feature) => (
              <article className="feature" key={feature.title}>
                <span className="feature-icon" aria-hidden="true">{feature.icon}</span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tint" id="planes">
        <div className="container">
          <header className="section-head">
            <span className="eyebrow">Suscripciones</span>
            <h2 className="section-title">Elige una caja y olvídate del mercado</h2>
            <p className="section-sub">
              Pagas una vez al mes y recibes tus entregas programadas. Puedes pausar o cancelar
              desde tu cuenta en cualquier momento.
            </p>
          </header>

          {loading && <p className="loading">Cargando planes…</p>}
          {error && <p className="alert alert-error">{error}</p>}

          <div className="plans">
            {plans.map((plan) => (
              <article
                className={`plan${plan.isFeatured ? ' plan--featured' : ''}`}
                key={plan.id}
              >
                {plan.isFeatured && <span className="plan-badge">El más pedido</span>}
                <h3 className="plan-name">{plan.name}</h3>
                <p className="plan-tagline">{plan.tagline}</p>

                <p className="plan-price">
                  {money(plan.priceCents)}
                  <span className="plan-period">/mes</span>
                </p>
                <p className="plan-meta">
                  {plan.deliveriesPerMonth} entregas al mes · envío incluido
                </p>

                <ul className="plan-list">
                  {plan.contents.map((item) => (
                    <li key={item}>
                      <span aria-hidden="true">✓</span>
                      {item}
                    </li>
                  ))}
                </ul>

                <Link
                  to={`/suscripcion?plan=${plan.slug}`}
                  className={`btn btn-block ${plan.isFeatured ? 'btn-primary' : 'btn-outline'}`}
                >
                  Elegir {plan.name}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head section-head--row">
            <div>
              <span className="eyebrow">Catálogo</span>
              <h2 className="section-title">Lo que más piden esta semana</h2>
            </div>
            <Link to="/tienda" className="btn btn-ghost">Ver todo →</Link>
          </div>

          {loading && <p className="loading">Cargando productos…</p>}

          <div className="product-grid">
            {products.map((product) => (
              <ProductCard product={product} key={product.id} />
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tint">
        <div className="container">
          <header className="section-head">
            <span className="eyebrow">Cómo funciona</span>
            <h2 className="section-title">Del centro de distribución a tu cocina</h2>
          </header>

          <ol className="steps">
            {STEPS.map((step, index) => (
              <li className="step" key={step.title}>
                <span className="step-num">{String(index + 1).padStart(2, '0')}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>¿Hacemos tu próxima entrega?</h2>
              <p>Suscríbete hoy y recibe tu primera caja en 72 horas.</p>
            </div>
            <div className="cta-actions">
              <Link to="/suscripcion" className="btn btn-primary btn-lg">Ver planes</Link>
              <Link to="/tienda" className="btn btn-outline btn-lg">Comprar suelto</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
