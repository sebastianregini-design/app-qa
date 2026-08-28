# Resultados de ejecución

## Objetivo

Este documento resume las validaciones finales realizadas para el Cocos QA Automation Challenge.

La baseline utilizada para las aserciones automatizadas es:

`X-Enable-Bugs=off`

Los niveles `easy`, `medium` y `hard` se ejecutaron por separado para comprobar la sensibilidad de la suite frente a defectos intencionalmente inyectados por el challenge.

Los fallos observados en esos niveles no se consideran bugs de producto.

## Quality gate local

El entry point completo de la solución fue ejecutado exitosamente:

```bash
bun run qa:all
```

Resultado validado:

| Capa                  | Resultado                                  |
| --------------------- | ------------------------------------------ |
| Static quality checks | PASS                                       |
| Unit tests            | 50 passed / 0 failed                       |
| API regression        | 21 passed / 0 failed / 0 flaky / 0 skipped |
| Mobile E2E            | 3 passed / 0 failed                        |
| `bun run qa:all`      | PASS                                       |

## Unit tests

Comando:

```bash
bun run qa:unit
```

Resultado validado:

- 50 tests passed
- 0 tests failed
- 77 assertions
- 11 test files

La capa unit cubre lógica determinística de frontend y negocio, incluyendo:

- sanitización de inputs;
- conversión de monto ARS a cantidad entera de acciones;
- validaciones del formulario de órdenes;
- construcción de payloads;
- cálculos de portfolio;
- transformaciones del historial de órdenes;
- normalización y ordenamiento de búsqueda;
- helpers de datos para gráficos.

## API regression

Comando:

```bash
bun run qa:api
```

Resultado final contra `X-Enable-Bugs=off`:

- 21 passed
- 0 failed
- 0 flaky
- 0 skipped

Cobertura principal:

- headers requeridos;
- reset de cuenta;
- catálogo de instrumentos;
- consistencia entre search e instruments;
- MARKET BUY;
- MARKET SELL;
- validaciones negativas de órdenes;
- LIMIT BUY;
- LIMIT SELL;
- aislamiento de estado entre candidatos.

Cada test API genera evidencia individual.

La ejecución también produce:

- HTML report;
- JUnit report;
- evidencia JSON por test.

Los resultados generados localmente se escriben en:

`qa/reports/`

## Mobile E2E

Comando:

```bash
bun run qa:mobile
```

Resultado validado:

- 3 scenarios passed
- 0 failed

Escenarios:

- `MOB-01` — MARKET BUY critical journey;
- `MOB-02` — Partial MARKET SELL critical journey;
- `MOB-03` — Insufficient cash BUY rejection.

Cada escenario genera:

- video;
- screenshot final;
- UI XML source;
- metadata de evidencia.

La validación mobile se realizó sobre un Android Pixel 7 emulator utilizando WebdriverIO, Appium y UiAutomator2.

La ejecución mobile requiere que Android, Metro y Appium puedan iniciar correctamente. Un fallo de infraestructura previo a la creación de la sesión WebDriver no se interpreta como fallo funcional del escenario.

## Sensibilidad frente a bug tiers

La suite API fue ejecutada contra los niveles de defectos intencionales definidos por el challenge.

| Bugs tier | Passed | Failed | Flaky | Skipped |
| --------- | -----: | -----: | ----: | ------: |
| `off`     |     21 |      0 |     0 |       0 |
| `easy`    |     20 |      1 |     0 |       0 |
| `medium`  |     14 |      7 |     0 |       0 |
| `hard`    |     13 |      8 |     0 |       0 |

La suite detectó cambios de comportamiento en reglas relevantes como:

- SELL sin holdings disponibles;
- creación de órdenes MARKET;
- creación de órdenes LIMIT;
- validación de cantidades fraccionarias;
- aislamiento entre candidatos;
- comportamiento de reset y contratos de respuesta.

Los fallos de `easy`, `medium` y `hard` corresponden a mutaciones intencionales y no se incluyen en el bug report.

El resultado confirma que la suite permanece verde contra la baseline `off` y empieza a detectar desviaciones cuando se habilitan defectos.

## Exploración dirigida de concurrencia

Se ejecutaron tres carreras controladas con `X-Enable-Bugs=off`:

| Escenario                                       | Resultado |
| ----------------------------------------------- | --------- |
| Concurrent MARKET BUY vs shared cash            | PASS      |
| Concurrent MARKET SELL vs shared holdings       | PASS      |
| Concurrent LIMIT BUY vs shared cash reservation | PASS      |

En las ejecuciones controladas no se observaron overspending, overselling, recursos negativos, lost updates ni over-reservation.

La metodología, limitaciones y evidencia están documentadas en:

[`CONCURRENCY_EXPLORATION.md`](./CONCURRENCY_EXPLORATION.md)

## Findings confirmados

Los siguientes hallazgos fueron reproducidos contra la baseline `off`:

| ID     | Resumen                                                                                      | Severidad | Prioridad |
| ------ | -------------------------------------------------------------------------------------------- | --------- | --------- |
| QA-001 | El detalle de una posición puede quedar desactualizado luego de operar y navegar             | Medium    | P1        |
| QA-002 | La navegación inferior solapa parcialmente el último contenido scrolleable                   | Low       | P2        |
| QA-003 | Cantidades enteras extremadamente grandes pueden perder precisión en el resumen de una orden | Medium    | P1        |

Detalle y evidencia:

[`BUG_REPORT.md`](./BUG_REPORT.md)

## CI

Workflow:

`.github/workflows/qa.yml`

El workflow fue ejecutado exitosamente sobre un runner GitHub-hosted Ubuntu.

El quality gate de CI valida:

- checkout del repositorio;
- instalación reproducible con `bun install --frozen-lockfile`;
- formatting;
- lint;
- type checking de la automation mobile;
- unit tests;
- API regression;
- publicación de los API reports como artifact.

Mobile E2E no se ejecuta en hosted CI porque requiere infraestructura adicional:

- Android emulator;
- Expo / Metro;
- Appium;
- UiAutomator2.

La regresión mobile completa permanece disponible mediante el flujo local documentado.

## Interpretación

Una ejecución exitosa con `X-Enable-Bugs=off` representa la baseline utilizada por esta solución.

Los failures obtenidos con `easy`, `medium` y `hard` validan capacidad de detección, pero no constituyen bugs del producto.

Los resultados documentados corresponden al alcance definido en el plan de pruebas y no implican ausencia de defectos fuera de ese alcance.
