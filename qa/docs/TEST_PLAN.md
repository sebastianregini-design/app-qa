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

| Método | Endpoint | Responsabilidad |
|---|---|---|
| GET | `/` | Health check |
| GET | `/instruments` | Obtener instrumentos |
| GET | `/search?query=` | Buscar instrumentos |
| GET | `/portfolio` | Obtener cash y holdings |
| GET | `/orders` | Obtener historial de órdenes |
| POST | `/orders` | Crear órdenes |
| POST | `/reset` | Reiniciar estado del candidato |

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
- reutilizar cash o acciones reservadas por órdenes pendientes.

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
- contratos básicos de respuesta.

#### Aplicación

- visualización de mercados;
- búsqueda de instrumentos;
- creación de órdenes desde UI;
- MARKET BUY;
- MARKET SELL;
- conversión ARS → acciones;
- validaciones de inputs;
- mensajes de error;
- historial;
- portfolio;
- detalle de posición;
- navegación crítica entre Mercados, Órdenes y Portfolio.

#### Calidad técnica

- tests existentes del cliente;
- type checking;
- lint / format checks;
- reproducibilidad del setup;
- reporting automatizado.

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
- validación de infraestructura interna del backend.

La ejecución mobile principal se realiza sobre Android Emulator.

---

## 6. Riesgos de producto y negocio

La priorización se basa en impacto financiero, integridad de estado y probabilidad de afectar journeys principales.

| Riesgo | Impacto | Prioridad |
|---|---|---|
| Cash incorrecto después de una operación | Crítico | P0 |
| Holdings incorrectos | Crítico | P0 |
| Orden MARKET válida no ejecutada correctamente | Alto | P0 |
| Orden inválida ejecutada o persistida | Crítico | P0 |
| Reserva de cash incorrecta en BUY LIMIT | Alto | P0 |
| Reserva de acciones incorrecta en SELL LIMIT | Alto | P0 |
| Reserva no liberada tras REJECTED | Alto | P0 |
| Estado compartido entre candidatos | Crítico | P0 |
| Conversión ARS → quantity incorrecta | Alto | P1 |
| Portfolio y detalle inconsistentes | Alto | P1 |
| Búsqueda incorrecta | Medio | P2 |
| Mensajes de error poco claros | Medio | P2 |
| Problemas cosméticos | Bajo | P2 |

---

## 7. Priorización de cobertura

### P0 — Quality gate

Debe ejecutarse en cada pipeline relevante.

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

Será la capa principal para reglas financieras y manejo de estado.

Objetivos:

- máxima cobertura de negocio;
- ejecución rápida;
- bajo costo de mantenimiento;
- datos controlables;
- fácil aislamiento;
- reporting reproducible.

Casos ideales para API:

- headers;
- MARKET;
- LIMIT;
- reservas;
- errores de negocio;
- portfolio;
- aislamiento;
- contratos.

### 8.2 Lógica de cliente

Las reglas que pertenecen al frontend deben validarse cerca de la implementación.

Ejemplo principal:

`amount ARS → floor(amount / last_price)`

Una prueba únicamente API no puede validar esta regla porque la API recibe `quantity`, no el monto original ingresado por el usuario.

Se reutilizará el runner de tests existente cuando corresponda.

### 8.3 Mobile E2E

La cobertura mobile será deliberadamente reducida y enfocada en journeys donde la UI aporta comportamiento adicional.

Journeys candidatos:

- buscar instrumento → abrir ticket;
- BUY MARKET → historial → portfolio;
- ingreso por monto ARS → quantity entera;
- portfolio → detalle de posición;
- manejo visible de errores financieros.

No se pretende duplicar toda la suite API desde la UI.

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

| Regla / riesgo | API | Unit / Client | Mobile E2E | Manual |
|---|---:|---:|---:|---:|
| Headers obligatorios | Sí | No | No | Sí |
| Instrumentos | Sí | No | Smoke | Sí |
| Search | Sí | Parcial | Sí | Sí |
| MARKET BUY | Sí | No | Sí | Sí |
| MARKET SELL | Sí | No | Sí | Sí |
| Cash accounting | Sí | Parcial | Smoke | Sí |
| Holdings accounting | Sí | Parcial | Smoke | Sí |
| ARS → quantity | No | Sí | Sí | Sí |
| Quantity inválida | Sí | Sí | Smoke | Sí |
| Saldo insuficiente | Sí | No | Smoke | Sí |
| Holdings insuficientes | Sí | No | Smoke | Sí |
| LIMIT PENDING | Sí | No | Smoke | Sí |
| Reserva BUY LIMIT | Sí | No | No | Sí |
| Reserva SELL LIMIT | Sí | No | No | Sí |
| Candidate isolation | Sí | No | No | Sí |
| Portfolio detail | API como oracle | Parcial | Sí | Sí |

---

## 10. Datos de prueba

Los tests no deben depender de un único estado compartido.

### Candidate IDs

