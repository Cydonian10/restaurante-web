# SPEC 05 — Pedidos por cliente en una mesa

> **Estado:** Implemetado
> **Dependencias:** SPEC 01, SPEC 04
> **Fecha:** 2026-11-29
> **Objetivo:** Registrar y consultar pedidos agrupados por cliente en cada mesa, mostrando un total provisional independiente.

## Alcance

**Incluye:**

- Ampliar el plano de `apps/web/src/app/mesas-zonas/` y la API de `apps/api/src/dining/` y `apps/api/src/orders/` para registrar clientes y sus pedidos en una atención de mesa.
- Abrir automáticamente la atención al guardar el primer pedido de una mesa libre. Permitir añadir clientes sin bloquear por la capacidad de la mesa.
- Identificar cada cliente de forma independiente con un identificador visible, nombre opcional y etiqueta automática si se omite. Admitir nombres repetidos sin mezclar cuentas.
- Permitir elegir un cliente existente para agregar productos a su cuenta o crear otro cliente. Conservar los pedidos ya registrados.
- Mostrar el detalle de la mesa por cliente mediante acordeones con identificador, nombre si existe, productos, cantidades y total provisional de todas sus unidades no canceladas, incluidas las pendientes.
- Crear pedidos mediante un modal basado en `pantallas/mesas-zonas/nuevo-pedido.png`, con pestañas para las categorías existentes del catálogo y selección de cantidades. Usar `pantallas/mesas-zonas/peidodo-por-cliente.png` como referencia para el detalle.
- Permitir seleccionar por cada unidad de `MENU` un `EXTRA` y una `BEBIDA_MENU` opcionales, según las reglas existentes. Mostrar únicamente productos disponibles para nuevas selecciones.
- Conservar el precio mostrado al abrir el modal mediante una referencia verificable en el servidor. Si un producto o una opción seleccionada deja de estar disponible antes de guardar, rechazar la operación, mostrar el motivo y conservar la selección para corregirla.
- Permitir a `ADMIN` y `MOZO` crear pedidos; permitir a `ADMIN`, `MOZO` y `COCINA` consultar el detalle. Ajustar las autorizaciones de lectura y escritura de la API para cumplir esos permisos.
- Reutilizar componentes compartidos, `SectionHeader`, el modal existente y Signal Forms cuando corresponda. Mostrar carga, vacío, errores y confirmación del guardado; adaptar el detalle y el modal a pantallas pequeñas.

**Fuera de alcance:**

- Registrar pagos, dividir pagos, emitir o imprimir tickets y cerrar cuentas o atenciones. Los clientes y pedidos permanecen en la atención abierta hasta implementar el cierre en otra especificación.
- Editar, eliminar o cancelar productos ya registrados; modificar estados de cocina o implementar sincronización en tiempo real.
- Bloquear la creación de clientes por capacidad, migrar pedidos anteriores o crear categorías nuevas de productos.

## Modelo de datos

`TableSession` sigue representando una atención abierta por mesa. Agregar en `apps/api/src/orders/entities/` una entidad persistente de cliente de atención, con `id`, `tableSessionId`, identificador visible y `name` opcional. El identificador visible debe ser único y estable dentro de la atención, incluso en creaciones simultáneas. Una atención puede tener varios clientes con el mismo nombre o sin nombre. Agregar a `Order` una referencia obligatoria al cliente de la misma atención. No se requiere migrar pedidos anteriores: el sistema está en desarrollo y no existen pedidos previos.

Cada cliente puede tener varios pedidos; agregar productos a su cuenta conserva los pedidos anteriores. Se mantienen las unidades `OrderItem`, sus precios guardados y las selecciones `MenuSelection` por unidad. El total provisional del cliente suma los precios guardados de las unidades no canceladas, incluidas las pendientes y entregadas. Las opciones gratuitas de menú no incrementan el precio. El total no representa un pago ni sustituye las reglas futuras de cobro.

Al abrir el modal, la API proporciona una instantánea de catálogo identificable y verificable por el servidor con los precios mostrados. La creación usa esos precios, sin aceptar precios arbitrarios suministrados por el cliente. Al guardar, la API comprueba que los productos y opciones elegidos sigan disponibles y que pertenezcan a los tipos permitidos. Una solicitud inválida no crea parcialmente clientes, atención, pedidos ni unidades. Si la mesa estaba libre, crear atención, cliente y pedido en una transacción; ante solicitudes concurrentes debe mantenerse una sola atención abierta por mesa. Las consultas devuelven clientes, pedidos, unidades y totales separados para la mesa seleccionada.

