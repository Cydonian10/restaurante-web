# SPEC 01 — Tablero de cocina en tiempo real

> **Status:** Aprobado
> **Depends on:** Ninguna
> **Date:** 2026-11-29
> **Objective:** Permitir que cocina avance cada plato por sus cuatro estados en un tablero con arrastrar y soltar, mientras los pedidos y cambios se sincronizan en tiempo real y MOZO puede marcar la entrega desde Mesas y zonas.

## Scope

**In:**

- Crear una pantalla de cocina accesible para los roles `ADMIN` y `COCINA`, con columnas `Pendiente`, `En preparación`, `Listo para servir` y `Entregado`.
- Mostrar cada unidad de pedido como un elemento individual, sin agrupar platos iguales.
- Permitir que el tablero mueva una unidad únicamente al estado inmediatamente siguiente mediante Angular CDK drag and drop.
- Aplicar las transiciones válidas también en el backend: `PENDING → IN_PREPARATION → READY → DELIVERED`.
- Permitir que `ADMIN` y `COCINA` actualicen los tres pasos desde el tablero. Permitir que `MOZO` actualice únicamente `READY → DELIVERED` desde el detalle de pedidos en Mesas y zonas.
- Publicar por WebSocket los pedidos nuevos y cambios de estado. Permitir conexiones solo a `ADMIN` y `COCINA`, autenticadas con el JWT existente.
- Cargar el tablero desde la API al abrirlo y al reconectar el socket. Mostrar la desconexión y los intentos de reconexión; consultar la API periódicamente solo mientras el socket esté desconectado.
- Reflejar un cambio confirmado por la API en la interfaz y propagarlo a las demás pantallas conectadas.
- Excluir unidades `CANCELLED` del tablero. Incluir las unidades entregadas mientras su atención continúe abierta.

**Out of scope (for future specs):**

- Notificaciones sonoras, impresión de comandas o temporizadores/SLA de preparación.
- Cambios de estados de pago, cierre de atención o cancelación de pedidos desde el tablero.
- Sincronización en tiempo real de otras pantallas o recursos fuera de pedidos y estados de platos.

## Data model

No se agregan entidades ni columnas. Se reutilizan `OrderItem.status`, `OrderItem.deliveredAt`, los estados de `OrderItemStatus` y la relación actual de unidad, pedido, atención y selección de menú.

La consulta de cocina expone las unidades activas con `id`, `orderId`, `productName`, `status`, `createdAt`, selección de menú cuando existe, y contexto de servicio (`tableNumber`, `zoneName`, `customerDisplayName`). Estos datos se derivan de las relaciones actuales; no se guardan duplicados.

El contrato de cambio de estado recibe el estado destino y responde con la unidad actualizada. El evento `order.item.status-changed` contiene la unidad actualizada; el evento `order.created` contiene el pedido creado con sus unidades. Los eventos incluyen identificadores y datos existentes necesarios para ubicar el plato en el tablero.

## Implementation plan

1. En `apps/api/src/orders`, añadir consulta de cola de cocina para unidades de atenciones abiertas, endpoint de actualización individual y comando CQRS. Validar transición con estado actual en la base de datos; registrar `deliveredAt` al entrar en `DELIVERED` y limpiarlo para los otros estados. Proteger transiciones por rol: `ADMIN` y `COCINA` solo avanzan un paso; `MOZO` solo puede marcar `READY → DELIVERED`. El API existente continúa funcionando y la cola queda consultable por HTTP.
2. En el módulo de pedidos de NestJS, emitir `order.created` y `order.item.status-changed` después de confirmar la operación en base de datos. Autenticar el WebSocket con JWT y admitir únicamente `ADMIN` y `COCINA`. Una conexión inválida o de rol distinto no recibe datos de cocina.
3. En `apps/web/src/app/cocina`, crear el servicio de cola y conexión WebSocket. Cargar la cola al inicio y al reconectar; al desconectarse, mostrar el estado de conexión y activar consulta periódica de respaldo. Incorporar los eventos recibidos en la misma cola sin duplicar unidades.
4. Añadir la ruta y acceso por rol en `apps/web/src/app/app.routes.ts` y el enlace correspondiente en `apps/web/src/app/layouts/admin/admin.ts`. Construir el tablero de cuatro columnas usando Angular CDK drag and drop. En cada movimiento, solicitar al API el siguiente estado y restaurar visualmente la unidad si la solicitud falla o el servidor rechaza la transición.
5. Actualizar el detalle en `apps/web/src/app/mesas-zonas/components/detalle-pedidos-mesa` para que `MOZO` pueda marcar como entregada cada unidad `READY`. Tras la respuesta del API, actualizar el detalle de la mesa; el evento WebSocket actualizará los tableros conectados. Mantener la acción no disponible para otros estados.

