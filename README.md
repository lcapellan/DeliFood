# DeliFood · tienda y suscripciones de distribución de alimentos

Aplicación web completa para una empresa distribuidora de comida: los clientes compran
productos sueltos **o** se suscriben para recibir su pedido cada semana, y el equipo interno
gestiona pedidos, suscripciones y catálogo desde un panel de administración.

Todo se guarda en **PostgreSQL** y se levanta con **Docker**.

| Pieza | Tecnología |
|---|---|
| Frontend | React 18 + Vite + React Router |
| Backend | Node.js 20 + Express 4 |
| Base de datos | PostgreSQL 16 |
| Autenticación | JWT + bcrypt |
| Contenedores | Docker + Docker Compose |

---

## 1. Arranque rápido (Docker)

Requisitos: Docker Desktop instalado y corriendo.

```powershell
# 1) Entra al proyecto
cd C:\proyectos\DeliFood

# 2) Crea el archivo de configuración
copy .env.example .env

# 3) Levanta base de datos + API + tienda
docker compose up -d --build
```

La primera vez tarda unos minutos (descarga imágenes y compila el frontend).

Cuando termine:

- **Tienda:** http://localhost:4000
- **API:** http://localhost:4000/api/health
- **PostgreSQL:** `localhost:5432` (base `delifood`)

Al iniciar, el contenedor aplica las migraciones y carga los datos de ejemplo
automáticamente. No hay que ejecutar nada más.

### Cuentas de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@delifood.bo` | `Admin2026!` |
| Cliente | `cliente@delifood.bo` | `Cliente2026!` |

> Cambia estas contraseñas (o edita `server/src/db/seed.js` antes del primer arranque) si el
> sitio va a estar publicado.
>
> El seed también crea actividad de ejemplo para el cliente demo: un pedido entregado
> (`DF-DEMO01`) y una suscripción activa, para que la cuenta y el panel muestren datos desde el
> primer arranque. Es idempotente: no duplica nada si ya existen.

### Comandos del día a día

```powershell
docker compose ps            # estado de los contenedores
docker compose logs -f app   # ver logs del API en vivo
docker compose stop          # detener sin borrar datos
docker compose up -d         # volver a levantar
docker compose down          # eliminar contenedores (los datos quedan en el volumen)
docker compose down -v       # eliminar contenedores Y datos (base de datos limpia)
docker compose up -d --build # reconstruir tras cambiar código
```

Si prefieres los atajos del `package.json`: `npm run docker:up`, `npm run docker:logs`,
`npm run docker:down`, `npm run docker:reset`.

---

## 2. ¿Dónde se guarda la información?

En PostgreSQL, dentro del contenedor `delifood-db`, persistido en el volumen Docker
`delifood_pgdata` (sobrevive a reinicios y a `docker compose down`).

| Tabla | Qué almacena |
|---|---|
| `users` | Clientes y administradores: nombre, correo, teléfono, dirección, hash de contraseña, rol |
| `products` | Catálogo: nombre, slug, categoría, unidad, precio en centavos, stock, imagen, activo |
| `orders` | Pedidos: número (`DF-…`), cliente, estado, método de pago, subtotal, envío, total, dirección y fecha de entrega |
| `order_items` | Detalle del pedido: producto, precio congelado al momento de la compra, cantidad y total de línea |
| `subscription_plans` | Planes de suscripción: nombre, precio mensual, entregas por mes y contenido de la caja |
| `subscriptions` | Suscripciones: cliente, plan, frecuencia, estado, dirección, próxima entrega |
| `schema_migrations` | Control interno de migraciones aplicadas |

Detalles de diseño relevantes:

- **Los precios se guardan en centavos** (`integer`), nunca en decimales, para evitar errores de
  redondeo. `3200` = Bs 32,00.
- **El pedido congela el precio**: si mañana cambia el precio del pollo, los pedidos anteriores
  conservan su importe en `order_items.unit_price_cents`.
- **El stock se descuenta en una transacción** con bloqueo (`select … for update`), así dos
  clientes no pueden comprar la última unidad a la vez.
- **Los productos no se borran**, se desactivan (`is_active = false`), para no romper el historial.

Para mirar la base directamente:

```powershell
docker compose exec db psql -U postgres -d delifood -c "select * from orders order by created_at desc limit 5;"
```

---

## 3. Qué puede hacer la aplicación

### Cliente

- **Inicio**: presentación, planes de suscripción y productos destacados.
- **Tienda** (`/tienda`): catálogo con filtros por categoría y buscador; carrito persistente.
- **Carrito** (`/carrito`): cantidades, subtotal y envío (gratis desde Bs 200).
- **Checkout** (`/checkout`): dirección, fecha, franja horaria, notas y método de pago
  (efectivo, transferencia o QR). El servidor recalcula precios y valida stock.
