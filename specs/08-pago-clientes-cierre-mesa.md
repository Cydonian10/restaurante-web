# SPEC 08 — Pago por cliente y cierre de mesa

> **Estado:** Implementado
> **Dependencias:** `specs/07-entrega-anulacion-pedidos.md`, `specs/mesas-zonas/05-pedidos-por-cliente.md`, `specs/database/04-cuentas-pagos-tickets.md`
> **Fecha:** 2026-11-30
> **Objetivo:** Registrar el pago completo de cada cliente y cerrar automáticamente la atención cuando todas sus cuentas estén resueltas.

## Alcance

**Incluye:**

- Permitir a `ADMIN` y `MOZO` pagar desde Mesas y zonas la cuenta individual de un cliente cuyos productos estén entregados o anulados, aunque otros clientes sigan pidiendo.
- Registrar un único pago completo por cliente mediante efectivo o Yape. Calcular el importe en el servidor a partir de sus unidades entregadas y excluir las anuladas.
- Impedir nuevos productos en una cuenta pagada; para volver a pedir se crea otro cliente o cuenta en la misma atención abierta.
- Resolver sin pago una cuenta cuyo total sea S/ 0 cuando todos sus productos estén entregados o anulados.
- Cerrar la atención y liberar la mesa automáticamente cuando todas las unidades estén entregadas o anuladas y todas las cuentas con importe positivo estén pagadas. Esto incluye la última entrega de importe cero y la anulación del último producto cuando todo fue anulado.
- Actualizar visualmente el estado de pago y de la mesa, conservando el historial y evitando pagos duplicados o cierre prematuro ante operaciones simultáneas.

**Fuera de alcance:**

- Pagos parciales, combinados o por varias cuentas en una transacción; reembolsos y anulación de pagos.
- Tickets, comprobantes fiscales, impresión e integración con proveedores de pago.
- Anulación de productos en preparación o posteriores y los cambios de entrega y anulación cubiertos por SPEC 07.

## Modelo de datos

La entidad existente `TableSessionCustomer` representa una cuenta individual dentro de una atención. Adaptar `Payment` en `apps/api/src/orders/entities/payment.entity.ts` para referenciar esa cuenta mediante `tableSessionCustomerId` único en lugar de la restricción de un pago por `tableSessionId`. Conservar `amount`, `method` y `paidAt`; `method` utiliza `CASH` o `YAPE`. Crear la migración correspondiente. La base está en desarrollo y no existen pagos antiguos que migrar.

Una cuenta está pagada si tiene su registro `Payment`; una cuenta de total cero está resuelta sin registro de pago cuando todas sus unidades están entregadas o anuladas. El total se calcula usando `unitPrice` persistido de sus unidades `DELIVERED`, con aritmética decimal exacta. Un cliente pagado no admite nuevos pedidos ni unidades. Una cuenta sin pago puede seguir recibiendo productos mientras la atención permanezca abierta.

`TableSession.closedAt` representa el cierre. Pago, creación de pedidos, cambios de unidades y evaluación del cierre se coordinan transaccionalmente sobre la atención abierta. El último evento que resuelve una atención —pago, entrega gratuita o anulación— guarda `closedAt` en la misma transacción. La disponibilidad de la mesa se deriva de la ausencia de atención abierta. Esta regla reemplaza la cuenta única por atención prevista en `specs/database/04-cuentas-pagos-tickets.md`.

## Plan de implementación

1. Adaptar `Payment` a `TableSessionCustomer`, sus restricciones y migración; mantener el modelo operativo sin depender de pagos históricos.
2. Añadir consulta de cuentas y comando de pago en `apps/api/src/orders/`, con autorización de `ADMIN` y `MOZO`, cálculo de importe en servidor, validación de estados y prevención de pagos duplicados.
3. Proteger los comandos de creación de pedidos y unidades contra escrituras en cuentas pagadas y contra carreras con pago o cierre.
4. Implementar la evaluación transaccional del cierre en las operaciones de pago, entrega y anulación, usando `closedAt` y la consulta existente de disponibilidad de mesas.
5. Ampliar contratos y `apps/web/src/app/mesas-zonas/` con estado e importe por cliente, selección de efectivo o Yape, confirmación de pago y actualización del detalle y plano tras el cierre.

## Criterios de aceptación

- [x] `ADMIN` y `MOZO` pagan una cuenta individual con efectivo o Yape solo cuando sus unidades estén entregadas o anuladas; otros roles no pueden registrar pagos mediante API.
- [x] Un cliente puede pagar mientras otros tienen pedidos pendientes. El importe se calcula en el servidor con las unidades entregadas del cliente y excluye las anuladas.
- [x] Cada cuenta con importe positivo admite exactamente un pago completo; una solicitud de importe manipulado, pago duplicado o pago con productos pendientes se rechaza sin cambios parciales.
- [x] Una cuenta pagada rechaza productos nuevos; se puede crear otro cliente o cuenta mientras la atención siga abierta.
- [x] Una cuenta resuelta de S/ 0 no genera pago y no impide cerrar la atención.
- [x] La mesa permanece ocupada mientras exista alguna unidad pendiente o alguna cuenta de importe positivo sin pagar.
- [x] El último pago, la entrega gratuita final o la anulación final que resuelva toda la atención establece `closedAt` y libera la mesa automáticamente; si todo se anuló no se crea pago.
- [x] Las operaciones simultáneas de pago, pedido, entrega y anulación no producen duplicados, pagos incompletos ni cierre con cuentas sin resolver.
- [x] El detalle refleja estados de cuenta y errores; tras cerrar se actualiza el plano y los datos históricos permanecen guardados.
- [x] Las pruebas pertinentes de autorización, cálculo, cierre y concurrencia, y las compilaciones de API y web, pasan.

## Decisiones

- **Sí:** una cuenta y como máximo un pago completo por cliente, para que los comensales paguen por separado.
- **Sí:** efectivo o Yape, sin dividir medios; el pago de cada cliente no depende de que los demás terminen.
- **Sí:** cerrar automáticamente al resolver todas las cuentas, incluidas cuentas de valor cero sin pago.
- **Sí:** reemplazar la restricción anterior de pago único por atención; no hay pagos anteriores que migrar.
- **No:** añadir productos a una cuenta pagada; se crea otra cuenta.
- **No:** pagos parciales, reembolsos o impresión en esta entrega.

## Riesgos

- El cierre debe coordinarse con la creación concurrente de pedidos para evitar liberar una mesa con un nuevo pedido sin resolver.
- El cálculo monetario debe evitar errores de redondeo y el servidor debe ser la fuente del importe.

## Qué no incluye esta especificación

- Pagos parciales o mixtos, reembolsos, tickets, comprobantes fiscales e integración de pagos.
