# Cocos QA Automation Challenge

Solución de QA Automation para la aplicación de trading React Native / Expo del challenge de Cocos.

La estrategia prioriza riesgo de negocio e integridad financiera por encima de cantidad de casos: las invariantes de cash, holdings, órdenes y reservas se validan principalmente en API; la lógica determinística del frontend se cubre con unit tests; y la automatización mobile se mantiene deliberadamente reducida a journeys críticos de integración.

## Estrategia y decisiones

La solución combina tres capas de automatización:

| Capa                  | Herramienta                         | Objetivo                                                    |
| --------------------- | ----------------------------------- | ----------------------------------------------------------- |
| Unit / business logic | Bun Test                            | Validar lógica determinística de frontend sin costo de UI   |
| API integration       | Playwright Test                     | Validar contratos, reglas financieras, estado e invariantes |
| Mobile E2E            | WebdriverIO + Appium + UiAutomator2 | Validar journeys críticos reales en Android                 |

La API es la capa principal porque el mayor riesgo del sistema está en la integridad financiera: cash, holdings, reservas, órdenes ejecutadas y aislamiento entre candidatos.

Los tests mobile no duplican toda la cobertura API. Se reservan para comprobar que los flujos críticos funcionan correctamente a través de la aplicación real.

Las órdenes `LIMIT` son no determinísticas. Por esa razón, la suite no espera artificialmente un único estado final: valida transiciones permitidas e invariantes financieras compatibles con `PENDING`, `FILLED` y `REJECTED`.

El plan completo, incluyendo alcance, fuera de alcance, riesgos, supuestos y estrategia de estado, está en:

[`qa/docs/TEST_PLAN.md`](qa/docs/TEST_PLAN.md)

---

## Quick start

### 1. Instalar dependencias

El repositorio incluye lockfile. Para una instalación reproducible:

```sh
bun install --frozen-lockfile
```

### 2. Crear `.env`

Linux/macOS:

```sh
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Configurar un candidate ID propio:

```env
EXPO_PUBLIC_API_URL=https://dummy-api-topaz.vercel.app
EXPO_PUBLIC_CANDIDATE_ID=your-unique-candidate-id
EXPO_PUBLIC_BUGS_TIER=off
```

Para la regresión normal debe mantenerse:

```env
EXPO_PUBLIC_BUGS_TIER=off
```

`off` representa la golden baseline documentada por el challenge.

### 3. Preparar Android

Para ejecutar la suite completa es necesario tener preparado el entorno mobile descrito en [Android mobile setup](#android-mobile-setup).

### 4. Ejecutar la validación completa

```sh
bun run qa:all
```

Este es el entry point canónico de la solución.

Ejecuta secuencialmente:

```text
static checks
→ unit
→ API
→ mobile E2E
```

---

## Comandos QA

| Comando             | Propósito                                          |
| ------------------- | -------------------------------------------------- |
| `bun run qa:check`  | Prettier, ESLint y TypeScript de automation mobile |
| `bun run qa:unit`   | Unit/business-logic tests bajo `src`               |
| `bun run qa:api`    | Regresión API con Playwright                       |
| `bun run qa:mobile` | Regresión mobile Android                           |
| `bun run qa:all`    | Quality gate local completo                        |

Las capas pueden ejecutarse individualmente para diagnóstico.

Por ejemplo, API y unit no requieren un emulador Android:

```sh
bun run qa:check
bun run qa:unit
bun run qa:api
```

---

## Environment

`.env` configura la aplicación y la ejecución mobile:

| Variable                   | Requerida          | Descripción                                              |
| -------------------------- | ------------------ | -------------------------------------------------------- |
| `EXPO_PUBLIC_API_URL`      | sí                 | Base URL de la trading API                               |
| `EXPO_PUBLIC_CANDIDATE_ID` | sí para app/mobile | Tenant usado para aislar órdenes, cash y holdings        |
| `EXPO_PUBLIC_BUGS_TIER`    | no                 | `off`, `easy`, `medium` o `hard`; golden baseline: `off` |

Las variables `EXPO_PUBLIC_*` son consumidas por Expo. Si se modifica `.env`, reiniciar Metro antes de validar nuevamente la aplicación.

La suite API genera candidate IDs aislados para evitar dependencia entre tests y puede utilizar `QA_BUGS_TIER` como override durante las pruebas de sensibilidad.

Ejemplo en PowerShell:

```powershell
$env:QA_BUGS_TIER = "easy"
bun run qa:api

