# SPEC 03 — Edición y estado de usuarios

> **Estado:** Aprobado
> **Dependencias:** SPEC 02
> **Fecha:** 2026-11-28
> **Objetivo:** Permitir a administradores editar usuarios, cambiar sus contraseñas y controlar su acceso mediante una baja reversible.

## Alcance

**Incluye:**

- Editar nombre, correo, apellido, teléfono, documento, fecha de nacimiento, residencia y rol desde una página independiente.
- Establecer una nueva contraseña mediante una acción separada y cerrar las sesiones existentes de ese usuario.
- Desactivar y reactivar usuarios, mostrar ambos estados en el listado y pedir confirmación para desactivar.
- Rechazar las peticiones de usuarios desactivados y evitar nuevos accesos por contraseña o Google.
- Impedir la autodesactivación y cualquier cambio que deje al sistema sin administradores activos.
- Ampliar el API, la persistencia y las pruebas necesarias para hacer cumplir estas reglas.

**Fuera de alcance:**

- Eliminación definitiva de usuarios o su historial.
- Notificaciones en tiempo real mediante WebSocket o un botón independiente para cerrar sesiones.
- Cambios al flujo de verificación de correo o a la contraseña de la cuenta de Google.

## Modelo de datos

`User` en `apps/api/src/auth/entities/user.entity.ts` incorporará un estado de actividad persistente, activo por defecto para usuarios existentes y nuevos. Una migración en `apps/api/src/database/migrations/` actualizará la base de datos. El listado y el detalle administrativo incluirán ese estado; el detalle incluirá todos los datos personales editables, incluso cuando no exista una persona asociada.

La edición conserva las restricciones de creación de SPEC 02 y permite limpiar los campos personales opcionales. Si cambia el correo, `emailVerified` pasa a `false`. El cambio de contraseña acepta entre 8 y 128 caracteres, guarda únicamente su hash y no devuelve la contraseña ni el hash. La persistencia de autenticación debe permitir invalidar las sesiones emitidas antes del cambio de contraseña, incluidos sus mecanismos de renovación, sin invalidar las sesiones de otros usuarios.

## Plan de implementación

1. Agregar el estado de actividad y la migración con valor activo por defecto. Incorporar al API el detalle administrativo y ampliar el listado con el estado y los datos requeridos.
2. Agregar al módulo `apps/api/src/users/` la edición de usuario y persona, protegida para `ADMIN`, con validación, control de correo duplicado y actualización transaccional. Aplicar la regla de verificación al cambiar el correo.
3. Agregar las operaciones administrativas de desactivación y reactivación. Proteger la autodesactivación y el último administrador activo tanto al cambiar estado como al cambiar rol, incluso ante solicitudes concurrentes.
4. Agregar la operación administrativa de cambio de contraseña y la invalidación de las sesiones existentes. Aplicar la comprobación de actividad en la validación de sesiones y los flujos de acceso por contraseña y Google.
5. Ampliar los tipos y el servicio de `apps/web/src/app/usuarios/` con detalle y mutaciones. Incorporar la ruta de edición y reutilizar el formulario existente con los datos cargados por ID.
6. Añadir al listado el estado y las acciones de edición, cambio de contraseña y desactivación o reactivación. Confirmar la desactivación, actualizar las consultas afectadas y mostrar los resultados y errores.

## Criterios de aceptación

- [ ] Solo un `ADMIN` puede consultar el detalle administrativo y ejecutar las operaciones de edición, contraseña y estado mediante el API.
- [ ] La edición abre directamente por URL y tras recargar, muestra todos los campos editables y permite guardar o limpiar los campos opcionales.
- [ ] Un correo duplicado o datos inválidos producen un error visible sin perder lo ingresado; cambiar el correo establece `emailVerified` en `false`.
- [ ] Un administrador establece una contraseña de 8 a 128 caracteres mediante una acción separada; no se devuelve ni se muestra la contraseña anterior ni su hash.
- [ ] Después del cambio de contraseña, las sesiones anteriores del usuario no pueden acceder ni renovarse; puede iniciar sesión con la nueva contraseña.
- [ ] El listado muestra usuarios activos e inactivos y permite reactivar los inactivos. Cancelar la confirmación de desactivación no cambia el estado.
- [ ] Una cuenta desactivada no puede iniciar sesión por contraseña ni Google y sus siguientes peticiones autenticadas son rechazadas, aunque su sesión se haya iniciado antes de la desactivación.
- [ ] Un administrador no puede desactivarse a sí mismo; tampoco se puede desactivar o cambiar de rol al último administrador activo, incluso con solicitudes simultáneas.
- [ ] La reactivación permite volver a iniciar sesión. Los usuarios existentes permanecen activos al aplicar la migración.
- [ ] La interfaz presenta estados de carga, error y usuario inexistente, y refleja los cambios guardados en el listado.
- [ ] Las pruebas pertinentes del frontend y del API, incluidas pruebas de autorización, sesiones y concurrencia, y sus compilaciones pasan.

## Decisiones

- **Sí:** baja reversible en lugar de eliminación definitiva, para conservar el historial y corregir bajas accidentales.
- **Sí:** cambio de contraseña separado de la edición, con invalidación de sesiones existentes.
- **Sí:** comprobar el estado en el servidor para rechazar inmediatamente las siguientes peticiones, sin depender de la interfaz.
- **Sí:** marcar como no verificado el correo nuevo y mantener al menos un administrador activo.
- **No:** WebSocket para esta entrega; el rechazo se aplica al realizar una petición autenticada.

## Riesgos

- Las sesiones y el acceso con Google deben comprobar el estado de forma coherente para que una cuenta desactivada no conserve acceso.
- Las operaciones simultáneas sobre administradores requieren coordinación transaccional para preservar al menos uno activo.
- El cambio de correo puede afectar identidades externas vinculadas; deben conservarse sin permitir el acceso a una cuenta desactivada.

## Qué no incluye esta especificación

- Eliminación definitiva, avisos por WebSocket ni un botón independiente de cierre de sesiones.
- Modificar la contraseña de Google o rediseñar la verificación de correo.