## Acceptance criteria

- [ ] `ADMIN` y `COCINA` pueden abrir el tablero; otros roles reciben acceso denegado tanto por ruta como por API/WebSocket.
- [ ] El tablero presenta cuatro columnas y muestra cada unidad del pedido como elemento individual, con nombre del producto, número de mesa, zona y cliente para identificar dónde servirlo.
- [ ] Arrastrar una unidad a la columna siguiente persiste el nuevo estado y no modifica las otras unidades del pedido.
- [ ] El tablero impide saltos y retrocesos; el backend rechaza también solicitudes que intenten esas transiciones.
- [ ] `MOZO` puede marcar como entregada una unidad `READY` desde Mesas y zonas; no puede modificar los otros estados.
- [ ] Al pasar a `DELIVERED`, `deliveredAt` se registra; en estados anteriores permanece nulo.
- [ ] Un pedido nuevo aparece en los tableros conectados sin recargar la página.
- [ ] Un cambio de estado aparece en los tableros conectados; después de la acción de MOZO, el detalle de Mesas y zonas muestra la respuesta actualizada del API.
- [ ] Al perder WebSocket se muestra el estado desconectado; al reconectar se recupera la cola desde la API y se detiene el sondeo de respaldo.
- [ ] Un error al guardar un movimiento devuelve el elemento a su columna confirmada y comunica el error.
- [ ] Un pedido cancelado no aparece en la cola; una unidad entregada permanece visible hasta que se cierre su atención.

## Decisions

- **Sí:** mover unidades individuales. La cantidad de un mismo plato puede avanzar en momentos diferentes.
- **Sí:** permitir solo transiciones contiguas y validarlas en el backend para que ninguna interfaz pueda saltarse pasos.
- **Sí:** usar Angular CDK drag and drop, ya instalado y utilizado en el proyecto.
- **Sí:** usar WebSocket para los eventos de pedidos y estados, autenticado con el JWT existente.
- **Sí:** recuperar la cola por HTTP tras reconexión y sondear solo durante desconexiones para tolerar interrupciones.
- **Sí:** permitir a `MOZO` completar la entrega desde Mesas y zonas. Su permiso se limita a la transición final.
- **No:** agregar columnas de estado o una tabla de historial para esta funcionalidad; el estado y la fecha de entrega ya existen en `order_items`.
- **No:** permitir botones de avance en el tablero; los movimientos de cocina se hacen con drag and drop y el servidor aplica la misma secuencia.

## Risks

| Riesgo                                                               | Mitigación                                                                                                                                                             |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dos usuarios intentan cambiar la misma unidad a la vez.              | Comprobar el estado actual en la operación de escritura y rechazar el estado esperado que ya cambió; actualizar la pantalla mediante el evento o la respuesta del API. |
| El WebSocket no está disponible o se pierde un evento.               | Recuperar la cola desde HTTP al reconectar y mantener sondeo periódico únicamente durante la desconexión.                                                              |
| Un movimiento optimista queda desincronizado al fallar la escritura. | Restaurar el estado confirmado y mostrar un error accionable.                                                                                                          |

## What is **not** in this spec

- Sonidos, impresión, métricas de tiempos o alertas de demora.
- Cambios en pagos, cierre de atenciones o cancelación de unidades.
- Actualizaciones en tiempo real de pantallas que no sean el tablero de cocina y el detalle de Mesas y zonas.
