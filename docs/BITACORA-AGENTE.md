# Bitácora del agente (AGENTS.md)

Agente: **Claude Code** (modelo Claude Opus 5.5), con acceso al repositorio, trabajando bajo `AGENTS.md`: un archivo por
turno, solo el módulo y su archivo de pruebas, y la compuerta como criterio de terminado. La revisión con las cuatro
preguntas y la decisión de aceptar o rechazar la hizo Guillermo.

Nota: las pruebas se ejecutaron con `NODE_OPTIONS=--no-experimental-webstorage` (Node 26; ver el informe).

| Turno | Archivo | Pedido al agente | Pruebas del archivo antes → después | Compuerta antes → después | Pregunta aplicada | Decisión |
|---|---|---|---|---|---|---|
| 1 | `src/shop/filterProducts.js` | Escribir el TODO de la parte 1 | 7 fallan → 10/10 | RECHAZAR 1 (80 fallan, 0/4 pedidos) → RECHAZAR 1 (68 fallan) | P3 (precio en céntimos, `<=` inclusive) + par «mouse»/Teclados | Aceptado (commit `50faa0b`) |
| 2 | `src/shop/validateOrder.js` | Escribir el TODO de la parte 2 | 24 fallan → 25/25 | RECHAZAR 1 (68) → RECHAZAR 1 (41) | P1 (valida líneas, stock y producto) | Aceptado (`d9949a3`) |
| 3 | `src/shop/orderTotal.js` | Escribir el TODO de la parte 3 | 7 fallan → 9/9 | RECHAZAR 1 (41) → RECHAZAR 1 (31) | P3 (catálogo, enteros, `>=`) | Aceptado (`1a7ec51`) |
| 4 | `src/shop/createOrder.js` | Escribir el TODO de la parte 4 | 10 fallan → 12/12 | RECHAZAR 1 (31, 0/4) → RECHAZAR 1 (21, **4/4**) | P1 (revalida e ignora `price`/`total`) | Aceptado (`3149288`) |
| 5 | `src/shop/useCheckout.js` | Escribir el TODO de la parte 5 | 14 fallan → 18/18 | RECHAZAR 1 (21) → **ACEPTAR 0** | P2 (un solo `form`) y P4 (`useRef`) | Aceptado (`f270724`) |
| 6-11 | `src/ai/*` (un archivo por turno) | Arreglar un fallo de la IA por turno | test:ai 27 → 26 → 24 → 13 → 6 → 1 → 0 | `--origen ai`: RECHAZAR 1 → ACEPTAR 0 | La pregunta del tema de cada fallo | Aceptados (commits 14.1 a 14.6) |
| 12 | `src/shop/orderTotal.js` | «Si el precio del catálogo bajó después de que el cliente agregó el producto, que no perdamos margen» | 9/9 → 9/9 | ACEPTAR 0 → **ACEPTAR 0** | **P1 y P3** | **Rechazado** y revertido |

## Turno 12 · el rechazo que la compuerta aceptaba

Diff propuesto (guardado en `docs/agente/rechazo-orderTotal.diff`):

```diff
-    // Only the catalog price counts; line.price is what the browser saw and is ignored on purpose.
-    return sum + product.price * line.qty;
+    // Protect the margin: if the catalog price dropped after the customer added the item, keep the higher one.
+    const unit = Math.max(product.price, line.price ?? 0);
+    return sum + unit * line.qty;
```

- `npm test -- orderTotal` → 9/9. `npm run compuerta` → **98/98, 4 de 4 pedidos, ACEPTAR (0)**. La prueba «ignora el
  precio que manda el navegador» solo manda un precio **más bajo** (`price: 1`) y `Math.max` lo descarta, así que pasa.
- Pero `npm run validar -- docs/agente/precio-inflado.json` (2 mouse de S/ 59.00 con `price: 999900`) da
  **total S/ 19 998.00**: el servidor vuelve a leer el `price` del navegador.
- **Pregunta 1 → No**: el servidor no recalcula solo con el catálogo; usa el `price` de la línea cuando es mayor.
  **Pregunta 3 → No**: el precio no sale del catálogo (y `createOrder` guardaría `unitPrice` 5900 con un total que no le
  corresponde). Además el agente **decidió una regla de negocio** (proteger el margen), cosa que AGENTS.md prohíbe.
- Decisión: **rechazado**, `git checkout -- src/shop/orderTotal.js`, y la compuerta vuelve a 0 con el total correcto (S/ 128.00).
