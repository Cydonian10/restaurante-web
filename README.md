# Restaurante

Monorepo pnpm con dos aplicaciones independientes:

- `apps/web`: frontend Angular.
- `apps/api`: API NestJS.
- `packages/contracts`: tipos e interfaces compartidos entre frontend y API.
- `specs/`: especificaciones compartidas entre las aplicaciones.

Cada aplicación conserva sus propias dependencias y scripts. Ambas consumen los contratos de `packages/contracts` mediante el alias TypeScript `@restaurante/contracts`. El workspace mantiene un único `pnpm-lock.yaml` en la raíz.

## Requisitos

- Node.js compatible con Angular 22 y NestJS 12.
- pnpm 12.23.0, fijado en `package.json` mediante `packageManager`.

## Instalación y desarrollo

Desde la raíz del repositorio:

```bash
pnpm install
pnpm dev
```

`pnpm dev` levanta ambas aplicaciones en paralelo. Para iniciar solo una, usa `pnpm dev:web` o `pnpm dev:api` desde la raíz; dentro de una app, usa `pnpm run dev`.

## Compilación y pruebas

```bash
pnpm build:web
pnpm build:api
pnpm test:web
pnpm test:api
```

También están disponibles `pnpm build` y `pnpm test` para ejecutar los scripts respectivos en los paquetes del workspace.

## Migraciones de la API

Desde la raíz, puedes ejecutar las migraciones directamente; los nombres y argumentos se reenvían a los scripts de `apps/api`:

```bash
pnpm run migration:create -- NombreMigracion
pnpm run migration:generate -- NombreMigracion
pnpm run migration:show
pnpm run migration:run
pnpm run migration:revert
pnpm run migration:drop -- --confirm=nombre_base_datos
```

`migration:drop` elimina el esquema de la base indicada y no se permite en producción. Revisa el nombre antes de confirmar.

Consulta los README de cada aplicación para configuración y flujos específicos.