- **Registro / Ingreso** (`/registro`, `/ingresar`).
- **Mi cuenta** (`/cuenta`): historial de pedidos con estado, repetir un pedido en un clic,
  gestión de suscripciones (pausar, reactivar, cancelar), datos personales y cambio de contraseña.
- **Detalle de pedido** (`/pedido/:id`): comprobante con estado, productos, totales y datos de
  entrega.
- **Suscripción** (`/suscripcion`): elige plan, frecuencia y primera entrega.

### Administrador

- **Resumen** (`/admin`): ingresos, pedidos pendientes, clientes y suscripciones activas.
- **Pedidos**: cambiar estado (pendiente → confirmado → preparando → en camino → entregado /
  cancelado) y ver el detalle con la dirección del cliente.
- **Suscripciones**: cambiar estado y ver plan, frecuencia y próxima entrega.
- **Productos**: crear, editar (precio, stock, categoría, emoji o imagen) y desactivar/reactivar.

---

## 4. API (referencia rápida)

Todas las respuestas son JSON. Las rutas marcadas con 🔒 requieren
`Authorization: Bearer <token>`.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servicio |
| GET | `/api/config` | Costo de envío, umbral de envío gratis y franjas horarias |
| POST | `/api/auth/register` | Crear cuenta |
| POST | `/api/auth/login` | Iniciar sesión (devuelve token) |
| GET | `/api/auth/me` 🔒 | Datos del usuario autenticado |
| PATCH | `/api/auth/me` 🔒 | Actualizar nombre, teléfono y dirección |
| PATCH | `/api/auth/password` 🔒 | Cambiar contraseña (pide la actual) |
| GET | `/api/products` | Catálogo (`?category=`, `?q=`) |
| GET | `/api/products/categories` | Categorías con conteo |
| GET | `/api/products/:slug` | Detalle de un producto |
| GET | `/api/plans` | Planes de suscripción |
| POST | `/api/orders` 🔒 | Crear pedido desde el carrito |
| GET | `/api/orders/mine` 🔒 | Mis pedidos |
| GET | `/api/orders/:id` 🔒 | Detalle de un pedido |
| POST | `/api/subscriptions` 🔒 | Activar suscripción |
| GET | `/api/subscriptions/mine` 🔒 | Mis suscripciones |
| PATCH | `/api/subscriptions/:id` 🔒 | Pausar / reactivar / cancelar |
| GET | `/api/admin/orders` 🔒👑 | Todos los pedidos |
| PATCH | `/api/admin/orders/:id` 🔒👑 | Cambiar estado del pedido |
| GET | `/api/admin/subscriptions` 🔒👑 | Todas las suscripciones |
| PATCH | `/api/admin/subscriptions/:id` 🔒👑 | Cambiar estado o próxima entrega |
| GET | `/api/admin/products` 🔒👑 | Catálogo completo (incluye inactivos) |
| POST | `/api/admin/products` 🔒👑 | Crear producto |
| PATCH | `/api/admin/products/:id` 🔒👑 | Editar producto |
| DELETE | `/api/admin/products/:id` 🔒👑 | Desactivar producto |
| GET | `/api/admin/stats` 🔒👑 | Métricas del panel |
| GET | `/api/admin/customers` 🔒👑 | Listado de clientes |

👑 = solo rol `admin`.

---

## 5. Desarrollo local sin Docker (opcional)

Útil para editar con recarga en caliente:

```powershell
# 1) Solo la base de datos en Docker
docker compose up -d db

# 2) Configura el API
copy server\.env.example server\.env

# 3) Instala dependencias (workspaces: cliente + servidor)
npm install

# 4) Prepara la base y carga datos
npm run db:migrate
npm run db:seed

# 5) Arranca API (4000) + Vite (5173) juntos
npm run dev
```

- Tienda en desarrollo: http://localhost:5173 (Vite hace proxy de `/api` a `localhost:4000`).
- Si el contenedor `app` está levantado, ocupa el puerto 4000: deténlo con
  `docker compose stop app` antes de usar `npm run dev`.

Otros scripts: `npm run build` (compila el frontend), `npm start` (API en modo producción
sirviendo `client/dist`), `npm run db:reset` (borra el esquema y vuelve a empezar).

---

## 6. Estructura del proyecto

