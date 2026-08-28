# Plan de pruebas — Cocos QA Automation Challenge

## 1. Objetivo

Definir la estrategia de validación para la aplicación React Native y la API asociada al challenge, priorizando los riesgos funcionales y financieros de mayor impacto.

El objetivo de la solución no es maximizar la cantidad de casos, sino obtener cobertura confiable sobre las reglas críticas del producto mediante una combinación de:

- pruebas automatizadas de API;
- pruebas de lógica de cliente;
- una capa reducida de mobile E2E;
- exploración manual;
- validaciones de contrato;
- soporte exploratorio mediante Postman.

La estrategia busca que la solución sea mantenible, escalable, portable, trazable y reproducible.

---

## 2. Sistema bajo prueba

La solución está compuesta por:

- una aplicación mobile desarrollada en React Native / Expo;
- una API HTTP compartida;
- estado aislado por candidato mediante `X-Candidate-Id`;
- comportamiento configurable mediante `X-Enable-Bugs`.

La aplicación permite:

- consultar instrumentos;
- buscar instrumentos por ticker;
- consultar portfolio;
- crear órdenes de compra y venta;
- operar con órdenes MARKET y LIMIT;
- consultar historial de órdenes;
- reiniciar el estado del candidato.

### API base

`https://dummy-api-topaz.vercel.app`

### Endpoints principales

| Método | Endpoint         | Responsabilidad                |
| ------ | ---------------- | ------------------------------ |
| GET    | `/`              | Health check                   |
| GET    | `/instruments`   | Obtener instrumentos           |
| GET    | `/search?query=` | Buscar instrumentos            |
| GET    | `/portfolio`     | Obtener cash y holdings        |
| GET    | `/orders`        | Obtener historial de órdenes   |
| POST   | `/orders`        | Crear órdenes                  |
| POST   | `/reset`         | Reiniciar estado del candidato |

---

## 3. Principales reglas de negocio

### 3.1 Estado inicial

Luego de un reset:

- cash disponible: `1.000.000 ARS`;
- holdings: vacío;
- órdenes: vacío.

### 3.2 MARKET

Una orden MARKET válida:

- se ejecuta inmediatamente;
- queda en estado `FILLED`;
- utiliza `last_price` como precio de ejecución.

### 3.3 LIMIT

Una orden LIMIT:

- se crea inicialmente como `PENDING`;
- puede posteriormente permanecer `PENDING`, pasar a `FILLED` o pasar a `REJECTED`;
- su resolución posterior es no determinística.

Mientras permanece `PENDING`:

- una BUY reserva efectivo;
- una SELL reserva acciones.

Si una orden termina `REJECTED`, la reserva correspondiente debe liberarse.

### 3.4 Cantidad

La cantidad de acciones debe ser:

- numérica;
- entera;
- mayor a cero.

No se admiten acciones fraccionarias.

### 3.5 Modo monto en ARS

Cuando el usuario ingresa un monto en ARS, la aplicación convierte el monto a la máxima cantidad entera de acciones posible:

`quantity = floor(amount / last_price)`

La aplicación no debe superar el monto solicitado.

### 3.6 Fondos y holdings

No se debe permitir:

- comprar por encima del efectivo disponible;
- vender más acciones que las disponibles;
- reutilizar cash reservado por órdenes BUY LIMIT pendientes;
- reutilizar acciones reservadas por órdenes SELL LIMIT pendientes.

El portfolio debe ser consistente con las órdenes efectivamente ejecutadas y con las reservas de operaciones pendientes.

### 3.7 Aislamiento

El estado debe permanecer aislado por `X-Candidate-Id`.

Órdenes, cash y holdings de un candidato no deben afectar a otro.

---

## 4. Alcance

### Incluido

#### API

