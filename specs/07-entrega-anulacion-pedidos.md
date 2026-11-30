# SPEC 07 — Entrega y anulación de pedidos

> **Estado:** Implementado
> **Dependencias:** `specs/mesas-zonas/05-pedidos-por-cliente.md`, `specs/cocina/06-tablero-de-cocina-en-tiempo-real.md`
> **Fecha:** 2026-11-30
> **Objetivo:** Permitir que ADMIN y MOZO registren entregas y anulen unidades pendientes desde Mesas y zonas, manteniendo informado al tablero de cocina.

## Alcance

**Incluye:**

- Permitir a `ADMIN` y `MOZO` marcar unidades `READY` como `DELIVERED` solo desde Mesas y zonas. Cocina prepara hasta `READY` y no marca entregas.
- Permitir a esos roles anular una o varias unidades `PENDING`, o solicitar la anulación de un pedido completo. En este último caso anular solo sus unidades pendientes e informar cuáles no se pudieron anular.
- Exigir motivo de anulación y conservar usuario y fecha por unidad. Identificar el estado como «Anulado» en la interfaz.
- Actualizar los totales provisionales y comunicar a cocina los cambios confirmados. Mantener las unidades anuladas en el historial del detalle.
- Validar roles, estados y concurrencia en la API; comunicar errores y actualizar la información si otro usuario cambió el estado.

**Fuera de alcance:**

- Anular unidades en preparación, listas o entregadas; devoluciones y correcciones posteriores.
- Cobros, cuentas pagadas y cierre automático de la atención, definidos en `specs/08-pago-clientes-cierre-mesa.md`.

## Modelo de datos

`OrderItem` conserva `status`, `deliveredAt` y el estado existente `CANCELLED`. Incorporar `cancellationReason`, `cancelledAt` y `cancelledByUserId`, con referencia al usuario que ejecuta la acción. Se registran únicamente para unidades anuladas; las unidades históricas sin anulación conservan valores nulos. Crear una migración para las columnas y su referencia.

La anulación usa el estado real en base de datos y serializa las operaciones frente al avance de cocina. La anulación de varias unidades de un pedido confirma las unidades que aún estén pendientes y devuelve los identificadores y estados de las que no fueron anuladas. El motivo no vacío se aplica a cada unidad anulada. La respuesta y los eventos se producen tras confirmar la transacción.

## Plan de implementación

1. Añadir datos de auditoría de anulación y migración en `apps/api/src/orders/entities/` y la carpeta de migraciones existente.
2. Ajustar la transición de entrega en `apps/api/src/orders/commands/advance-order-item/` y el tablero `apps/web/src/app/cocina/`: `COCINA` solo avanza hasta `READY`; `ADMIN` y `MOZO` entregan desde Mesas y zonas. La API deniega la entrega al rol `COCINA`.
3. Incorporar una operación autorizada y transaccional en `apps/api/src/orders/` para anular unidades pendientes, registrar motivo, usuario y fecha, responder con resultados parciales e informar a cocina después del commit.
4. Actualizar contratos en `packages/contracts/` y el servicio y detalle de `apps/web/src/app/mesas-zonas/` para entregar como `ADMIN` o `MOZO`, seleccionar unidades o un pedido, solicitar motivo y mostrar resultados, totales y errores.
5. Adaptar el tablero de cocina para retirar unidades anuladas al recibir el evento y recuperarlas correctamente mediante la consulta existente al reconectar.

## Criterios de aceptación

- [x] `ADMIN` y `MOZO` entregan una unidad lista desde Mesas y zonas; ningún otro estado se entrega y `COCINA` no puede ejecutar la transición en la API ni en el tablero.
- [x] El tablero permite preparar hasta `READY` y no ofrece mover unidades a `DELIVERED`; mantiene visibles las entregadas mientras la atención esté abierta.
- [x] `ADMIN` y `MOZO` pueden anular unidades pendientes con motivo obligatorio; se guardan motivo, usuario y fecha para cada unidad anulada.
- [x] La API rechaza la anulación de una unidad que ya no está pendiente y no altera su estado ni auditoría.
- [x] Al anular un pedido mixto se anulan solo las unidades pendientes y se informa cuáles no se anularon; otros pedidos no cambian.
- [x] Las unidades anuladas permanecen identificables en el detalle, no se suman al total y desaparecen del tablero conectado; la recarga conserva el resultado.
- [x] Una carrera entre preparación y anulación no permite ambas transiciones sobre la misma unidad; el cliente recibe el resultado confirmado o un conflicto claro.
- [x] Las pruebas pertinentes de permisos, transiciones, concurrencia, interfaz y sincronización, y las compilaciones de API y web, pasan.

## Decisiones

- **Sí:** entrega desde Mesas y zonas por `ADMIN` y `MOZO`; cocina termina en listo.
- **Sí:** anular solo unidades pendientes, porque una preparación iniciada puede haber consumido insumos.
- **Sí:** mantener motivo y responsable por unidad y permitir resultado parcial al anular un pedido mixto.
- **No:** anular productos ya en preparación o entregados; su corrección requiere otro flujo.

## Riesgos

- Una anulación simultánea con el inicio de preparación debe resolverse mediante bloqueos y comprobación del estado persistido.
- La desconexión de cocina puede retrasar la visualización; la recarga existente recupera el estado confirmado.

## Qué no incluye esta especificación

- Pago, cierre de atención, devoluciones, cancelación de unidades no pendientes y comprobantes.
