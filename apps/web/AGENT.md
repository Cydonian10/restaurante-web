## Componentización y estructura en Angular

- Al crear o modificar una página, identificar secciones de la interfaz que puedan extraerse en componentes pequeños, cohesivos y fáciles de mantener.
- Ubicar los componentes específicos de una funcionalidad dentro de su módulo o feature.
- Ubicar en `shared` únicamente los componentes reutilizables entre diferentes funcionalidades.
- Revisar los componentes existentes antes de crear nuevos para evitar duplicidad.
- Mantener separadas la lógica y la presentación. Utilizar archivos `.ts` y `.html` independientes para páginas, componentes y layouts. No utilizar templates inline.
- Evitar componentes demasiado grandes y la fragmentación innecesaria de la interfaz.
- Priorizar la legibilidad, reutilización y separación de responsabilidades.

## Desarrollo subagentes

- Delegar la implementación al subagente `implementador`.
- Delegar las pruebas al subagente `tester`.
- Evitar modificaciones simultáneas sobre los
  mismos archivos.
- Esperar los resultados de los subagentes antes
  de validar la implementación.
- No crear subagentes para tareas triviales.
- El agente principal es responsable de comprobar
  el cumplimiento de la especificación.
