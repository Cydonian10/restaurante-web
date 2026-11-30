# Restaurante

Monorepo pnpm con dos aplicaciones independientes:

- `apps/web`: frontend Angular.
- `apps/api`: API NestJS.
- `specs/`: especificaciones compartidas entre las aplicaciones.

Cada aplicación conserva sus propias dependencias y scripts. El workspace mantiene un único `pnpm-lock.yaml` en la raíz.

## Requisitos

- Node.js compatible con Angular 22 y NestJS 12.
- pnpm 12.23.0, fijado en `package.json` mediante `packageManager`.

## Instalación y desarrollo

Desde la raíz del repositorio:

```bash
pnpm install
pnpm dev:web
pnpm dev:api
```

Los comandos de desarrollo se ejecutan por separado; inicia cada uno en su propia terminal.

## Compilación y pruebas

```bash
pnpm build:web
pnpm build:api
pnpm test:web
pnpm test:api
```

También están disponibles `pnpm build` y `pnpm test` para ejecutar los scripts respectivos en los paquetes del workspace.

## Migraciones de la API

Desde la raíz, los scripts propios de la API se ejecutan con su filtro:

```bash
pnpm --filter api run migration:create -- NombreMigracion
pnpm --filter api run migration:generate -- NombreMigracion
pnpm --filter api run migration:show
pnpm --filter api run migration:run
pnpm --filter api run migration:revert
```

Consulta los README de cada aplicación para configuración y flujos específicos.
