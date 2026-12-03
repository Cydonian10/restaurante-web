# SPEC 15 — Dashboard operativo

> **Estado:** Implementado
> **Depende de:** `specs/03-gestion-productos.md`, `specs/05-zonas-mesas-atenciones.md`, `specs/07-pedidos-menus-entregas.md`, `specs/13-pago-clientes-cierre-mesa.md`
> **Fecha:** 2026-12-02
> **Objetivo:** Mostrar a `ADMIN` un resumen operativo del restaurante y los diez platos más vendidos con filtros de semana, mes y año.

## Alcance

**Incluye:**

- Crear la ruta `/admin/dashboard` y una opción `Dashboard` en el menú principal, visibles solo para `ADMIN`.
- Consultar desde la API un resumen de mesas libres y ocupadas, productos activos, pedidos pendientes, pedidos entregados hoy y ventas cobradas hoy.
- Definir mesa libre como una mesa activa, no fuera de servicio y sin atención abierta. Definir mesa ocupada como una mesa activa con atención abierta. Excluir las mesas fuera de servicio de ambos conteos.
- Contar como producto activo cada producto disponible que no esté dado de baja.
- Contar como pedido pendiente cada pedido actual que tenga al menos una unidad en `PENDING`, `IN_PREPARATION` o `READY`, sin limitar la fecha de creación. Un pedido con unidades entregadas y otras pendientes sigue contando como pendiente.
- Contar como entregado hoy cada pedido con al menos una unidad entregada y cuyas unidades no anuladas estén todas entregadas durante el día calendario actual de `America/Lima`. Excluir pedidos anulados por completo.
- Mostrar ventas cobradas hoy como la suma de los importes de pagos registrados hoy, en soles y con todos los medios de pago.
- Mostrar con Chart.js un gráfico de barras horizontales con hasta diez productos de mayor cantidad de unidades entregadas. Incluir solo `PLATO_FONDO`, `MENU` y `POSTRE`; excluir bebidas y extras.
- Permitir filtrar el gráfico por semana, mes o año calendario actuales de `America/Lima`. La semana empieza el lunes. El ranking suma unidades entregadas dentro del periodo seleccionado.
- Cargar el resumen y el gráfico al abrir la página y ofrecer un botón `Actualizar` que vuelva a consultar ambos. Mostrar estados de carga, error y ausencia de resultados.
- Crear contratos compartidos para el resumen, el periodo y los resultados del gráfico.
- Restringir los endpoints del dashboard a `ADMIN`.

**Fuera de alcance:**

- Actualización automática por WebSocket, reconexión y estado de conexión; se especifican en `specs/16-dashboard-tiempo-real.md`.
- Gestión o consulta de inventario y cantidades en stock. El catálogo no mantiene existencias.
- Exportación, filtros por fechas personalizadas, comparación con periodos anteriores y reportes financieros detallados.
- Gráficos de ventas o cancelaciones y desglose de ingresos por medio de pago.

## Modelo de datos

No se agregan entidades ni columnas. Se reutilizan `DiningTable.active`, `DiningTable.outOfService`, las atenciones abiertas de `TableSession`, `Product.disponible` y `Product.deletedAt`, `OrderItem.status`, `OrderItem.deliveredAt` y los registros `Payment` existentes.

Ampliar `packages/contracts/src/dashboard.d.ts` con estos contratos y exportarlos desde `packages/contracts/index.d.ts`:

```ts
export type DashboardProductPeriod = "WEEK" | "MONTH" | "YEAR";

export interface DashboardSummaryDto {
  tables: { free: number; occupied: number };
  activeProducts: number;
  orders: { pending: number; deliveredToday: number };
  salesCollectedToday: string;
}

export interface DashboardTopProductDto {
  productId: string;
  productName: string;
  deliveredUnits: number;
}

export interface DashboardTopProductsDto {
  period: DashboardProductPeriod;
  startDate: string;
  endDate: string;
  items: DashboardTopProductDto[];
}
```

`startDate` y `endDate` son fechas locales inclusivas en formato `YYYY-MM-DD`. El servidor convierte los límites de cada periodo de `America/Lima` a instantes para consultar `deliveredAt`. El periodo por defecto del gráfico es la semana calendario actual. Si dos productos tienen la misma cantidad, el ranking se ordena por nombre y luego por identificador para que el resultado sea determinista. `salesCollectedToday` es una cadena decimal con dos posiciones, por ejemplo `"125.50"`.