- headers requeridos;
- instrumentos;
- búsqueda;
- portfolio;
- historial de órdenes;
- creación de MARKET BUY;
- creación de MARKET SELL;
- creación de LIMIT BUY;
- creación de LIMIT SELL;
- validaciones de quantity;
- saldo insuficiente;
- holdings insuficientes;
- reservas de cash;
- reservas de acciones;
- liberación de reservas;
- aislamiento por candidato;
- reset;
- contratos básicos de respuesta;
- invariantes financieras y de estado.

#### Aplicación / cliente

- visualización de mercados;
- búsqueda de instrumentos;
- creación de órdenes desde UI;
- MARKET BUY;
- MARKET SELL parcial;
- conversión ARS → acciones;
- validaciones de inputs;
- tratamiento visible de errores;
- historial;
- portfolio;
- detalle de posición mediante exploración manual;
- navegación crítica entre Mercados, Órdenes y Portfolio.

#### Calidad técnica

- tests existentes del cliente;
- tests adicionales de lógica de órdenes;
- type checking específico de la automatización mobile;
- lint y format checks;
- reproducibilidad del setup;
- reporting automatizado;
- evidencia de ejecución.

---

## 5. Fuera de alcance

Salvo que durante la ejecución aparezca un riesgo evidente, quedan fuera de alcance:

- performance/load testing;
- stress testing;
- penetration testing;
- accesibilidad completa;
- testing exhaustivo de diseño visual;
- compatibilidad exhaustiva de dispositivos;
- conectividad degradada/offline;
- testing exhaustivo de iOS;
- persistencia de largo plazo;
- pruebas de concurrencia distribuida;
- validación de infraestructura interna del backend;
- automatización E2E exhaustiva de todos los escenarios ya cubiertos en API.

La ejecución mobile principal se realiza sobre Android Emulator.

---

## 6. Riesgos de producto y negocio

La priorización se basa en impacto financiero, integridad de estado y probabilidad de afectar journeys principales.

| Riesgo                                         | Impacto | Prioridad |
| ---------------------------------------------- | ------- | --------- |
| Cash incorrecto después de una operación       | Crítico | P0        |
| Holdings incorrectos                           | Crítico | P0        |
| Orden MARKET válida no ejecutada correctamente | Alto    | P0        |
| Orden inválida ejecutada o persistida          | Crítico | P0        |
| Reserva de cash incorrecta en BUY LIMIT        | Alto    | P0        |
| Reserva de acciones incorrecta en SELL LIMIT   | Alto    | P0        |
| Reserva no liberada tras REJECTED              | Alto    | P0        |
| Estado compartido entre candidatos             | Crítico | P0        |
| Conversión ARS → quantity incorrecta           | Alto    | P1        |
| Portfolio y detalle inconsistentes             | Alto    | P1        |
| Búsqueda incorrecta                            | Medio   | P2        |
| Mensajes de error poco claros                  | Medio   | P2        |
| Problemas cosméticos                           | Bajo    | P2        |

---

## 7. Priorización de cobertura

### P0 — Quality gate

Incluye:

- reset / estado inicial;
- MARKET BUY;
- MARKET SELL;
- saldo insuficiente;
- holdings insuficientes;
- quantity inválida;
- BUY LIMIT y reserva de efectivo;
- SELL LIMIT y reserva de acciones;
- liberación de reservas;
- candidate isolation;
- headers obligatorios;
- reglas principales de portfolio.

### P1 — Cobertura funcional importante

Incluye:

- ARS → acciones;
- historial de órdenes;
- consistencia UI/API;
- navegación de portfolio;
- detalle de posiciones;
- estados de órdenes en UI;
- contratos principales.

### P2 — Cobertura complementaria

Incluye:

- búsquedas parciales;
- búsquedas sin resultados;
- casing;
- copy/mensajes;
- observaciones UX;
- detalles visuales no críticos.

---

## 8. Estrategia de pruebas

La estrategia evita duplicar indiscriminadamente los mismos casos en todas las capas.

### 8.1 API automation

