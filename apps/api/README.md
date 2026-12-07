## Desarrollo

Desde esta carpeta, ejecuta `pnpm run dev` para iniciar NestJS en modo watch. Desde la raíz del monorepo puedes usar `pnpm dev:api` o `pnpm dev` para levantar también el frontend.

Para servir la web compilada desde NestJS, ejecuta desde la raíz `pnpm --filter web build --configuration production,docker` y después inicia la API. Abre `http://localhost:3000`; las rutas de Angular también funcionan al recargar. La compilación usa el mismo origen para las peticiones a la API. Por defecto NestJS busca los archivos en `apps/web/dist/web/browser`; `WEB_DIST_DIR` permite indicar otro directorio absoluto.

## Ejecutar la API con Docker

Desde la raíz del monorepo, copia `apps/api/.env.example` a `apps/api/.env` y configura `JWT_SECRET`, `RESEND_API_KEY`, `MAIL_FROM`, las opciones de almacenamiento y las credenciales iniciales `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD`. La contraseña debe tener entre 8 y 128 caracteres. No subas este archivo ni compartas los secretos.

```bash
docker compose --env-file apps/api/.env -f apps/api/docker-compose.yml --profile api up --build
```

La web estará en `http://localhost:3000`, la API en `/api/v1` y Swagger en `/docs`. La imagen de la API incluye la compilación del frontend. El contenedor espera a PostgreSQL, aplica las migraciones pendientes y crea un administrador solo cuando no existe otro administrador activo; luego inicia la API. Si el correo indicado ya pertenece a otra cuenta, el arranque falla sin modificarla. Una vez creado el administrador puedes quitar las variables `ADMIN_*`. Si fallan las migraciones o la inicialización, la API no arranca. Los arranques simultáneos de esta imagen se coordinan mediante bloqueos de PostgreSQL. Configura `APP_URL` y `FRONTEND_CALLBACK_URL` con la URL pública del frontend y, para imágenes locales, `IMAGE_LOCAL_BASE_URL` con esa URL seguida de `/uploads/products`.

El perfil `api` mantiene el uso anterior de Compose para iniciar solo PostgreSQL. `API_PORT` cambia el puerto expuesto de la API y `POSTGRES_PORT` el de PostgreSQL. La conexión entre contenedores utiliza `DB_USERNAME`, `DB_PASSWORD` y `DB_DATABASE` del archivo `.env`; el host y puerto internos se configuran automáticamente. Si defines `POSTGRES_USER`, `POSTGRES_PASSWORD` o `POSTGRES_DB`, deben coincidir con las variables `DB_*`. Los datos y las imágenes locales utilizan volúmenes persistentes. Las variables de PostgreSQL solo inicializan un volumen nuevo; cambiar contraseñas en `.env` no actualiza usuarios existentes.

La imagen se puede construir por separado con `docker build -f apps/api/Dockerfile -t restaurante-api .`. Al ejecutarla directamente, proporciona las variables de entorno y conecta el contenedor a una base PostgreSQL accesible.

### Frontend y API juntos

Con el mismo archivo `apps/api/.env` configurado, inicia también el frontend:

```bash
docker compose --env-file apps/api/.env -f apps/api/docker-compose.yml --profile web up --build
```

Abre `http://localhost:4200`; `WEB_PORT` permite cambiar el puerto publicado. Nginx entrega la aplicación y redirige `/api/` y `/uploads/` a la API, incluyendo las conexiones WebSocket. Para enlaces de correo y Google, configura `APP_URL` y `FRONTEND_CALLBACK_URL` con la URL pública del frontend; si usas imágenes locales, configura `IMAGE_LOCAL_BASE_URL` con esa misma URL seguida de `/uploads/products`.

La imagen del frontend también se construye con `docker build -f apps/web/Dockerfile -t restaurante-web .`. Su configuración Nginx espera que la API sea accesible con el nombre `api` en la red del contenedor.

## Migraciones TypeOrm

```bash
pnpm run migration:create -- NombreMigracion
pnpm run migration:generate -- NombreMigracion
pnpm run migration:show
pnpm run migration:run
pnpm run migration:revert
pnpm run migration:drop -- --confirm=nombre_base_datos
```

`migration:drop` elimina el esquema de la base indicada y no se permite en producción. Desde la raíz del monorepo, usa los mismos scripts como `pnpm run migration:create -- NombreMigracion`; agrega `-- NombreMigracion` a `create` o `generate` cuando corresponda.

## Almacenamiento de imágenes de productos

`IMAGE_STORAGE_PROVIDER` selecciona `cloudinary` (predeterminado) o `local`. Para Cloudinary configura `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`; las credenciales se validan al subir o eliminar una imagen. No publiques el secreto.

Para almacenamiento local configura `IMAGE_LOCAL_DIR` (por defecto `./uploads/products`) y `IMAGE_LOCAL_BASE_URL` con la URL pública que apunta a `/uploads/products`. El proceso necesita permisos de escritura; usa un volumen persistente compartido entre instancias y asegúrate de que el proxy exponga esa ruta. Cambiar de proveedor no migra las imágenes existentes.