```
DeliFood/
├── docker-compose.yml        # db + app
├── Dockerfile                # imagen única (API + web compilada)
├── docker/entrypoint.sh      # espera la BD, migra, siembra y arranca
├── .env.example              # variables para Docker
├── server/
│   ├── src/
│   │   ├── app.js            # Express: rutas, CORS, estáticos
│   │   ├── index.js          # arranque y apagado ordenado
│   │   ├── config.js         # lectura de variables de entorno
│   │   ├── db/
│   │   │   ├── pool.js       # conexión pg
│   │   │   ├── migrate.js    # corredor de migraciones
│   │   │   ├── seed.js       # productos, planes y usuarios demo
│   │   │   └── drop.js       # reset del esquema
│   │   ├── sql/001_init.sql  # esquema PostgreSQL
│   │   ├── middleware/       # auth (JWT) y manejo de errores
│   │   ├── routes/           # auth, products, plans, orders, subscriptions, admin
│   │   └── utils/            # validaciones, errores y serializadores
│   └── .env.example          # variables para desarrollo local
└── client/
    ├── src/
    │   ├── App.jsx           # rutas
    │   ├── api.js            # cliente HTTP central
    │   ├── context/          # sesión y carrito
    │   ├── components/       # layout, tarjeta de producto, ruta protegida
    │   ├── pages/            # home, tienda, carrito, checkout, cuenta, admin…
    │   ├── lib/format.js     # moneda Bs, fechas y etiquetas de estado
    │   └── styles.css        # diseño completo (sin frameworks)
    └── vite.config.js
```

---

## 7. Configuración

### Variables de Docker (`.env` en la raíz)

| Variable | Por defecto | Para qué |
|---|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `postgres` / `postgres` / `delifood` | Credenciales de la base |
| `POSTGRES_PORT` | `5432` | Puerto del host para conectarte con un cliente SQL |
| `APP_PORT` | `4000` | Puerto público de la web |
| `JWT_SECRET` | (cambiar) | Firma de los tokens de sesión |
| `CLIENT_ORIGIN` | `http://localhost:4000` | Origen permitido por CORS |
| `DELIVERY_FEE_CENTS` | `1500` | Costo de envío (Bs 15,00) |
| `FREE_DELIVERY_FROM_CENTS` | `20000` | Envío gratis desde Bs 200,00 |
| `TZ` | `America/La_Paz` | Zona horaria |

Los cambios de `APP_PORT`, envío o `JWT_SECRET` requieren `docker compose up -d` (recrear el
contenedor). Los cambios de contraseña de PostgreSQL **no** se aplican a un volumen existente:
hay que hacer `docker compose down -v` y volver a levantar (se pierden los datos).

El API acepta la base de datos de dos formas: `DATABASE_URL` (desarrollo local) o las variables
sueltas `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` (lo que usa Docker). Con las
variables sueltas la contraseña puede contener `@`, `:` o `/` sin romper nada.

### Ajustar el catálogo y los planes

- **Desde el panel** (`/admin` → Productos): lo normal para el día a día.
- **Datos iniciales**: `server/src/db/seed.js` (15 productos y 3 planes). El seed es idempotente,
  así que puedes volver a ejecutarlo sin duplicar nada.

---

## 8. Problemas comunes

| Síntoma | Causa y solución |
|---|---|
| `port is already allocated` al levantar | Otro PostgreSQL usa el 5432. Cambia `POSTGRES_PORT` en `.env` o detén el servicio local de PostgreSQL. |
| `password authentication failed for user "postgres"` | Cambiaste `POSTGRES_PASSWORD` con el volumen ya creado. `docker compose down -v` y reconstruye. |
| La web carga pero las peticiones fallan | Revisa `CLIENT_ORIGIN` y los logs: `docker compose logs -f app`. |
| `ECONNREFUSED` al API en desarrollo local | La base no está arriba (`docker compose up -d db`) o falta `server/.env`. |
| El contenedor `app` reinicia en bucle | Mira el log del entrypoint: suele ser la conexión a la base o una migración fallida. |
| Quiero empezar de cero | `docker compose down -v && docker compose up -d --build`. |
| Cambié el frontend y no veo cambios | Con Docker: `docker compose up -d --build`. Con Vite: recarga automática. |

---

## 9. Antes de publicar en producción

1. `JWT_SECRET` largo y aleatorio, y `POSTGRES_PASSWORD` distinta de `postgres`.
2. Cambiar las contraseñas de las cuentas demo o borrarlas.
3. Servir detrás de HTTPS (Nginx, Caddy o el proxy de tu hosting) apuntando al puerto `APP_PORT`.
4. Respaldos de la base:
   ```powershell
   docker compose exec db pg_dump -U postgres delifood > respaldo_delifood.sql
   ```
5. Revisar que los datos de contacto del pie de página (`client/src/components/Layout.jsx`) sean
   los reales del negocio.