La API automation es la capa principal para reglas financieras y manejo de estado.

Objetivos:

- máxima cobertura de negocio;
- ejecución rápida;
- bajo costo de mantenimiento;
- datos controlables;
- fácil aislamiento;
- reporting reproducible.

La implementación utiliza Playwright Test con TypeScript, validación de contratos y assertions orientadas a invariantes de negocio.

Cobertura principal:

- headers;
- reset;
- instrumentos;
- search;
- MARKET;
- LIMIT;
- reservas;
- errores de negocio;
- portfolio;
- candidate isolation;
- contratos.

### 8.2 Lógica de cliente

Las reglas que pertenecen al frontend se validan cerca de su implementación.

Ejemplo principal:

`amount ARS → floor(amount / last_price)`

Una prueba únicamente API no puede validar esta regla porque la API recibe `quantity`, no el monto original ingresado por el usuario.

Se reutiliza el runner de tests existente del proyecto.

La cobertura adicional incluye:

- conversión ARS a acciones;
- cantidades fraccionarias;
- validación de fondos en modo ARS;
- precio LIMIT válido;
- semántica del payload generado.

### 8.3 Mobile E2E

La cobertura mobile es deliberadamente reducida y se enfoca en journeys donde la UI agrega valor de integración que no puede obtenerse únicamente desde API.

Escenarios implementados:

- `MOB-01` — Search → DYCA → BUY MARKET → Portfolio → Orders.
- `MOB-02` — seed determinístico por API → Search → DYCA → SELL MARKET parcial → Portfolio → Orders.
- `MOB-03` — Search → DYCA → intento de BUY MARKET con cash insuficiente → permanencia en estado de ingreso → ausencia de orden persistida.

Los escenarios mobile son independientes entre sí y controlan sus propias precondiciones.

Cuando un preestado puede prepararse de forma más confiable y económica mediante API, se utiliza como setup en lugar de repetir navegación UI que no forma parte del comportamiento bajo prueba.

No se pretende duplicar la suite API desde la UI.

Las reglas financieras exactas permanecen principalmente en API automation, mientras que mobile valida:

- navegación crítica;
- wiring entre UI y backend;
- ingreso y envío de órdenes;
- feedback de éxito o rechazo;
- actualización visible de Portfolio y Orders.

### 8.4 Exploración manual

La exploración se utiliza para:

- entender el comportamiento real;
- descubrir inconsistencias;
- validar UX;
- caracterizar flows no determinísticos;
- identificar defectos antes de automatizar.

Postman se utiliza como apoyo a esta exploración y no reemplaza la suite automatizada.

---

## 9. Matriz de cobertura

| Regla / riesgo                 | API             | Unit / Client             | Mobile E2E            | Manual   |
| ------------------------------ | --------------- | ------------------------- | --------------------- | -------- |
| Reset / estado inicial         | `API-01`        | No                        | Setup MOB             | Sí       |
| Headers obligatorios           | `API-02`        | No                        | No                    | Sí       |
| Instrumentos / Search          | `API-03`        | No                        | `MOB-01/02/03`        | Sí       |
| MARKET BUY                     | `API-04`        | No                        | `MOB-01`              | Sí       |
| MARKET SELL                    | `API-05`        | No                        | `MOB-02`              | Sí       |
| Cash accounting                | `API-04/06/07`  | Parcial                   | `MOB-03` como rechazo | Sí       |
| Holdings accounting            | `API-04/05/08`  | Parcial                   | `MOB-02`              | Sí       |
| ARS → quantity                 | No              | `orderValidation.test.ts` | No                    | Sí       |
| Quantity inválida              | `API-06`        | `orderValidation.test.ts` | No                    | Sí       |
| Saldo insuficiente             | `API-06`        | No                        | `MOB-03`              | Sí       |
| Holdings insuficientes         | `API-06`        | No                        | No                    | Sí       |
| LIMIT BUY / reserva de cash    | `API-07`        | No                        | No                    | Sí       |
| LIMIT SELL / reserva de shares | `API-08`        | No                        | No                    | Sí       |
| Candidate isolation            | `API-09`        | No                        | No                    | Sí       |
| Portfolio detail               | API como oracle | No                        | No                    | `QA-001` |

