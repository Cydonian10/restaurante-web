# SPEC 04 — Mesas y zonas

> **Estado:** Implemetado
> **Dependencias:** Ninguna
> **Fecha:** 2026-11-28
> **Objetivo:** Permitir al personal autorizado consultar un plano de mesas por zona y al administrador gestionarlo y organizarlo.

## Alcance

**Incluye:**

- Crear una pantalla en el frontend tomando como referencia `pantallas/mesas-zonas/meas-zonas.png`, con zonas seleccionables, plano y detalle básico de la mesa seleccionada.
- Permitir la consulta a `ADMIN`, `MOZO` y `COCINA`; reservar creación, edición, eliminación y movimiento para `ADMIN`.
- Crear, renombrar y eliminar zonas; crear, editar y eliminar mesas con número, zona y capacidad.
- Organizar mesas dentro de su zona mediante arrastre con Angular CDK y guardar las coordenadas en la API.
- Adaptar el plano a pantallas pequeñas mediante desplazamiento y una manija de arrastre. Reutilizar componentes compartidos e iconos Lucide existentes cuando corresponda.
- Presentar confirmación antes de eliminar, validaciones y estados de carga, vacío y error.

**Fuera de alcance:**

- Pedidos, atenciones, indicadores de ocupación o platos listos mostrados en la imagen.
- Cambiar una mesa de zona, configurar su forma o gestionar su estado fuera de servicio.
- Actualización en tiempo real entre dispositivos.

## Modelo de datos

Se reutiliza `GET /dining/zones`, que devuelve zonas activas con sus mesas activas. Cada zona tiene `id` y `name`; cada mesa tiene `id`, `zoneId`, `number`, `capacity`, `positionX` y `positionY`. Las coordenadas son enteros no negativos relativos al origen superior izquierdo del plano y se conservan en la API. El estado que devuelve la API no se muestra en esta entrega.

`POST /dining/zones` y `PATCH /dining/zones/:id` reciben `name`, obligatorio y de hasta 120 caracteres. `POST /dining/tables` recibe `zoneId`, `number` y `capacity`; los dos últimos son enteros positivos. `PATCH /dining/tables/:id` actualiza número, capacidad o coordenadas. La zona se elige al crear y no se cambia al editar. La API asigna la posición inicial. El número debe ser único dentro de la zona según la restricción de la API. Las operaciones `DELETE` desactivan el registro; la API rechaza eliminar una zona con mesas activas o atenciones abiertas y una mesa con atención abierta.

## Plan de implementación

1. Incorporar Angular CDK compatible con la versión de Angular del proyecto y crear los tipos y servicio de `src/app/mesas-zonas/` para las operaciones existentes de `dining`.
2. Agregar la ruta y el acceso desde el sidebar para `ADMIN`, `MOZO` y `COCINA`, siguiendo los controles de acceso existentes. Mantener las mutaciones protegidas por la API para `ADMIN`.
3. Crear la pantalla de zonas y plano con selección y detalle básico, siguiendo la referencia visual y reutilizando componentes compartidos cuando sea conveniente. Mostrar carga, ausencia de zonas o mesas y errores de consulta.
4. Incorporar formularios de creación y edición de zonas y mesas, con validaciones y errores de la API. Añadir eliminación con confirmación e invalidar o actualizar las consultas afectadas.
5. Añadir arrastre mediante manija solo para administradores, con desplazamiento en pantallas pequeñas. Guardar coordenadas enteras no negativas al soltar; ante error restaurar la posición anterior y mostrar el error.

## Criterios de aceptación

- [x] `ADMIN`, `MOZO` y `COCINA` pueden consultar el plano y seleccionar una zona y una mesa; otros roles no acceden al módulo.
- [x] Solo `ADMIN` ve y puede usar los controles de creación, edición, eliminación y arrastre; la API rechaza mutaciones de los demás roles.
- [x] El administrador puede crear y renombrar una zona, crear una mesa indicando zona, número y capacidad, y editar el número y la capacidad.
- [x] Los nombres vacíos, números o capacidades no positivos y números duplicados en una zona generan errores visibles sin perder los datos introducidos.
- [x] La eliminación requiere confirmación; cancelarla no cambia los datos. Los conflictos de la API se muestran y dejan los datos existentes intactos.
- [x] Una mesa se mueve con su manija dentro del plano de su zona. Al recargar o consultar desde otro dispositivo se muestra la última posición guardada.
- [x] Si falla el guardado de una posición, la mesa vuelve a su posición anterior y se muestra un error.
- [x] En una pantalla pequeña se puede desplazar el plano y usar la manija para mover una mesa sin confundir ambas acciones.
- [x] Se muestran estados de carga, vacío y error; la selección de una mesa presenta número, zona y capacidad.
- [x] Las pruebas pertinentes y la compilación del frontend pasan.

## Decisiones

- **Sí:** persistir posiciones en la API para compartir la distribución entre dispositivos y sesiones.
- **Sí:** usar Angular CDK para el arrastre y Lucide, ya presente, para los iconos.
- **Sí:** restringir modificaciones a `ADMIN` y mantener la consulta para los roles admitidos por la API.
- **Sí:** volver a la posición anterior si falla el guardado, para evitar representar una ubicación no persistida.
- **No:** incorporar pedidos o estados de atención en esta entrega; se reservan para otra especificación.

## Riesgos

- Dos administradores pueden mover la misma mesa simultáneamente; sin sincronización en tiempo real, la última operación guardada prevalece y una recarga muestra el resultado.
- La eliminación puede ser rechazada por una atención abierta o por mesas activas en la zona; la interfaz debe mostrar el conflicto recibido de la API.

## Qué no incluye esta especificación

- Pedidos, atenciones, estados visuales de ocupación, cambio de zona de una mesa, forma de mesa ni sincronización en tiempo real.
