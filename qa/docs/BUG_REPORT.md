# Reporte de bugs

Este documento funciona como índice de los defectos confirmados durante la exploración y ejecución de pruebas del challenge.

Cada hallazgo confirmado cuenta con un reporte detallado y evidencia asociada para mantener trazabilidad, legibilidad y facilidad de revisión.

> Todos los hallazgos incluidos en este reporte fueron reproducidos con
> `X-Enable-Bugs=off`.
>
> Los fallos observados al ejecutar la suite contra `easy`, `medium` y `hard`
> corresponden a defectos intencionalmente inyectados por el challenge y no se
> clasifican como bugs de producto.

## Hallazgos confirmados

| ID                         | Título                                                                                    | Severidad | Prioridad | Área                                            | Estado     |
| -------------------------- | ----------------------------------------------------------------------------------------- | --------- | --------- | ----------------------------------------------- | ---------- |
| [QA-001](./bugs/QA-001.md) | El detalle de una posición puede quedar desincronizado respecto del portfolio actualizado | Medium    | P1        | Portfolio / Detalle de posición                 | Confirmado |
| [QA-002](./bugs/QA-002.md) | El último elemento de las listas queda parcialmente oculto por la navegación inferior     | Low       | P2        | Layout / Bottom navigation / Scrollable content | Confirmado |
| [QA-003](./bugs/QA-003.md) | El resumen de una orden altera cantidades enteras extremadamente grandes                  | Medium    | P1        | Orders / Numeric validation                     | Confirmado |

## Criterio de severidad

- **High:** corrupción de estado financiero, pérdida de datos o bloqueo de un flujo crítico.
- **Medium:** inconsistencia funcional relevante para el usuario sin corrupción persistente del backend.
- **Low:** defecto cosmético, de usabilidad o developer experience con impacto funcional limitado.

## Observaciones técnicas

Los problemas de tooling o baseline técnico que no representan un defecto funcional del producto se documentan por separado y no reciben un ID de bug funcional.

En particular, el type checking global del proyecto presenta una observación baseline relacionada con el side-effect import de `../global.css` utilizado desde `src/app/_layout.tsx`.

Esta observación está documentada en el README y se mantiene separada de los defectos funcionales.