---

## 10. Datos de prueba

Los tests no deben depender de un único estado compartido.

### Candidate IDs

La estrategia depende de la capa de prueba.

#### API automation

Los escenarios stateful utilizan candidate IDs aislados y generados a partir del contexto de ejecución/test.

Ejemplo conceptual:

`qa-<run-id>-<worker>-<test>`

Esto evita:

- contaminación entre ejecuciones;
- dependencia del orden;
- interferencia entre tests;
- conflictos durante paralelización.

#### Mobile E2E

Mobile utiliza el candidate configurado mediante:

`EXPO_PUBLIC_CANDIDATE_ID`

Cada escenario mobile restablece explícitamente sus precondiciones mediante `/reset` y prepara únicamente el estado requerido.

Los tests mobile no dependen del resultado de otro test mobile.

### Instrumentos

Los tests evitan asumir datos innecesarios cuando pueden obtenerlos dinámicamente desde `/instruments`.

Cuando un escenario necesita un instrumento conocido, el dato utilizado debe ser explícito y estar limitado al comportamiento que se pretende validar.

---

## 11. Aislamiento y manejo de estado

Cada escenario stateful controla explícitamente sus precondiciones.

Estrategia principal:

1. obtener o utilizar un candidate ID aislado;
2. ejecutar `/reset` cuando corresponda;
3. preparar únicamente el estado necesario;
4. ejecutar el comportamiento;
5. validar órdenes y portfolio.

No se depende del estado dejado por un test anterior.

Los tests API pueden ejecutarse en paralelo gracias al aislamiento por candidate ID.

Los tests mobile se ejecutan serialmente y cada escenario restaura su propio estado.

---

## 12. Estrategia para `/reset`

`/reset` se utiliza como mecanismo de preparación de datos únicamente en el ambiente del challenge.

No se lo considera una dependencia aceptable para una estrategia de producción.

### Si `/reset` no estuviera disponible

La estrategia preferida sería:

1. generar usuarios o cuentas efímeras por ejecución;
2. utilizar datos aislados por run ID;
3. disponer de APIs de seed/factory en ambientes de prueba;
4. preparar estado mediante operaciones públicas válidas;
5. utilizar assertions state-aware cuando no pueda garantizarse estado vacío;
6. limitar cualquier cleanup a recursos propiedad del propio test.

El objetivo es mantener tests independientes sin requerir destrucción global de datos.

---

## 13. LIMIT no determinístico

No se utilizan sleeps fijos para esperar un estado terminal.

Patrón incorrecto:

`crear LIMIT → esperar 10 segundos → exigir FILLED`

Ese enfoque sería flaky porque la especificación permite:

- `PENDING`;
- `FILLED`;
- `REJECTED`.

La automatización observa el estado y valida invariantes compatibles con la transición permitida.

### Si permanece PENDING

Validar:

- reserva correcta;
- no doble utilización de recursos.

### Si pasa a FILLED

Validar:

- impacto correcto en cash;
- impacto correcto en holdings;
- estado terminal consistente.

### Si pasa a REJECTED

Validar:

- reserva liberada;
- portfolio consistente con la liberación.

---

## 14. Contratos

Se validan contratos relevantes sin acoplar excesivamente la suite a campos no esenciales.

Ejemplos:

### Instrument

Campos de negocio relevantes:

- `id`;
- `ticker`;
- `name`;
- `last_price`;
- `close_price`.

### Portfolio

- `cash`;
- `holdings`.

### Order

- `id`;
- `instrument_id`;
- `side`;
- `type`;
- `quantity`;
- `price`;
- `status`;
- `created_at`.