$env:QA_BUGS_TIER = "off"
```

Los niveles distintos de `off` no forman parte del quality gate de regresión.

---

## Android mobile setup

La capa mobile requiere:

- Bun;
- Node.js compatible con Expo SDK 56;
- Java/JDK;
- Android SDK;
- `adb`;
- Android Emulator o dispositivo compatible;
- Appium;
- UiAutomator2 driver.

El entorno utilizado durante la validación final fue Android sobre un Pixel 7 emulator.

### Instalar UiAutomator2

Una sola vez:

```sh
bunx appium driver install uiautomator2
```

Verificación:

```sh
bunx appium driver list --installed
```

### Configuración default

```text
device name: Pixel_7
UDID: emulator-5554
package: com.cocos.trading
activity: .MainActivity
```

Puede sobrescribirse mediante:

```text
MOBILE_DEVICE_NAME
MOBILE_DEVICE_UDID
MOBILE_APP_PACKAGE
MOBILE_APP_ACTIVITY
```

### Verificar dispositivo

```sh
adb devices
```

El dispositivo esperado debe aparecer como `device`, no como `offline` o `unauthorized`.

### Construir e instalar la app

Cuando el proyecto nativo todavía no está preparado:

```sh
bun run prebuild
bun run android
```

### Levantar Metro

Mantener Metro corriendo en una terminal separada:

```sh
bun run start
```

Para Android vía ADB:

```sh
adb reverse tcp:8081 tcp:8081
```

Verificar Metro:

```sh
curl http://127.0.0.1:8081/status
```

Respuesta esperada:

```text
packager-status:running
```

### Ejecutar mobile

```sh
bun run qa:mobile
```

El WDIO config inicia Appium automáticamente utilizando la instalación local mediante `@wdio/appium-service`. No es necesario iniciar manualmente un Appium global.

---

## Arquitectura de automation

```text
.github/
└── workflows/
    └── qa.yml

qa/
├── api/
│   ├── reporters/
│   ├── support/
│   └── tests/
├── docs/
│   ├── bugs/
│   ├── evidence/
│   ├── BUG_REPORT.md
│   ├── CONCURRENCY_EXPLORATION.md
│   ├── EXECUTION_RESULTS.md
│   └── TEST_PLAN.md
├── mobile/
│   ├── support/
│   └── tests/
├── postman/
└── reports/