Para ejecución automatizada se utilizarán candidate IDs independientes del usuario utilizado durante la exploración manual.

Ejemplo conceptual:

`qa-<run-id>-<worker>-<test>`

Esto evita:

- contaminación entre ejecuciones;
- dependencia del orden;
- interferencia con exploración manual;
- conflictos durante paralelización.

### Instrumentos

Los tests no deberían asumir datos innecesarios cuando puedan obtenerlos dinámicamente desde `/instruments`.

Cuando un escenario necesite un instrumento conocido, el ticker deberá ser configurable.

---

## 11. Aislamiento y manejo de estado

Cada escenario stateful debe controlar explícitamente sus precondiciones.

Estrategia principal:

1. obtener candidate ID aislado;
2. ejecutar `/reset`;
3. preparar únicamente el estado necesario;
4. ejecutar el comportamiento;
5. validar órdenes y portfolio.

No se debe depender del estado dejado por un test anterior.

---

## 12. Estrategia para `/reset`

`/reset` se utilizará como mecanismo de preparación de datos únicamente en el ambiente del challenge.

No se lo considera una dependencia aceptable para una estrategia de producción.

### Si `/reset` no estuviera disponible

La estrategia preferida sería:

1. generar usuarios/cuentas efímeras por ejecución;
2. utilizar datos aislados por run ID;
3. disponer de APIs de seed/factory en ambientes de prueba;
4. preparar estado mediante operaciones públicas válidas;
5. utilizar assertions state-aware cuando no pueda garantizarse estado vacío.

El objetivo es mantener tests independientes sin requerir destrucción global de datos.

---

## 13. LIMIT no determinístico

No se utilizarán sleeps fijos para esperar un estado terminal.

Patrón incorrecto:

`crear LIMIT → esperar 10 segundos → exigir FILLED`

Ese enfoque sería flaky porque la especificación permite:

- `PENDING`;
- `FILLED`;
- `REJECTED`.

La estrategia será validar invariantes según el estado observado.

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
- portfolio restaurado correctamente.

---

## 14. Contratos

Se validarán contratos relevantes sin acoplar excesivamente la suite a campos no esenciales.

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

Se priorizarán contratos semánticos sobre assertions excesivamente rígidas que generen falsos positivos ante extensiones compatibles de la API.

---

## 15. Bugs tiers

`X-Enable-Bugs` permite:

- `off`;
- `easy`;
- `medium`;
- `hard`.

### Golden baseline

`off` es la única configuración utilizada como quality gate principal.

La suite debe quedar verde con `off`.

### Bug tiers

Una vez establecida la baseline, se ejecutará la misma cobertura sobre:

- `easy`;
- `medium`;
- `hard`.

El objetivo no es hacer que esas ejecuciones queden verdes, sino evaluar la sensibilidad de la suite ante comportamientos defectuosos.

Se tratarán como una forma de mutation testing controlado.

---

## 16. Criterios de entrada

Antes de ejecutar la suite:

- dependencias instaladas;
- API disponible;
- variables requeridas configuradas;
- `X-Enable-Bugs=off` para golden run;
- candidate IDs válidos;
- ambiente mobile disponible cuando corresponda.

---

## 17. Criterios de salida

La golden suite se considera aceptable cuando:

- P0 automatizados pasan con `bugsTier=off`;
- no existen defectos High abiertos sin documentar;
- fallos conocidos poseen trazabilidad;
- resultados son reproducibles;
- los tests no dependen del orden;
- LIMIT no presenta flakiness por esperas arbitrarias;
- reporting es legible;
- README permite una ejecución clara.

---

## 18. Reporting y evidencia

Se mantendrán separados:

### Defectos

`qa/docs/BUG_REPORT.md`

con detalle por bug en:

`qa/docs/bugs/`

y evidencia seleccionada en:

`qa/docs/evidence/`

### Reportes automáticos

La suite generará reportes legibles para humanos y CI.

Formatos objetivo:

- HTML;
- JUnit XML.

Los reportes generados no sustituyen al bug report funcional.

---

## 19. CI

La estrategia de CI deberá incluir como mínimo:

1. instalación reproducible;
2. quality checks relevantes;
3. golden API suite con `bugsTier=off`;
4. tests de lógica cliente;
5. generación de reportes;
6. artifacts ante fallos.

Las ejecuciones sobre `easy`, `medium` y `hard` podrán ejecutarse como jobs separados y no necesariamente bloquear el merge.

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

---

## 21. Hallazgos conocidos

Durante la exploración se confirmó al menos un defecto funcional:

- `QA-001` — inconsistencia de sincronización en Position Detail respecto del portfolio actualizado.

Detalle:

[`BUG_REPORT.md`](./BUG_REPORT.md)

Este defecto no modifica las expectativas de negocio del backend, pero sí influye en la selección de cobertura mobile E2E.

---

## 22. Principios de automatización

La implementación deberá seguir estos principios:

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
- trazabilidad entre riesgo, test y hallazgo.