Se priorizan contratos semánticos sobre assertions excesivamente rígidas que generen falsos positivos ante extensiones compatibles de la API.

---

## 15. Bugs tiers

`X-Enable-Bugs` permite:

- `off`;
- `easy`;
- `medium`;
- `hard`.

### Golden baseline

`off` es la configuración utilizada como quality gate principal.

La golden suite debe quedar verde con `off`.

### Sensitivity / mutation runs

Los tiers `easy`, `medium` y `hard` pueden utilizarse como ejecuciones no bloqueantes para evaluar la sensibilidad de la suite ante defectos intencionalmente introducidos.

El objetivo de esas ejecuciones no es obtener una suite verde, sino verificar que la automatización detecta cambios incorrectos de comportamiento.

Estas ejecuciones deben mantenerse separadas del golden quality gate para no confundir defectos intencionales con regresiones de la baseline.

---

## 16. Criterios de entrada

Antes de ejecutar la suite:

- dependencias instaladas;
- API disponible;
- variables requeridas configuradas;
- `X-Enable-Bugs=off` para golden run;
- candidate IDs válidos;
- ambiente mobile disponible cuando corresponda;
- Metro disponible para ejecución mobile;
- aplicación Android instalada para ejecución mobile.

---

## 17. Criterios de salida

La golden suite se considera aceptable cuando:

- los P0 automatizados pasan con `bugsTier=off`;
- no existen defectos de alto impacto sin documentar;
- los fallos conocidos poseen trazabilidad;
- los resultados son reproducibles;
- los tests no dependen del orden;
- LIMIT no presenta flakiness por esperas arbitrarias;
- el reporting es legible;
- README permite una ejecución clara;
- los artifacts necesarios quedan disponibles para diagnóstico.

---

## 18. Reporting y evidencia

Se mantienen separados los defectos funcionales de los artifacts generados por automatización.

### Defectos

Índice:

`qa/docs/BUG_REPORT.md`

Detalle:

`qa/docs/bugs/`

Evidencia seleccionada:

`qa/docs/evidence/`

### API automation

Cada ejecución genera bajo `qa/reports/`:

- salida de consola estructurada;
- reporte HTML de Playwright;
- JUnit XML;
- artifacts/evidencia asociados al run.

### Mobile E2E

Cada escenario genera:

- grabación de video;
- screenshot final;
- page source XML;
- metadata estructurada (`evidence.json`).

Los artifacts mobile se almacenan bajo:

`qa/reports/mobile/<run-id>/evidence/<scenario-id>/`

Los reportes generados no sustituyen al bug report funcional.

---

## 19. Integración continua propuesta

No se incluye inicialmente un pipeline CI específico como parte de la implementación funcional del challenge.

En una integración continua real, la estrategia recomendada incluye como mínimo:

1. instalación reproducible;
2. quality checks relevantes;
3. golden API suite con `bugsTier=off`;
4. tests de lógica de cliente;
5. generación y publicación de reportes;
6. artifacts ante fallos.

La suite mobile debería ejecutarse en infraestructura Android dedicada o en un job separado debido a sus requisitos de emulador, aplicación instalada, Metro y Appium.

Las ejecuciones de sensibilidad sobre `easy`, `medium` y `hard` deberían mantenerse como jobs no bloqueantes separados del golden quality gate.

---

## 20. Supuestos

- La API del challenge se encuentra disponible durante la ejecución.
- Los precios de instrumentos pueden considerarse la fuente de verdad al momento de cada escenario.
- MARKET válida se ejecuta inmediatamente.
- LIMIT tiene resolución posterior no determinística.
- `/reset` existe únicamente como facilidad del ambiente del challenge.
- El estado está aislado por candidate ID.
- El backend es la autoridad final para cash, holdings y reglas de negocio.
- La aplicación puede realizar validaciones adicionales de UX sin reemplazar la validación backend.
- La automatización mobile se ejecuta contra una instancia Android preparada previamente.