src/
└── features/
    └── **/*.test.ts
```

`qa/reports/` contiene artifacts generados durante runtime y está ignorado por Git.

La evidencia permanente de bugs y exploraciones que forman parte de la entrega vive en:

```text
qa/docs/evidence/
```

---

## Cobertura API

La suite utiliza Playwright Test + TypeScript.

Cobertura implementada:

| ID       | Cobertura                                           |
| -------- | --------------------------------------------------- |
| `API-01` | Reset de cuenta                                     |
| `API-02` | Headers requeridos                                  |
| `API-03` | Instruments y consistencia de search                |
| `API-04` | MARKET BUY                                          |
| `API-05` | MARKET SELL                                         |
| `API-06` | Validaciones negativas e invariantes de no-mutación |
| `API-07` | LIMIT BUY                                           |
| `API-08` | LIMIT SELL                                          |
| `API-09` | Aislamiento entre candidatos                        |

Las assertions no se limitan a comprobar que un request responde.

Se validan, entre otros:

- status codes;
- schemas/contratos;
- status de órdenes;
- cash;
- holdings;
- order history;
- reservas;
- ausencia de mutaciones ante requests inválidos;
- aislamiento entre candidates.

Las comparaciones monetarias se realizan con criterio de precisión financiera en lugar de depender de igualdad ingenua de floating point.

Ejecutar:

```sh
bun run qa:api
```

---

## Unit / business logic

La capa unit cubre lógica que puede validarse de forma rápida y determinística sin UI.

Incluye:

- sanitización de inputs;
- normalización numérica;
- conversión ARS → shares mediante floor;
- rechazo cuando el monto ARS no alcanza para una acción;
- rechazo de cantidades fraccionarias;
- validación de LIMIT price;
- construcción de payloads;
- cálculos de portfolio;
- order history;
- búsqueda;
- helpers de chart.

Ejecutar:

```sh
bun run qa:unit
```

---

## Mobile E2E

La capa mobile cubre tres journeys de alto riesgo:

| ID       | Escenario                            | Riesgo validado                                          |
| -------- | ------------------------------------ | -------------------------------------------------------- |
| `MOB-01` | MARKET BUY critical journey          | Integración completa de compra y propagación UI/backend  |
| `MOB-02` | Partial MARKET SELL critical journey | Reducción correcta de holdings e historial               |
| `MOB-03` | Insufficient-cash BUY rejection      | Una operación rechazada no debe persistirse como exitosa |

Ejecutar:

```sh
bun run qa:mobile
```

Los tests utilizan setup API cuando eso evita repetir pasos UI de bajo valor.

Por ejemplo, `MOB-02` prepara holdings mediante API y valida el comportamiento SELL a través de la aplicación.

Cada escenario es independiente y no depende de que otro mobile test haya corrido antes.

---

## Estado, aislamiento y reset

La API mantiene estado por `X-Candidate-Id`, por lo que aislamiento y preparación de estado son parte central del diseño.

### API

Los tests API utilizan candidate IDs aislados/dinámicos.

Esto evita:

- dependencia de orden de ejecución;
- contaminación entre escenarios;
- colisiones con otros candidatos;
- dependencia de estado residual de ejecuciones anteriores.

### Mobile

La capa mobile utiliza el candidate configurado en `.env` y prepara/resetear su estado antes del escenario cuando corresponde.

### Estrategia sin `/reset`

`POST /reset` es aceptable en este challenge porque existe específicamente para facilitar preparación de escenarios sobre tenants aislados.

En un entorno productivo o compartido donde reset no exista, la estrategia propuesta sería:

- identities/tenants efímeros;
- datos seeded determinísticamente;
- preparación state-aware;
- cleanup únicamente de recursos creados por el test;
- recursos únicos por ejecución;
- nunca resetear destructivamente estado compartido.

---

## Estrategia para órdenes LIMIT

La resolución de LIMIT es no determinística.

Por diseño, los tests no hacen:

```text
crear LIMIT
→ sleep fijo
→ esperar siempre FILLED
```

En cambio validan:

```text
PENDING → PENDING
PENDING → FILLED
PENDING → REJECTED
```

y las invariantes financieras correspondientes.

Para BUY se valida la consistencia de cash reservado/consumido/liberado.

Para SELL se valida la consistencia de shares reservadas/consumidas/liberadas.

Esto reduce flakiness y valida la regla de negocio en lugar de una temporización accidental.

---

## Priorización basada en riesgo

Los riesgos de mayor prioridad fueron:

| Riesgo                                       | Cobertura principal          |
| -------------------------------------------- | ---------------------------- |
| Overspending / cash incorrecto               | API MARKET BUY / LIMIT BUY   |
| Overselling / holdings incorrectos           | API MARKET SELL / LIMIT SELL |
| Requests inválidos mutando estado            | API negative coverage        |
| Reserva incorrecta en PENDING                | API LIMIT                    |
| Fuga de estado entre candidatos              | Candidate isolation          |
| Conversión incorrecta ARS → shares           | Unit                         |
| Payload/validación incorrecta del formulario | Unit                         |
| Integración BUY real en app                  | `MOB-01`                     |
| Integración SELL real en app                 | `MOB-02`                     |
| Error de fondos tratado como éxito           | `MOB-03`                     |

El objetivo fue priorizar fallas capaces de producir una representación financiera incorrecta antes que maximizar cantidad de escenarios UI.

---

## Fuera de alcance

Se decidió no cubrir exhaustivamente:

- todas las combinaciones UI posibles de instrumento × side × type × cantidad;
- todos los casos API nuevamente a nivel mobile;
- iOS E2E;
- load testing;
- stress testing;
- performance benchmarking;
- seguridad/pentest;
- exhaustividad de todos los bug tiers intencionales;
- pruebas distribuidas de concurrencia de alto volumen.

Motivo: bajo el tiempo y alcance del challenge, esas capas tienen menor retorno que validar profundamente invariantes financieras, estado, contratos y journeys críticos.

Se realizó adicionalmente una exploración dirigida de concurrencia de dos requests por escenario; no se presenta como load/stress testing.

Detalle:

[`qa/docs/CONCURRENCY_EXPLORATION.md`](qa/docs/CONCURRENCY_EXPLORATION.md)

---

## Bug tiers

La API permite:

```text
off
easy
medium
hard
```

`off` es la golden baseline.

`easy`, `medium` y `hard` inyectan defectos deliberadamente para comprobar si la automation es sensible a comportamiento incorrecto.

Resultados observados:

| Tier     | Passed | Failed | Flaky | Skipped |
| -------- | -----: | -----: | ----: | ------: |
| `off`    |     21 |      0 |     0 |       0 |
| `easy`   |     20 |      1 |     0 |       0 |
| `medium` |     14 |      7 |     0 |       0 |
| `hard`   |     13 |      8 |     0 |       0 |

Los failures bajo tiers mutados son esperados y no se clasifican como product bugs.

Detalle:

[`qa/docs/EXECUTION_RESULTS.md`](qa/docs/EXECUTION_RESULTS.md)

---

## Findings confirmados

Los findings funcionales fueron reproducidos utilizando:

```text
X-Enable-Bugs=off
```

| ID       | Finding                                                                                    | Severity | Priority |
| -------- | ------------------------------------------------------------------------------------------ | -------- | -------- |
| `QA-001` | Position detail puede quedar desincronizado respecto del portfolio actualizado             | Medium   | P1       |
| `QA-002` | Bottom navigation solapa parcialmente el último contenido scrolleable                      | Low      | P2       |
| `QA-003` | Una cantidad entera extremadamente grande puede perder precisión en el resumen de la orden | Medium   | P1       |

Cada reporte contiene:

- pasos de reproducción;
- resultado esperado;
- resultado actual;
- severidad/prioridad;
- impacto;
- evidencia;
- notas técnicas sin asumir root cause no confirmado.

Índice:

[`qa/docs/BUG_REPORT.md`](qa/docs/BUG_REPORT.md)

Evidencia:

```text
qa/docs/evidence/
```

Los defects generados intencionalmente mediante `easy`, `medium` y `hard` no forman parte de este bug report.

---

## Exploración de concurrencia

Se realizaron tres carreras controladas adicionales con `bugs=off`:

| ID        | Riesgo                                          | Resultado |
| --------- | ----------------------------------------------- | --------- |
| `RACE-01` | Concurrent MARKET BUY vs shared cash            | PASS      |
| `RACE-02` | Concurrent MARKET SELL vs shared holdings       | PASS      |
| `RACE-03` | Concurrent LIMIT BUY vs shared cash reservation | PASS      |

No se observaron violaciones de las invariantes evaluadas en esas ejecuciones.

Esto no demuestra ausencia absoluta de race conditions y no se presenta como load/stress testing.

Metodología, limitaciones y evidencia:

[`qa/docs/CONCURRENCY_EXPLORATION.md`](qa/docs/CONCURRENCY_EXPLORATION.md)

---

## Reports y evidencia

### API

Cada ejecución genera un directorio:

```text
qa/reports/<run-id>/
```

Incluye:

- HTML report;
- JUnit XML;
- evidence JSON;
- output estructurado por test.

La consola imprime links directos a la evidencia.

Para abrir el HTML de un run:

```sh
npx playwright show-report qa/reports/<run-id>/html
```

### Mobile

Cada escenario genera:

```text
qa/reports/mobile/<run-id>/evidence/<scenario-id>/
```

Con:

```text
journey.mp4
final-screen.png
page-source.xml
evidence.json
```

También se generan logs de Appium bajo:

```text
qa/reports/mobile/appium/
```

Los reports runtime están ignorados por Git para evitar versionar artifacts efímeros.

La evidencia permanente de findings y exploración se mantiene bajo:

```text
qa/docs/evidence/
```

---

## Resultados finales validados

Última baseline validada con `bugs=off`:

| Capa                        | Resultado                                  |
| --------------------------- | ------------------------------------------ |
| Static QA checks            | PASS                                       |
| Unit                        | 50 passed / 0 failed                       |
| API                         | 21 passed / 0 failed / 0 flaky / 0 skipped |
| Mobile E2E                  | 3 passed / 0 failed                        |
| `bun run qa:all`            | PASS                                       |
| GitHub Actions quality gate | PASS                                       |

Detalle:

[`qa/docs/EXECUTION_RESULTS.md`](qa/docs/EXECUTION_RESULTS.md)

---

## CI

Workflow:

[`/.github/workflows/qa.yml`](.github/workflows/qa.yml)

GitHub Actions ejecuta automáticamente el quality gate ante:

- push a `main`;
- push a `challenge/**`;
- pull requests;
- ejecución manual mediante `workflow_dispatch`.

El job hosted en Ubuntu ejecuta:

```text
bun install --frozen-lockfile
bun run qa:check
bun run qa:unit
bun run qa:api
```

Además publica `qa/reports/` como artifact.

La ejecución del workflow fue validada exitosamente en GitHub Actions.

### Por qué mobile no corre en hosted CI

Mobile requiere:

- Android emulator;
- aplicación instalada;
- Metro;
- Appium;
- UiAutomator2.

Para este challenge se priorizó un CI rápido y reproducible para static/unit/API, dejando el E2E Android completo disponible mediante el comando local documentado.

En un pipeline mobile dedicado se podría agregar un runner preparado con emulator/app build/cache adecuado.

---

## Postman

`qa/postman/` contiene una colección y environment utilizados como apoyo a la exploración API.

No reemplaza la suite automatizada principal.

La fuente de regresión mantenida es Playwright.

Documentación:

[`qa/postman/POSTMAN.md`](qa/postman/POSTMAN.md)

---

## Troubleshooting mobile

### `Appium did not start within expected time`

o:

```text
ECONNREFUSED http://127.0.0.1:4723/session
```

Esto indica que la infraestructura WebDriver/Appium no pudo crear una sesión; no implica por sí mismo un failure funcional de `MOB-01/02/03`.

Verificar:

```sh
bunx appium --version
bunx appium driver list --installed
adb devices
```

UiAutomator2 debe estar instalado y el emulator debe aparecer disponible.

Si el puerto `4723` está ocupado por un proceso viejo, cerrarlo antes de volver a ejecutar.

En Windows:

```powershell
netstat -ano | findstr :4723
```

### App abre pero no conecta con Metro

Verificar Metro:

```sh
curl http://127.0.0.1:8081/status
```

y restablecer:

```sh
adb reverse tcp:8081 tcp:8081
```

### Emulator no encontrado

```sh
adb devices
```

Si el UDID difiere de `emulator-5554`, utilizar:

```text
MOBILE_DEVICE_UDID
```

### Se modificó `.env`

Reiniciar Metro para que Expo vuelva a cargar las variables públicas.

---

## Baseline TypeScript observation

El comando global del proyecto:

```sh
bunx tsc --noEmit
```

presenta una observación baseline relacionada con el side-effect import:

```text
src/app/_layout.tsx
../global.css
```

El stylesheet existe, pero el type checker global no encuentra declaraciones TypeScript para ese import lateral.

Esto se documenta como observación técnica baseline y no como product bug.

La automation mobile se valida independientemente mediante:

```sh
bun run qa:typecheck:mobile
```

---

## Documentación

| Documento                                                          | Propósito                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------ |
| [`TEST_PLAN.md`](qa/docs/TEST_PLAN.md)                             | Estrategia, alcance, riesgos, supuestos y out of scope |
| [`EXECUTION_RESULTS.md`](qa/docs/EXECUTION_RESULTS.md)             | Resultados finales y bug-tier sensitivity              |
| [`BUG_REPORT.md`](qa/docs/BUG_REPORT.md)                           | Índice de findings confirmados                         |
| [`CONCURRENCY_EXPLORATION.md`](qa/docs/CONCURRENCY_EXPLORATION.md) | Exploración de atomicidad/concurrencia                 |
| [`POSTMAN.md`](qa/postman/POSTMAN.md)                              | Material de exploración API                            |

---

## Comandos originales de la aplicación

Los workflows originales permanecen disponibles:

```sh
bun run start
bun run android
bun run ios
bun run prebuild
bun run format
bun run format:check
bun run lint
```

---

## Resumen de criterio

La solución prioriza:

1. integridad financiera;
2. aislamiento de estado;
3. assertions de negocio, no sólo status codes;
4. contracts y consistencia entre endpoints;
5. manejo correcto de no-determinismo LIMIT;
6. lógica frontend determinística en unit;
7. pocos E2E mobile, pero de alto valor;
8. evidencia y reporting reproducibles;
9. sensibilidad frente a defectos intencionales;
10. mantenibilidad y claridad para futuras extensiones.

La intención es que la suite pueda utilizarse como un quality gate real, no únicamente como una demostración del challenge.
