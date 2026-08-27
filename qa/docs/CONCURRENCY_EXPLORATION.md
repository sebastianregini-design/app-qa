@'

# Exploración dirigida de concurrencia

## Objetivo

Evaluar riesgos de atomicidad e integridad financiera ante operaciones concurrentes sobre recursos compartidos del mismo candidato.

Las pruebas fueron ejecutadas con:

`X-Enable-Bugs=off`

y utilizaron un `X-Candidate-Id` aislado por escenario.

El objetivo no fue realizar load, stress o performance testing, sino ejecutar carreras controladas de dos requests sobre invariantes financieras de alto impacto.

## Resultado general

| ID        | Riesgo                   | Operaciones concurrentes                          | Resultado |
| --------- | ------------------------ | ------------------------------------------------- | --------- |
| `RACE-01` | Overspending de cash     | 2 MARKET BUY compitiendo por el mismo cash        | PASS      |
| `RACE-02` | Overselling de holdings  | 2 MARKET SELL compitiendo por las mismas acciones | PASS      |
| `RACE-03` | Over-reservation de cash | 2 LIMIT BUY compitiendo por el mismo cash         | PASS      |

No se observaron violaciones de las invariantes evaluadas en las ejecuciones controladas realizadas.

---

## RACE-01 — Concurrent MARKET BUY vs shared cash

### Riesgo

Dos requests podrían validar simultáneamente que existe cash suficiente y ejecutar ambas operaciones, produciendo overspending o inconsistencias entre órdenes, cash y holdings.

### Setup

- Instrumento: `DYCA`
- Last price: `45,72`
- Cash inicial: `1.000.000,00`
- Quantity por request: `13.123`
- Notional por request: `599.983,56`
- Notional combinado: `1.199.967,12`

Cada BUY puede ejecutarse individualmente, pero ambas juntas superan el cash disponible.

### Resultado observado

- Request A: `400 Insufficient cash`
- Request B: `201 FILLED`
- MARKET BUY FILLED: `1`
- Holding DYCA final: `13.123`
- Cash final: `400.016,44`

### Invariantes verificadas

- como máximo una operación concurrente consumió el cash;
- cash final no negativo;
- holdings consistentes con las órdenes FILLED;
- no se observó overspending ni lost update.

### Resultado

`PASS`

Evidencia:

[`RACE-01-market-buy.txt`](./evidence/concurrency/RACE-01-market-buy.txt)

---

## RACE-02 — Concurrent MARKET SELL vs shared holdings

### Riesgo

Dos requests podrían validar simultáneamente que existen acciones suficientes y vender una cantidad combinada superior a los holdings disponibles.

### Setup

- Instrumento: `DYCA`
- Holding inicial: `10`
- SELL por request: `7`
- SELL combinado: `14`
- Cash antes de la carrera: `999.542,80`

Cada SELL puede ejecutarse individualmente, pero ambas juntas requieren más acciones que las disponibles.

### Resultado observado

- Request A: `201 FILLED`
- Request B: `400 Insufficient shares`
- SELL FILLED: `1`
- Holding final DYCA: `3`
- Cash final: `999.862,84`

### Invariantes verificadas

- como máximo una SELL consumió los holdings disponibles;
- holdings no negativos;
- holding final consistente con las órdenes FILLED;
- cash final consistente con la venta ejecutada.

### Resultado

`PASS`

Evidencia:

[`RACE-02-market-sell.txt`](./evidence/concurrency/RACE-02-market-sell.txt)

---

## RACE-03 — Concurrent LIMIT BUY vs shared cash reservation

### Riesgo

Dos LIMIT BUY concurrentes podrían reservar simultáneamente cash que individualmente está disponible pero cuya obligación combinada supera los fondos del candidato.

### Setup

- Instrumento: `DYCA`
- LIMIT price: `45,72`
- Cash inicial: `1.000.000,00`
- Quantity por request: `13.123`
- Notional por request: `599.983,56`
- Notional combinado: `1.199.967,12`

### Resultado observado

- Request A: `400 Insufficient cash`
- Request B: `201 PENDING`
- La orden aceptada evolucionó posteriormente a `FILLED`
- Notional comprometido observado: `599.983,56`
- Cash final: `400.016,44`
- Holding DYCA final: `13.123`

La transición `PENDING → FILLED` es válida según el comportamiento no determinístico permitido para órdenes LIMIT.

### Invariantes verificadas

- no coexistieron dos LIMIT BUY financieramente comprometidas por encima del cash disponible;
- el compromiso observado no superó el cash inicial;
- cash final no negativo;
- orden y portfolio quedaron financieramente consistentes.

### Resultado

`PASS`

Evidencia:

[`RACE-03-limit-buy.txt`](./evidence/concurrency/RACE-03-limit-buy.txt)

---

## Idempotencia

Estos escenarios no validan idempotencia de `POST /orders`.

El contrato disponible no define mecanismos como:

- `Idempotency-Key`;
- `client_order_id`;
- request deduplication.

Por lo tanto, dos requests con el mismo payload no constituyen por sí mismas un defecto.

El propósito de estos escenarios fue evaluar atomicidad ante competencia por recursos financieros compartidos.

## Limitaciones

Estos resultados demuestran que no se observaron violaciones en las carreras controladas ejecutadas.

No demuestran ausencia absoluta de race conditions.

Esta exploración:

- no es load testing;
- no es stress testing;
- no prueba múltiples niveles de concurrencia;
- no evalúa todas las combinaciones posibles;
- no reemplaza pruebas transaccionales internas del backend.

Se ejecutó una carrera controlada por escenario para obtener señal adicional sobre riesgos financieros de alto impacto.

## Conclusión

Las tres carreras dirigidas ejecutadas con `bugs=off` preservaron las invariantes financieras evaluadas.

Se observó protección frente a:

- doble consumo concurrente de cash en MARKET BUY;
- doble consumo concurrente de holdings en MARKET SELL;
- doble compromiso concurrente de cash en LIMIT BUY.

No se generó un bug report a partir de estos escenarios porque no se confirmó comportamiento incorrecto.
'@ | Set-Content `  .\qa\docs\CONCURRENCY_EXPLORATION.md`
-Encoding utf8