---

## 21. Hallazgos conocidos

Durante la exploración se confirmaron dos defectos funcionales:

- `QA-001` — inconsistencia de sincronización en Position Detail respecto del portfolio actualizado.
- `QA-002` — el último elemento de listas scrollables puede quedar parcialmente oculto por la navegación inferior.
- `QA-003` — el resumen de una orden puede representar una cantidad diferente de la ingresada para enteros extremadamente grandes.

Detalle:

[`BUG_REPORT.md`](./BUG_REPORT.md)

### QA-001

`QA-001` afecta la consistencia de información presentada entre Portfolio y Position Detail después de determinadas secuencias de navegación y actualización de posición.

El backend mantiene el estado financiero correcto, pero el detalle puede presentar información desactualizada.

El defecto permanece documentado como finding manual con evidencia reproducible.

No se incorporó deliberadamente como test bloqueante de la golden mobile suite mientras permanece abierto. Esta decisión evita convertir un defecto conocido en ruido permanente del quality gate.

### QA-002

`QA-002` afecta la visualización del último elemento en determinadas listas scrollables.

Fue reproducido en Portfolio, Mercados y Órdenes.

El elemento permanece funcional, por lo que se clasifica como un defecto de usabilidad/layout de severidad `Low` y prioridad `P2`.

### QA-003

`QA-003` afecta la integridad de la información presentada en el formulario de órdenes para cantidades enteras extremadamente grandes.

La aplicación permite ingresar `9007199254740993`, pero el resumen de la operación representa `9007199254740992`.

El backend rechaza la operación utilizada para la reproducción, por lo que no se confirmó una ejecución financiera con cantidad incorrecta. El defecto se limita a la inconsistencia de validación/representación demostrada por la evidencia.

## Se mantiene como finding manual debido a que su naturaleza es principalmente visual y una automatización funcional no aportaría una señal proporcional al costo de mantenimiento.

## 22. Observaciones técnicas de baseline

El type checking global del proyecto presenta una observación baseline relacionada con el side-effect import de `../global.css` desde `src/app/_layout.tsx`.

El stylesheet existe, pero TypeScript no encuentra una declaración correspondiente para ese side-effect import.

Esta observación:

- no fue introducida por la automatización;
- no se clasifica como defecto funcional del producto;
- se mantiene separada de `QA-001`;
- se documenta también en el README.

La automatización mobile posee su propio type check mediante:

`bun run qa:typecheck:mobile`

---

## 23. Principios de automatización

La implementación sigue estos principios:

- tests independientes;
- datos explícitos;
- aislamiento de estado;
- nombres orientados a comportamiento;
- clients y fixtures reutilizables;
- ausencia de sleeps arbitrarios;
- assertions centradas en negocio;
- mínima duplicación entre capas;
- configuración por variables de entorno;
- ejecución portable;
- trazabilidad entre riesgo, test y hallazgo;
- evidencia útil ante éxito y fallo;
- separación entre quality gate y experimentación con bug tiers.

---

## Validación final

La estrategia implementada fue validada end-to-end contra la baseline `X-Enable-Bugs=off`.

Resultados finales:

- static quality checks: PASS;
- unit tests: 50/50 PASS;
- API regression: 21/21 PASS, 0 flaky, 0 skipped;
- mobile E2E: 3/3 PASS;
- `bun run qa:all`: PASS;
- GitHub Actions quality gate: PASS.

La suite API también fue ejecutada contra `easy`, `medium` y `hard`.

En los tres niveles con defectos intencionales comenzaron a fallar tests que permanecen verdes con `off`, validando sensibilidad frente a cambios de comportamiento.

El detalle de las ejecuciones está disponible en:

[`EXECUTION_RESULTS.md`](./EXECUTION_RESULTS.md)
