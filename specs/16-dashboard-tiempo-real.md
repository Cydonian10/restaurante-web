# SPEC 16 — Actualización en tiempo real del dashboard

> **Estado:** Aprobado
> **Depende de:** `specs/15-dashboard-operativo.md`
> **Fecha:** 2026-12-02
> **Objetivo:** Actualizar el dashboard de `ADMIN` cuando cambien mesas, productos, pedidos o pagos mediante avisos WebSocket y consultas del resumen vigente.

## Alcance

**Incluye:**

- Añadir un canal WebSocket autenticado con JWT para el dashboard, accesible únicamente a `ADMIN`.
- Publicar un evento de invalidación `dashboard.changed` después de confirmar cambios que afecten cualquiera de sus métricas: apertura o cierre de atenciones, cambios de estado o disponibilidad de mesas, alta, baja o disponibilidad de productos, creación de pedidos, entrega o anulación de unidades y registro de pagos.
- Enviar el evento después de confirmar las transacciones para que una consulta posterior siempre lea el estado persistido.
- Al recibir `dashboard.changed`, volver a consultar el resumen y el gráfico del periodo seleccionado mediante los endpoints de SPEC 15. El WebSocket no envía ni conserva los valores agregados.
- Conectar al abrir el dashboard y cerrar la conexión al salir de la página.
- Reconectar automáticamente después de una desconexión. Al reconectar, consultar de nuevo el resumen y el gráfico para recuperar cambios ocurridos mientras el cliente estuvo desconectado.
- Conservar los últimos datos recibidos y permitir la actualización manual mientras el canal esté desconectado. Mostrar el estado de conexión.
- Evitar consultas periódicas de respaldo; una consulta automática ocurre al abrir, al recibir una invalidación y al reconectar.

**Fuera de alcance:**

- Cambiar las reglas o el contenido de las métricas, tarjetas y gráfico definidos en `specs/15-dashboard-operativo.md`.
- Sincronizar el tablero de cocina u otras pantallas.
- Garantizar entrega de eventos durante una desconexión mediante cola persistente. La consulta al reconectar recupera el estado vigente.
- Actualizar datos por WebSocket en navegadores que no tengan abierta la página del dashboard.

## Modelo de datos

No se agregan entidades ni columnas. Ampliar `packages/contracts/src/dashboard.d.ts` con el evento no persistente:

```ts
export interface DashboardChangedEventDto {
  event: "dashboard.changed";
  data: null;
}
```

El cliente se autentica enviando `{ event: "authenticate", data: { token } }`, conforme al protocolo existente. El servidor responde `authenticated` y transmite `dashboard.changed` sin valores agregados ni información de pedidos, personas o pagos.

## Plan de implementación

1. Crear un gateway WebSocket para `/api/v1/dashboard/events` con el protocolo JWT existente y autorización exclusiva de `ADMIN`. Cerrar conexiones con token inválido, expirado o de otro rol.
2. Publicar `dashboard.changed` tras las operaciones confirmadas de atención y mesas que cambien su disponibilidad u ocupación.
3. Publicar el mismo evento tras alta, baja y cambio de disponibilidad de productos, y tras crear pedidos, entregar o anular unidades y registrar pagos.
4. Ampliar los contratos compartidos con `DashboardChangedEventDto` e implementar en Angular el servicio de conexión, autenticación, escucha y cierre al abandonar la ruta.
5. Integrar la invalidación con las consultas de SPEC 15. Al recibir eventos, coalescer consultas simultáneas si fuera necesario y mantener visible el último resumen ante una desconexión o un error de red.
6. Implementar reconexión automática, consulta de sincronización al recuperar la conexión e indicador del estado conectado/desconectado. Mantener el botón manual de actualización y no iniciar polling periódico.

## Criterios de aceptación

- [ ] Solo usuarios `ADMIN` pueden completar la autenticación del canal; los demás roles y tokens inválidos reciben cierre de conexión.
- [ ] Las operaciones exitosas que cambian mesas, productos, pedidos o pagos producen `dashboard.changed` después de persistir el cambio.
- [ ] Una operación fallida o rechazada no produce una invalidación.
- [ ] El evento no incluye importes, datos de clientes ni el contenido del resumen; el cliente vuelve a consultar la API autorizada.
- [ ] Con el dashboard abierto, los cambios publicados actualizan todas las tarjetas y el gráfico del periodo seleccionado.
- [ ] Al salir de la ruta, el navegador cierra el WebSocket y deja de procesar sus eventos.
- [ ] Ante una desconexión, se conservan las métricas visibles, se indica el estado y sigue disponible el botón manual `Actualizar`.
- [ ] Al recuperar la conexión, el cliente se autentica, solicita una consulta actualizada y muestra el estado conectado.
- [ ] El dashboard no ejecuta consultas periódicas; las consultas automáticas ocurren al entrar, al recibir eventos y al reconectar.
- [ ] Las pruebas pertinentes de autorización, publicación posterior a transacción, reconexión e integración web, y las compilaciones de API y web, pasan.

## Decisiones

- **Sí:** enviar una invalidación sencilla y volver a consultar el resumen agregado; la API sigue siendo la fuente del estado vigente.
- **Sí:** un evento compartido para cambios de mesas, productos, pedidos y pagos, porque todos pueden alterar las métricas.
- **Sí:** conservar los datos durante una desconexión y volver a sincronizar una vez reconectado.
- **Sí:** conservar la actualización manual como alternativa y eliminar el polling periódico.
- **No:** transmitir el resumen completo por WebSocket ni guardar eventos en una cola persistente.
- **No:** reutilizar los eventos de cocina como contrato del dashboard; su audiencia y datos son distintos.

## Riesgos

- Cada operación que cambie una métrica debe publicar el evento después de confirmar la transacción; omitir un punto de escritura puede dejar el panel desactualizado hasta la siguiente reconexión o actualización manual.
- Las reconexiones y varios cambios rápidos pueden generar consultas duplicadas; el cliente debe consolidar solicitudes concurrentes y mantener coherente el periodo seleccionado.

## Qué no incluye esta especificación

- Métricas nuevas, cambios al gráfico, almacenamiento de analítica o sincronización de otras pantallas.
- Polling periódico, cola persistente de eventos ni envío de datos agregados por WebSocket.
