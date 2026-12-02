# SPEC 14 — Ticket de pago e impresión

> **Estado:** Implementado
> **Dependencias:** `specs/13-pago-clientes-cierre-mesa.md`, `specs/08-cuentas-pagos-tickets.md`
> **Fecha:** 2026-12-01
> **Objetivo:** Generar y mostrar un ticket PDF por cada pago de cliente para imprimirlo y volver a consultarlo desde un historial.

## Alcance

**Incluye:**

- Generar en NestJS un PDF con `pdfmake` por cada pago registrado, usando papel térmico de 80 mm y altura adaptada al contenido.
- Mostrar automáticamente una vista previa del PDF después de confirmar el pago, con una acción para abrir el diálogo de impresión del navegador.
- Presentar un ticket elegante inspirado en la imagen de referencia, con el encabezado «mesa lista.», número de pedido, mesa, fecha, cliente, productos, cantidades, importes, total y medio de pago. Identificarlo como nota de venta interna, no como comprobante electrónico.
- Ofrecer a `ADMIN` un listado sencillo de pagos, ordenado por fecha, con acceso a la vista previa e impresión de cada ticket, incluso después del cierre de la mesa.
- Informar de los errores de generación o carga y permitir reintentar sin volver a registrar el pago.

**Fuera de alcance:**

- Comprobantes fiscales o electrónicos, integración con SUNAT e impresión directa desde el servidor.
- Tickets de cuentas de S/ 0 resueltas sin pago, pagos parciales y cambios al flujo de cobro.
- Filtros avanzados o reportes financieros del historial y configuración de impresoras.

## Modelo de datos

Se reutilizan `Payment`, `TableSessionCustomer`, `TableSession` y las unidades entregadas con su precio persistido. El ticket corresponde a una sola cuenta pagada y excluye unidades anuladas. Si una cuenta tiene varios pedidos, se muestran sus números y se agrupan los productos de forma que cantidades e importes reflejen las unidades cobradas. El total y el medio de pago se toman del registro `Payment`.

El PDF se genera bajo demanda y no se guarda una copia. El historial consulta los pagos persistidos y muestra fecha, mesa, cliente, importe y método. Las cuentas sin registro `Payment` no aparecen. Se amplían los contratos de consulta del historial según los datos necesarios; no se añade una entidad de ticket.

## Plan de implementación

1. Incorporar `pdfmake` en `apps/api` y un generador reutilizable de PDF térmico, con estilos y fuentes que permitan representar el contenido en 80 mm.
2. Añadir en `apps/api/src/orders/` la consulta autorizada del pago y sus datos relacionados, y un endpoint que entregue el PDF generado. Permitir a `ADMIN` y `MOZO` obtener el ticket tras el pago; rechazar pagos inexistentes y usuarios sin permiso.
3. Añadir una consulta y endpoint de historial de pagos accesibles solo a `ADMIN`, incluyendo pagos de atenciones cerradas, y sus contratos en `packages/contracts/`.
4. Integrar en `apps/web/src/app/mesas-zonas/` la apertura automática de la vista previa después del pago confirmado, la impresión mediante el navegador y el reintento de carga sin repetir el cobro. Mantener visible el resultado del pago si falla el PDF.
5. Incorporar en la web un listado de historial accesible solo a `ADMIN`, con vista previa e impresión de tickets y estados de carga, lista vacía y error.

## Criterios de aceptación

- [x] Al confirmar un pago de importe positivo, `ADMIN` o `MOZO` ve automáticamente la vista previa del PDF correspondiente, incluso si el pago cierra la atención.
- [x] El PDF generado por NestJS con `pdfmake` tiene ancho de 80 mm y muestra «mesa lista.», pedidos, mesa, fecha, cliente, productos, cantidades, importes, total y medio de pago, con el aviso de nota interna.
- [x] El ticket contiene solo las unidades entregadas de la cuenta pagada, excluye las anuladas y refleja el importe y método persistidos del pago.
- [x] La acción de imprimir abre el diálogo del navegador para el PDF; no se envía directamente a una impresora desde el servidor.
- [x] `ADMIN` consulta los pagos ordenados por fecha y puede volver a abrir e imprimir el ticket de una atención cerrada; `MOZO` y otros roles no pueden consultar el historial mediante la API.
- [x] Una cuenta resuelta por S/ 0 sin pago no genera ticket ni aparece en el historial de pagos.
- [x] Un fallo al cargar o generar el PDF informa que el pago ya fue registrado y permite reintentar sin crear otro pago.
- [x] Un pago inexistente y los accesos no autorizados reciben una respuesta de error y no generan un ticket.
- [ ] Las pruebas pertinentes de cálculo, permisos, generación, interfaz y recuperación de errores, y las compilaciones de API y web, pasan.

## Decisiones

- **Sí:** generar el PDF en NestJS con `pdfmake` y mostrarlo en el navegador; el usuario elige la impresora en su diálogo habitual.
- **Sí:** formato térmico de 80 mm y diseño inspirado en la referencia, con el nombre «mesa lista.».
- **Sí:** regenerar el ticket desde los datos persistidos y conservar acceso a pagos de atenciones cerradas.
- **Sí:** historial exclusivo de `ADMIN`; `ADMIN` y `MOZO` pueden abrir el ticket al registrar un pago.
- **Sí:** identificar cada pedido en el ticket con los primeros ocho caracteres de su UUID existente, sin añadir una numeración correlativa.
- **No:** generar ticket para cuentas sin pago ni emitir un comprobante fiscal.

## Riesgos

- Si fallan la generación o la vista previa después del cobro, debe quedar claro que el pago ya se confirmó y el reintento no debe volver a cobrar.
- La apariencia física depende de los márgenes y escala elegidos en el diálogo de impresión; el PDF debe diseñarse para 80 mm y contenido de longitud variable.

## Qué no incluye esta especificación

- Impresión directa desde el servidor, configuración de impresoras, comprobantes fiscales, tickets sin pago y reportes financieros avanzados.