## Plan de implementación

1. Incorporar la entidad de cliente por atención, la relación con pedidos y la migración correspondiente. Mantener la unicidad de atención abierta por mesa y el historial de unidades.
2. Ampliar la API para consultar la atención de una mesa y sus clientes con pedidos y totales provisionales. Separar permisos de lectura y escritura según los roles acordados.
3. Incorporar una instantánea de catálogo verificable con precios mostrados y operaciones transaccionales para abrir la atención al primer pedido, crear clientes y registrar pedidos para clientes existentes. Validar disponibilidad, opciones de menú, pertenencia del cliente a la atención y concurrencia.
4. Crear en el frontend los tipos, consultas y mutaciones necesarios. Integrar en el detalle de la mesa los acordeones por cliente, totales provisionales y estados de carga, vacío y error.
5. Incorporar el modal para elegir un cliente existente o crear uno, navegar por las pestañas de categorías, seleccionar cantidades y opciones por unidad de menú, y confirmar el pedido. Actualizar el detalle al guardar y conservar las selecciones ante errores.

## Criterios de aceptación

- [ ] `ADMIN` y `MOZO` pueden crear pedidos; `COCINA` puede consultarlos y no crearlos. Otros roles no acceden a estas operaciones, tanto en interfaz como en API.
- [ ] Guardar el primer pedido de una mesa libre crea una atención abierta, un cliente y su pedido; dos solicitudes concurrentes no crean dos atenciones abiertas para la misma mesa.
- [ ] Una mesa admite varios clientes, incluidos clientes sin nombre o con nombres iguales, identificados de manera visible y estable. La capacidad de la mesa no bloquea su registro.
- [ ] Se pueden agregar productos a la cuenta de un cliente existente sin mezclarla con la de otro ni perder sus pedidos anteriores.
- [ ] El detalle permite expandir cada cliente y muestra sus productos, cantidades y total provisional separado. El total incluye unidades pendientes y entregadas no canceladas y excluye las canceladas.
- [ ] El modal muestra las categorías existentes del catálogo mediante pestañas, permite seleccionar cantidades y escoger un extra y una bebida de menú opcionales por cada unidad de menú.
- [ ] El pedido guarda los precios mostrados al abrir el modal aunque hayan cambiado después. La API no acepta precios arbitrarios del cliente.
- [ ] Si un producto o una opción deja de estar disponible antes de guardar, se informa el problema, no se crean datos parciales y se conservan las selecciones para corregirlas.
- [ ] La API rechaza pedidos vacíos, cantidades inválidas, opciones de menú incorrectas y clientes que no pertenecen a la atención, sin crear datos parciales.
- [ ] Los estados de carga, vacío y error son visibles; el modal y el detalle se pueden usar en pantallas pequeñas.
- [ ] Las pruebas pertinentes de frontend y API, incluidas autorización y concurrencia, y sus compilaciones pasan.

## Decisiones

- **Sí:** una atención por mesa con clientes identificados y cuentas provisionales separadas, para atender personas independientes que comparten mesa.
- **Sí:** nombre opcional e identificador visible estable, para evitar confundir clientes con nombres repetidos o ausentes.
- **Sí:** conservar el precio mostrado al abrir el modal mediante una instantánea verificable en el servidor; rechazar productos que ya no estén disponibles.
- **Sí:** apertura automática al guardar el primer pedido y ausencia de límite de clientes por capacidad en esta entrega.
- **No:** pagos, cierre y edición o cancelación de productos registrados; se dejan para especificaciones posteriores.
- **No:** migración de pedidos anteriores, porque no existen en el entorno de desarrollo.

## Riesgos

- La regla actual de una cuenta por atención debe evolucionar antes de implementar pagos independientes; los totales de esta entrega son provisionales.
- La apertura y la asignación de identificadores requieren protección transaccional ante solicitudes simultáneas.
- La instantánea de precios debe poder verificarse en el servidor y conservarse durante el flujo de pedido sin permitir que el cliente manipule importes.

## Qué no incluye esta especificación

- Pagos, tickets, cierre de cuentas o atenciones, edición o cancelación de productos registrados, gestión de cocina y sincronización en tiempo real.