## Autenticación y usuarios

Inicia la API y abre Swagger en `http://localhost:3000/docs` (ajusta el puerto si cambiaste `PORT`). Para crear el primer usuario, abre **Autenticación y usuarios → POST /api/v1/auth/register**, pulsa **Try it out**, introduce nombre, correo y una contraseña de 8 a 128 caracteres, y ejecuta la solicitud.

Luego utiliza **POST /api/v1/auth/login** con el mismo correo y contraseña. Para probar **GET /api/v1/auth/me**, copia el `accessToken` de la respuesta y colócalo en **Authorize**. El registro es público y devuelve los datos del usuario sin contraseña.

### Listado de usuarios

Inicia sesión con una cuenta de rol `ADMIN` y abre **Administración → Usuarios** en el frontend (`/admin/usuarios`). Las cuentas registradas públicamente no reciben permisos de administrador.

El listado usa `GET /api/v1/users` con el token Bearer. Puedes probarlo desde Swagger, por ejemplo con `page=1&limit=10&search=ana&role=CLIENTE&emailVerified=false`. Los filtros son opcionales y la API pagina los resultados ya filtrados. Cada fila incluye el correo, rol, verificación y los datos de contacto básicos de la persona; no incluye documento, fecha de nacimiento ni domicilio.

Con PostgreSQL de pruebas configurado y las migraciones aplicadas, ejecuta `npm run test:e2e -- test/users-list.e2e-spec.ts` para comprobar el endpoint.

## Verificación de correo con Resend

1. Crea una cuenta en Resend y verifica un dominio de envío mediante los registros DNS indicados por Resend. Para las restricciones del dominio de prueba, consulta la documentación de Resend.
2. Crea una API key y configura en `.env` `RESEND_API_KEY` y `MAIL_FROM`, por ejemplo `MAIL_FROM=Restaurante <cuentas@tudominio.com>`. No compartas ni subas la clave al repositorio.
3. Configura `APP_URL` con la URL pública del frontend (por defecto `http://localhost:4200`). Reinicia la API y registra un usuario o solicita el reenvío después de iniciar sesión.

Si ambas variables de Resend están ausentes fuera de producción, se usa un transporte de desarrollo que escribe el enlace en los logs de nivel debug. Si falta solo una variable, o faltan ambas en producción, la API no inicia. El registro puede completarse si falla el envío; el usuario puede solicitar un nuevo enlace después de iniciar sesión.

Los enlaces vencen después de 24 horas. Sus tokens se guardan actualmente en memoria, se pierden al reiniciar y no se comparten entre instancias; producción requiere un `EmailTokenStore` persistente compartido.

## Recuperación de contraseña

En la pantalla de inicio de sesión, selecciona «¿Olvidaste tu contraseña?» y solicita un enlace. La respuesta es la misma exista o no la cuenta. El enlace vence en una hora y solo se puede usar una vez. Al completar el cambio se puede iniciar sesión con la nueva contraseña.

El envío utiliza la configuración de Resend y `APP_URL` descrita arriba; en desarrollo sin credenciales, el enlace aparece en los logs de nivel debug. Los tokens de recuperación se guardan en memoria: se pierden al reiniciar y no se comparten entre instancias. En producción se necesita un `EmailTokenStore` persistente compartido. Los JWT ya emitidos pueden seguir siendo válidos hasta su vencimiento (una hora). Configura también límites de solicitudes en el despliegue para evitar abuso.

## Inicio de sesión con Google

Crea un cliente OAuth de tipo aplicación web en Google Cloud y registra exactamente `http://localhost:3000/api/v1/auth/oidc/google/callback` como URI de redirección autorizada. Configura `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` y `FRONTEND_CALLBACK_URL` según `.env.example`, ejecuta `npm run migration:run` y reinicia la API. En modo de prueba de Google, agrega los usuarios de prueba. No subas las credenciales.

La API está bajo `/api/v1`. El frontend accede directamente a la API mediante CORS, sin proxy. En el frontend configura `API_BASE` en `src/app/features/auth/auth.service.ts` para el entorno de despliegue; en desarrollo apunta a `http://localhost:3000/api/v1`. Agrega otros orígenes permitidos a `CORS_ORIGINS`. El navegador inicia el flujo en `/auth/oidc/google/login`, Google vuelve a la API y esta redirige al frontend con un código de un solo uso. El frontend canjea ese código por un JWT con una cookie temporal HttpOnly. Frontend y API deben compartir sitio (por ejemplo localhost con distintos puertos, o subdominios HTTPS del mismo dominio) para que funcione la cookie SameSite=Lax.

Los flujos temporales se guardan en PostgreSQL. Un correo ya registrado solo se vincula automáticamente si está verificado tanto en Google como en la aplicación. Una cuenta nueva creada con Google puede establecer contraseña mediante recuperación. La ruta protegida `/auth/oidc/google/link` permite vincular desde una sesión local autenticada.