## Plan de implementación

1. Añadir `DashboardSummaryDto` y sus contratos compartidos. Implementar `GET /dashboard/summary` en NestJS con autorización de `ADMIN` y agregaciones de mesas, productos, pedidos y pagos.
2. Añadir `/admin/dashboard`, su opción del menú exclusiva de `ADMIN` y una consulta Angular para el resumen. Mostrar las cinco tarjetas y el botón `Actualizar` con estados de carga y error.
3. Implementar `GET /dashboard/top-products?period=WEEK|MONTH|YEAR`, ampliar los contratos con resultados y límites de fechas locales, y consultar unidades entregadas por producto para el periodo calendario de Lima.
4. Incorporar `chart.js` en `apps/web` e integrar el gráfico horizontal de hasta diez productos. Añadir el selector de periodo y los estados vacío, carga y error; el botón `Actualizar` conserva el periodo seleccionado.
5. Documentar en los endpoints las respuestas y errores de autorización, y dejar ambas consultas funcionales desde la pantalla del dashboard.

## Criterios de aceptación

- [x] Solo `ADMIN` ve la opción `Dashboard` y puede abrir `/admin/dashboard`; otros roles no pueden consultar los endpoints mediante la API.
- [x] El resumen cuenta como libres las mesas activas y disponibles, como ocupadas las mesas activas con atención abierta y excluye las fuera de servicio.
- [x] El conteo de productos activos incluye productos disponibles y no dados de baja.
- [x] El conteo de pedidos pendientes incluye pedidos actuales con al menos una unidad `PENDING`, `IN_PREPARATION` o `READY`, aunque tengan otras unidades entregadas o se hayan creado antes del día actual.
- [x] Un pedido cuenta como entregado hoy solo si tiene al menos una unidad entregada y todas sus unidades no anuladas se entregaron en el día actual de Lima; un pedido completamente anulado no cuenta.
- [x] Las ventas cobradas hoy suman los pagos cuyo `paidAt` cae en el día calendario actual de Lima, incluyen todos los medios y se muestran en soles con dos decimales.
- [x] El gráfico presenta hasta diez productos ordenados por unidades entregadas e incluye `PLATO_FONDO`, `MENU` y `POSTRE`, pero excluye bebidas y extras.
- [x] Los filtros de semana, mes y año usan periodos calendario actuales de Lima; la semana va de lunes a domingo y el gráfico inicia en la semana actual.
- [x] El botón `Actualizar` vuelve a cargar el resumen y el gráfico sin borrar el periodo elegido.
- [x] La pantalla informa carga y errores recuperables, y muestra un estado vacío cuando el periodo no contiene platos entregados.
- [x] Las pruebas pertinentes de agregaciones, permisos y estados, y las compilaciones de API y web, pasan.

## Decisiones

- **Sí:** calcular las métricas en el servidor y devolver contratos agregados, para no enviar todos los pedidos al navegador.
- **Sí:** usar el día y los periodos calendario de `America/Lima`, con la semana iniciando el lunes.
- **Sí:** contar unidades entregadas como ventas de platos; los pagos registrados son la fuente de ventas cobradas.
- **Sí:** excluir bebidas y extras del ranking de platos, pero conservar menús y postres.
- **Sí:** iniciar el gráfico en la semana actual y actualizarlo junto con las tarjetas mediante acción manual.
- **No:** guardar resúmenes precalculados ni añadir tablas de analítica.
- **No:** incluir inventario, exportaciones, fechas personalizadas ni actualización WebSocket en esta especificación.

## Riesgos

- Los límites de día y periodo deben convertirse desde `America/Lima` correctamente para que los registros cerca de medianoche no aparezcan en el día equivocado.
- El conteo de pedidos debe agrupar por pedido y unidad para no duplicar pedidos que tengan varias unidades o productos relacionados.

## Qué no incluye esta especificación

- WebSockets, reconexión automática ni refresco en tiempo real.
- Gestión de stock, reportes avanzados, exportación ni comparación entre periodos.
