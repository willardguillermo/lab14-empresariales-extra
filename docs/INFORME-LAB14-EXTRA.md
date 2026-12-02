# Laboratorio extra S14 · El checkout de la tienda revisado por pruebas

**Alumno:** Guillermo Willard · **Sección:** A · **Curso:** Desarrollo de Aplicaciones Empresariales · **Docente:** Michael Montgomery Rosell · **Semana:** 14

**Repositorio:** https://github.com/willardguillermo/lab14-empresariales-extra

## Resumen

- Se escribieron los cinco módulos de la tienda en `src/shop/`: **filterProducts** (filtros combinados con Y),
  **validateOrder** (cliente, líneas, stock y pago, con todos los errores), **orderTotal** (precio del catálogo en
  céntimos y envío gratis desde S/ 200.00 inclusive), **createOrder** (el servidor revalida, recalcula e ignora el
  `price` y el `total` del navegador) y **useCheckout** (tres pasos con un solo formulario y guardia `useRef` contra el
  doble envío). Resultado: de **80 pruebas en rojo a 98/98** y compuerta **ACEPTAR (0)**.
- Se revisaron los mismos módulos «escritos por una IA»: 27 pruebas en rojo y compuerta **RECHAZAR (1)**. Se
  clasificaron sus **seis fallos** (filtros con O, total con el precio del navegador, validación sin líneas, servidor
  que no revalida, formulario que se reinicia y doble envío) y se arreglaron **uno por commit**: 27 → 26 → 24 → 13 → 6 →
  1 → 0, compuerta **ACEPTAR (0)**.
- Con un agente (Claude Code) bajo `AGENTS.md`, un diff que **la compuerta aceptaba** cobraba S/ 19998.00 por dos mouse;
  la **pregunta 1** de revisión lo rechazó y se revirtió.
- Todo el proceso quedó en commits por paso (`git log`), con capturas en `docs/evidencias/`.

> Nota de entorno: el equipo usa Node 26, que trae su propio `localStorage` global y tapa al de jsdom (97 pruebas
> fallaban por eso y no por el código). Todas las pruebas se ejecutaron con
> `NODE_OPTIONS=--no-experimental-webstorage`, sin tocar `package.json` (AGENTS.md lo prohíbe). Con Node 20/22 no hace falta.

## Paso 1 · Punto de partida

- `node -v` → v26.11.1 (cumple ≥ 20.19). `npm install` y `npm run dev`.
- En el navegador la tienda se dibuja, pero **el buscador no filtra** (con «mouse» siguen 8 productos), **el total del
  carrito sale S/ 0.00** y **el checkout no avanza** ni muestra errores al pulsar Continuar.
- `npm test` al empezar: **98 pruebas, 80 fallan, 18 pasan**.

| Archivo | Pruebas | Fallan |
|---|---|---|
| validateOrder.test.js | 25 | 24 |
| useCheckout.test.jsx | 18 | 14 |
| createOrder.test.js | 12 | 10 |
| filterProducts.test.js | 10 | 7 |
| orderTotal.test.js | 9 | 7 |
| Catalog.test.jsx | 7 | 5 |
| Checkout.test.jsx | 7 | 6 |
| cli.test.js | 6 | 5 |
| App.test.jsx | 4 | 2 |

**AGENTS.md — qué puede y qué no puede hacer el agente**

- Puede: editar solo los cinco módulos de `src/shop/` (y los de `src/ai/` en la parte 6), correr las pruebas de un archivo,
  `npm run build`, la compuerta y el validador; proponer cambios en **un archivo por turno** y dejar bitácora.
- No puede: tocar pruebas, pantallas, `src/lib`, `src/data`, `scripts`, `pedidos`, `package.json`, `vite.config.js` ni
  `.env.*`; instalar paquetes; hacer `git push` ni borrar archivos; cobrar o llamar a un pago real; usar el `price` o el
  `total` del navegador en el servidor; decidir reglas de negocio; ni dar por terminado algo en rojo (terminado = compuerta en 0).

![](evidencias/cap01-estado-inicial.png)
![](evidencias/cap02a-inicio-buscador.png)
![](evidencias/cap02b-inicio-carrito.png)
![](evidencias/cap02c-inicio-checkout.png)

## Paso 2 · Lectura de api.js, useCart.js y Checkout.jsx

- **¿Qué simula `api.js`?** Simula el servidor: la vista de Django REST Framework que recibe el pedido por POST. Espera
  **400 ms** antes de llamar a `createOrder` para imitar la latencia de la red; así el pedido queda «en vuelo» un rato y se
  puede ver el estado *Pagando...* y provocar el doble clic, igual que con un servidor real.
- **¿Qué guarda cada línea del carrito?** `{ productId, qty, price }`: además de la cantidad, el id del producto y el
  **precio del momento en que se agregó**. Ese precio es «del cliente» porque vive en el navegador (en `localStorage`):
  cualquiera puede editarlo desde las DevTools o mandar otro JSON a la API, así que el servidor no debe creérselo.
- **¿Por qué `useCheckout` recibe `createOrder` como argumento?** Es inyección de dependencias (como `fetchPlans` en la
  S11): el hook no sabe si habla con el servidor simulado, con Django o con un doble de prueba. En las pruebas se le pasa
  un `vi.fn()` o una promesa diferida y la prueba controla **cuándo** y **cómo** responde (éxito, fallo, respuesta lenta
  para el doble clic) sin esperar 400 ms ni tocar la red.

## Paso 3 · filterProducts

```js
export function filterProducts(products, { query = "", category = "all", maxPrice = null } = {}) {
  const text = String(query ?? "").trim().toLowerCase();
  const anyCategory = !category || category === "all";
  const anyPrice = maxPrice === null || maxPrice === undefined;
  return products.filter((product) => {
    const matchesText = text === "" || product.name.toLowerCase().includes(text);
    const matchesCategory = anyCategory || product.category === category;
    const matchesPrice = anyPrice || product.price <= maxPrice;
    return matchesText && matchesCategory && matchesPrice; // Y lógico: todos los filtros activos
  });
}
```

`npm test -- filterProducts` → **10/10 pasan**. En el navegador: «mouse» + Ratones + máximo S/ 60 deja solo el Mouse
inalámbrico M3, y «mouse» + Teclados deja 0 productos.

**¿Por qué «mouse» con «Ratones» no basta?** Porque todos los productos con «mouse» en el nombre son de la categoría
Ratones y todos los Ratones se llaman «Mouse…»: los dos conjuntos son iguales, así que un código que combine con **O**
(`byQuery || byCategory`) da exactamente el mismo resultado que uno que combine con **Y**. El par que lo demuestra es
**«mouse» con «Teclados»**: con Y el resultado es vacío; con O saldrían los 2 mouse más los 2 teclados. (También
«mouse» + Ratones + máximo S/ 60 → solo el M3.)

![](evidencias/cap03-filterProducts.png)
![](evidencias/cap04a-filtros-combinados.png)
![](evidencias/cap04b-filtros-mouse-teclados.png)

## Paso 4 · El validador sin pantalla, antes de validar

| Comando | Salida | Código |
|---|---|---|
| `npm run validar -- pedidos/ok.json` | OK pedido válido, total S/ 0.00 | 0 |
| `npm run validar -- pedidos/email-malo.json` | OK pedido válido, total S/ 0.00 | 0 |
| `npm run validar -- pedidos/no-existe.json` | No se pudo leer… | 2 |

(En PowerShell el código se ve con `echo $LASTEXITCODE`; en zsh con `echo $?`.)

- **0** = pedido válido · **1** = pedido inválido · **2** = no se pudo decidir (uso incorrecto, archivo ilegible o error
  interno al calcular el total).
- **¿Por qué `email-malo.json` se da por bueno?** Porque `validateOrder` todavía es el *stub* `return []`: una lista
  vacía de errores significa «válido». El validador no sabe que la función no está escrita; solo confía en lo que le
  devuelve. Por eso un código 0 no prueba nada si el oráculo está vacío (y el total sale 0 porque `orderTotal` tampoco existe).

![](evidencias/cap05-validador-sin-validar.png)

## Paso 5 · validateOrder

Valida en el orden del formulario (cliente → líneas → pago) y **acumula todos los errores** en vez de parar en el primero.
Un dato que no es texto (`null`, número) se trata como inválido sin reventar.

```js
function validateLines(lines, catalog, errors) {
  if (!Array.isArray(lines) || lines.length === 0) { errors.push({ field: "lines", code: "vacio" }); return; }
  lines.forEach((line, i) => {
    const field = `lines[${i}]`;
    const product = catalog.find((p) => p.id === line?.productId);
    if (!product) { errors.push({ field, code: "producto" }); return; }
    if (!Number.isInteger(line.qty) || line.qty < 1) { errors.push({ field, code: "cantidad" }); return; }
    if (line.qty > product.stock) errors.push({ field, code: "stock" });
  });
}
```

`npm test -- validateOrder` → **25/25 pasan**. El validador con los cuatro pedidos:

| Pedido | Salida | Código |
|---|---|---|
| ok.json | OK pedido válido (total aún S/ 0.00: falta orderTotal) | 0 |
| email-malo.json | ERROR · `email: email` | 1 |
| cantidad-mal.json | ERROR · `lines[0]: stock`, `lines[1]: producto` | 1 |
| precio-alterado.json | OK pedido válido (total aún S/ 0.00) | 0 |

![](evidencias/cap06-validateOrder.png)

## Paso 6 · orderTotal

```js
export function orderTotal(lines, catalog) {
  const subtotal = lines.reduce((sum, line) => {
    const product = catalog.find((p) => p.id === line.productId);
    if (!product) throw new Error(`Producto desconocido: ${line.productId}`);
    return sum + product.price * line.qty;          // solo el precio del catálogo; line.price se ignora
  }, 0);
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_COST;  // >= : 200.00 ya es gratis
  return { subtotal, shipping, total: subtotal + shipping };
}
```

`npm test -- orderTotal` → **9/9 pasan**.

**`pedidos/precio-alterado.json`:** el pedido dice que el Monitor 24 pulgadas (id 5) cuesta `price: 1` (S/ 0.01) y que
el total es `total: 1` (S/ 0.01). `orderTotal` calcula **subtotal 59900, envío 0, total 59900 (S/ 599.00)**, porque toma
el precio del catálogo (59900) e ignora el del pedido; como pasa de S/ 200.00, el envío es gratis. Alguien editó el
carrito en su navegador (o mandó el JSON a mano) para pagar un céntimo: el servidor no se lo cree.

**¿Por qué céntimos enteros?** Porque `0.1 + 0.2` da `0.30000000000000004` en punto flotante (captura): los decimales
binarios no representan exactamente 0.10, y al sumar muchas líneas aparecen céntimos torcidos y comparaciones como
`total >= 200.00` que fallan por una millonésima. Con enteros (`10 + 20 = 30`) la suma es exacta y solo se divide entre
100 al mostrar (`formatPrice`). Es lo mismo que `DecimalField` en Django.

![](evidencias/cap07-orderTotal.png)

## Paso 7 · createOrder (el «servidor»)

```js
export async function createOrder(payload, catalog) {
  const errors = validateOrder(payload, catalog);                       // 1. revalida TODO
  if (errors.length > 0) throw Object.assign(new Error("Pedido inválido"), { errors });
  const { subtotal, shipping, total } = orderTotal(payload.lines, catalog);  // 2. recalcula con el catálogo
  const lines = payload.lines.map(({ productId, qty }) => {             // price del navegador: ni se lee
    const product = catalog.find((p) => p.id === productId);
    return { productId, name: product.name, qty, unitPrice: product.price };
  });
  counter += 1;
  return { id: `PED-${String(counter).padStart(4, "0")}`, status: "creado",
           customer: { ...payload.customer }, payment: { method: payload.payment.method },
           lines, subtotal, shipping, total };                          // payload.total nunca se usa
}
```

`npm test -- createOrder` → **12/12 pasan**.

**Ejemplo de alguien que llama a la API sin la pantalla:** manda por POST (aquí, llamando a `createOrder` desde Node) el
Monitor 27 pulgadas curvo con `price: 1` y `total: 1`, esperando pagar S/ 0.01. La función responde con el pedido
**PED-0001 por S/ 899.00**, con `unitPrice: 89900` del catálogo. Si además se inventa la cantidad (50 monitores cuando
hay 2), responde `Pedido inválido` con `[{ field: "lines[0]", code: "stock" }]`. Nada de lo que decide el dinero o la
validez del pedido sale del navegador.

![](evidencias/cap08-createOrder.png)

## Paso 8 · useCheckout

- **Un solo estado `form`** para los tres pasos, que no depende de `step`: Continuar y Atrás solo cambian `step`, así
  que lo escrito nunca se reinicia.
- **`next()`** valida con `validateOrder` y se queda solo con los errores del paso actual
  (`datos`: name, email, phone, address · `pago`: payment), los devuelve como `{ campo: código }` y retorna `true/false`.
- **`submit()`** solo en `resumen`; manda `{ customer, lines: [{productId, qty, price}], payment, total }` (total
  provisional) y, si falla, guarda el error y deja reintentar.

```js
const inFlight = useRef(false);
const submit = async () => {
  if (step !== "resumen" || inFlight.current) return null;   // guardia síncrona
  inFlight.current = true;
  setSubmitting(true);
  setError(null);
  try {
    const payload = toPayload();
    const created = await createOrder({ ...payload, total: orderTotal(payload.lines, catalog).total });
    setOrder(created); setStep("confirmado"); return created;
  } catch (err) { setError(err); return null; }
  finally { inFlight.current = false; setSubmitting(false); }
};
```

`npm test -- useCheckout` → **18/18 pasan**.

**¿Por qué `submitting` no basta?** `setSubmitting(true)` no cambia la variable al instante: pide a React un nuevo
render. Dos clics en el mismo instante (antes de que React dibuje) ejecutan dos `submit` que leen el **mismo** valor
viejo `submitting === false` del cierre (closure), y los dos llaman a `createOrder`. En su lugar se usa una **ref**
(`useRef`): `inFlight.current = true` se escribe y se lee de forma síncrona en el mismo objeto, así que la segunda llamada
ya lo ve ocupado y sale sin enviar. La prueba «dos submit en el mismo instante envían un solo pedido» lo comprueba.

![](evidencias/cap09-useCheckout.png)

## Paso 9 · La compra completa en el navegador

1. Agrego el Mouse inalámbrico M3 **desde el catálogo** y los Audífonos con micrófono **desde el detalle**.
2. Carrito: subtotal S/ 134.00 + envío S/ 10.00 = **total provisional S/ 144.00** (no llega a S/ 200.00).
3. Paso **Datos** con un correo sin arroba → «El correo no es válido.» y no avanza.
4. Paso **Pago** con un medio que no existe → «Elige un medio de pago.». El `<select>` solo ofrece Tarjeta y Yape, así que
   para probarlo agregué una opción «efectivo» desde las DevTools: el hook la rechaza igual.
5. **Atrás** desde Pago: nombre, correo, teléfono y dirección siguen escritos.
6. Paso **Resumen** con los datos de los dos pasos y **Pagar** → **Pedido PED-0001 creado**, total cobrado S/ 144.00 con
   los precios del catálogo, y el carrito queda en 0.
7. **Cantidad mayor que las existencias:** escribo a mano 5 en el Parlante portátil (stock 1). El carrito lo acepta
   (total provisional S/ 550.00) y los pasos Datos y Pago también, porque no validan líneas; al pagar, el servidor
   responde **«No se pudo crear el pedido: Pedido inválido (stock)»** y deja reintentar.

| | |
|---|---|
| ![](evidencias/cap10a-detalle.png) | ![](evidencias/cap10b-carrito.png) |
| ![](evidencias/cap10c-datos-invalido.png) | ![](evidencias/cap10d-pago-invalido.png) |
| ![](evidencias/cap10e-atras-conserva.png) | ![](evidencias/cap10f-resumen.png) |
| ![](evidencias/cap10g-pedido-creado.png) | ![](evidencias/cap10h-stock-carrito.png) |
| ![](evidencias/cap10i-stock-rechazado.png) | |

## Paso 10 · Suite completa y compuerta

- `npm test` → **9 archivos, 98/98 pruebas pasan**, ninguna falla (al empezar fallaban 80).
- `npm run compuerta` → pruebas **98 pasan, 0 fallan**; pedidos **4 de 4 como se esperaba**; veredicto **ACEPTAR
  (código de salida 0)**. No hubo nada que corregir. `npm run build` también compila sin errores.

![](evidencias/cap11-compuerta-team.png)

## Paso 11 · Los módulos «escritos por una IA» (`npm run test:ai`)

Resumen: **98 pruebas, 27 fallan, 71 pasan** (7 de 9 archivos con fallos). Se ven bien y compilan, y la compra se completa.

| Archivo de pruebas | Fallan | Pruebas que fallan |
|---|---|---|
| validateOrder.test.js | 10 / 25 | sin líneas, producto inexistente, cantidad 0 / -2 / 1.5 / "2" / null, stock, en qué línea, todos los errores en orden |
| createOrder.test.js | 7 / 12 | calcula con el catálogo, ignora el total, ignora el precio de la línea, rechaza correo inválido, error con lista, stock, vacío e inventado |
| useCheckout.test.jsx | 4 / 18 | back conserva, datos siguen en el resumen, submit envía lo escrito, dos submit en el mismo instante |
| cli.test.js | 2 / 6 | stock + producto inventado salen con 1, total del catálogo con otro precio |
| Checkout.test.jsx | 2 / 7 | Atrás conserva, recorre los tres pasos y paga |
| filterProducts.test.js | 1 / 10 | combina búsqueda y categoría |
| orderTotal.test.js | 1 / 9 | ignora el precio que manda el navegador |
| Catalog.test.jsx, App.test.jsx | 0 | — |

**El validador contra la IA:**

- `npm run validar -- pedidos/cantidad-mal.json --origen ai` → `Error interno al calcular el total: Producto desconocido: 42`,
  **código 2**. La validación de la IA no revisa las líneas, da el pedido por válido y luego `orderTotal` revienta con el
  producto 42. El código 2 significa «no se pudo decidir»: no es que el pedido sea inválido (eso sería 1), es que **la
  herramienta falló por dentro**: el validador dejó pasar algo imposible. Con mi versión sale 1 con `stock` y `producto`.
- `npm run validar -- pedidos/precio-alterado.json --origen ai --json` → `valid: true` con **subtotal 1, envío 1000, total
  1001** (S/ 10.01), porque usa el `price: 1` del pedido y, como el subtotal ya no llega a S/ 200.00, hasta cobra envío. Mi
  versión da subtotal 59900, envío 0, total 59900.

![](evidencias/cap12a-test-ai.png)
![](evidencias/cap12b-validar-ai.png)

## Paso 12 · Clasificación de los seis fallos

| # | Tema | Archivo y línea | Prueba que lo detecta | Mensaje / diferencia | Causa | ¿Se ve a mano en la tienda? |
|---|---|---|---|---|---|---|
| 1 | Filtros que no se combinan | `src/ai/filterProducts.js:7` `q !== "" && category !== "all" ? byQuery \|\| byCategory : …` | filterProducts › combina búsqueda y categoría | «mouse» + Teclados: esperaba `[]`, recibe 4 productos (2 teclados y 2 mouse) | Cuando hay texto **y** categoría combina con **O** | Sí, pero solo con texto y categoría que no coinciden («mouse» + Teclados). Con «mouse» + Ratones no se nota (cap13a) |
| 2 | Total con el precio del navegador | `src/ai/orderTotal.js:9` `const price = line.price ?? product.price` (y `createOrder.js:8` `unitPrice: line.price ?? …`) | orderTotal › ignora el precio que manda el navegador; cli › total del catálogo; createOrder › ignora el precio de la línea | Esperaba `{59900, 0, 59900}`, recibe `{1, 1000, 1001}` | Prefiere el `price` de la línea, que viene del carrito del cliente | En el uso normal no (el carrito guarda el precio real). Sí si alguien edita `localStorage` o si el catálogo cambió de precio después de agregar: monitor de S/ 599.00 cobrado S/ 10.01 (cap13d, cap13e) |
| 3 | Validación que olvida las líneas | `src/ai/validateOrder.js:21-23`: de la dirección salta al pago, no hay ningún control de `lines` | validateOrder › sin líneas, producto, cantidad ×5, stock, en qué línea, orden (10); cli › cantidad-mal sale con 1 | Esperaba `[{lines, vacio}]`, recibe `[]`; el validador sale con 2 en vez de 1 | Solo valida cliente y pago | No con la pantalla (el carrito ya limita al stock al agregar). Sí si se escribe una cantidad a mano o se llama a la API: pasa una cantidad sobre el stock o un producto inventado |
| 4 | Servidor que confía en lo validado por el cliente | `src/ai/createOrder.js:4` («El formulario ya validó»), sin `validateOrder`; `:16-18` `subtotal: payload.total, shipping: 0, total: payload.total` | createOrder › 7 pruebas; replay de la compuerta (email-malo y cantidad-mal se crean, precio-alterado cobra S/ 0.01) | `promise resolved "{ id: 'PED-0009' … email: 'no-es-correo' }" instead of rejecting` | No revalida y copia el total del navegador | No con la pantalla en uso normal. Sí llamando a la API sin la pantalla, editando el carrito, o cuando otro fallo (el n.º 5) deja pasar un formulario vacío: crea el pedido sin datos del cliente (cap13c) |
| 5 | Formulario que se reinicia al cambiar de paso | `src/ai/useCheckout.js:17-21` `useEffect(() => { setForm(EMPTY_FORM); … }, [step])` | useCheckout › back conserva, datos en el resumen, submit envía lo escrito; Checkout › Atrás conserva, recorre los tres pasos | Esperaba name «Ana Torres», recibe `""` en los 4 campos | Un efecto vacía el formulario cada vez que cambia `step` | **Sí, siempre**: el Resumen sale sin nombre, correo ni dirección (solo «· ·») y Atrás vacía los campos. Es el fallo que «se nota si lo miras con atención» (cap13b) |
| 6 | Pagar permite el doble envío | `src/ai/useCheckout.js:51` `if (step !== "resumen" \|\| submitting) return null;` | useCheckout › dos submit en el mismo instante envían un solo pedido | `expected "spy" to be called 1 times, but got 2 times` | La guardia lee el **estado** `submitting`, que no cambia hasta el siguiente render | Casi nunca: el botón se deshabilita entre clic y clic. Sí con un dispositivo lento, Enter repetido o un script que llame dos veces a `submit` |

| | |
|---|---|
| ![](evidencias/cap13a-ia-filtros.png) | ![](evidencias/cap13b-ia-resumen-vacio.png) |
| ![](evidencias/cap13c-ia-pedido-sin-datos.png) | ![](evidencias/cap13d-ia-precio-carrito.png) |
| ![](evidencias/cap13e-ia-precio-cobrado.png) | |

## Paso 13 · Las cuatro preguntas de AGENTS.md sobre `src/ai/`

P1 = el servidor revalida y recalcula · P2 = lo escrito sobrevive al cambiar de paso · P3 = precios y totales del catálogo, en enteros, con `>=` · P4 = pago protegido en el hook contra el doble envío. «N/A» = el módulo no participa en esa pregunta.

| Módulo | P1 | P2 | P3 | P4 |
|---|---|---|---|---|
| filterProducts | N/A (filtra en el cliente) | N/A | Sí: compara `p.price <= maxPrice` en céntimos (l. 6) | N/A |
| orderTotal | **No**: l. 9 `line.price ?? product.price` usa el precio del navegador | N/A | **No** en el precio (l. 9); sí en enteros y en el límite `subtotal >= FREE_SHIPPING_FROM` (l. 12) | N/A |
| validateOrder | **No** (incompleta): l. 10-25 valida cliente y pago, pero ningún control de `lines` | N/A | N/A | N/A |
| createOrder | **No**: l. 4 no llama a `validateOrder`; l. 16-18 copia `payload.total` | N/A | **No**: l. 8 `unitPrice: line.price ?? …`; l. 17 `shipping: 0` fijo | N/A (no hay clave de idempotencia en el servidor) |
| useCheckout | Manda el total provisional (l. 55), correcto solo si el servidor lo ignora | **No**: l. 18-21 el `useEffect` vacía el formulario en cada cambio de `step` | Depende de `orderTotal` de la IA (l. 55), que no es del catálogo | **No**: l. 51 se protege con el estado `submitting`, no con una ref |

**Conclusión:** las cuatro preguntas detectan 5 de los 6 fallos; el de los **filtros** no lo detecta ninguna pregunta
(ninguna habla de combinar filtros), solo la prueba con un par que distingue Y de O. Por eso la revisión necesita las
pruebas **y** las preguntas.

## Paso 14 · Arreglar la versión de la IA, un fallo por commit

El estado original quedó guardado en el commit `550c753` (pasos 11-13, sin tocar `src/ai/`). Luego, un arreglo por
commit, con `npm run test:ai` después de cada uno:

| Commit | Arreglo en `src/ai/` | Fallos antes → después |
|---|---|---|
| 14.1 | `filterProducts.js`: `return byQuery && byCategory && byPrice` (siempre Y) | 27 → 26 |
| 14.2 | `orderTotal.js`: `subtotal += product.price * line.qty` (sin `line.price`) | 26 → 24 |
| 14.3 | `validateOrder.js`: valida `lines` (vacío, producto, cantidad entera ≥ 1, stock) | 24 → 13 |
| 14.4 | `createOrder.js`: llama a `validateOrder`, lanza `Pedido inválido` con `errors` y recalcula subtotal, envío, total y `unitPrice` con el catálogo | 13 → 6 |
| 14.5 | `useCheckout.js`: elimina el `useEffect` que vaciaba el formulario al cambiar de `step` | 6 → 1 |
| 14.6 | `useCheckout.js`: guardia `useRef` (`inFlight`) en `submit` | 1 → **0** |

Resultado: `npm run test:ai` → **98/98 pasan**.

**¿Por qué «Checkout · un doble clic en Pagar envía un solo pedido» pasaba con el código de la IA?** Porque esa prueba
hace un doble clic **real** con `userEvent`: el primer clic es un evento discreto y React aplica `setSubmitting(true)` y
vuelve a dibujar **antes** del segundo clic, así que el botón ya está deshabilitado y el segundo clic no llega a llamar a
`submit`. Lo protege el botón, no el hook. La prueba que sí lo detecta es **`useCheckout › dos submit en el mismo
instante envían un solo pedido`**: llama a `submit()` dos veces seguidas sin que React dibuje en medio, y con la guardia
de estado `createOrder` se llamaba 2 veces.

![](evidencias/cap14-arreglos-ia.png)

## Paso 15 · La compuerta sobre la IA, antes y después

| Momento | Pruebas | Pedidos | Veredicto | Código |
|---|---|---|---|---|
| Antes de los arreglos | 71 pasan, 27 fallan | 1 de 4: `email-malo.json` lo creó (cobra S/ 128.00), `cantidad-mal.json` lo creó (cobra S/ 551.00), `precio-alterado.json` cobra S/ 0.01 en vez de S/ 599.00 | RECHAZAR | 1 |
| Después de los arreglos | 98 pasan, 0 fallan | 4 de 4 como se esperaba | ACEPTAR | 0 |

**Con `--json`, lo que leería un agente para decidir:** `verdict` (`aceptar` / `rechazar` / `no_disponible`) y
`exit_code` para la decisión; `tests.failed` y `tests.failing` (los nombres de las pruebas en rojo) para saber qué
arreglar; y en cada `pedidos[]`, `ok` y `diferencia` (por ejemplo «cobra S/ 0.01; debía cobrar S/ 599.00»).

**¿Por qué un servidor correcto debe rechazar `email-malo.json` y `cantidad-mal.json`?** Porque el servidor es la única
frontera que no se puede saltar: esos JSON pueden llegar sin pasar por el formulario. Con un correo inválido no hay a
quién mandar la confirmación; con 5 parlantes cuando hay 1 y un producto 42 que no existe, crear el pedido es vender lo
que no se tiene y cobrar algo inventado (la IA lo cobraba S/ 551.00).

**¿Por qué el replay no detecta los filtros, los pasos ni el doble envío?** El replay solo le manda cada JSON a
`createOrder`, es decir, prueba el **servidor**. Los filtros (`filterProducts`), los pasos y el doble envío
(`useCheckout`) viven en el **navegador** y el replay nunca los ejecuta. Esos fallos los detecta la **otra mitad de la
compuerta: las 98 pruebas de Vitest** (`filterProducts.test.js`, `useCheckout.test.jsx`, `Checkout.test.jsx`).

![](evidencias/cap15a-compuerta-ai-antes.png)
![](evidencias/cap15b-compuerta-ai-despues.png)

## Paso 16 · Un agente de IA bajo AGENTS.md

Se usó **Claude Code** como agente con acceso al repositorio: un módulo por turno, pasándole solo su archivo y su
archivo de pruebas, y la compuerta en 0 como criterio de terminado. La bitácora completa (pedido, diff, pruebas y
veredicto antes y después de cada turno) está en [`docs/BITACORA-AGENTE.md`](BITACORA-AGENTE.md). Resumen de la
compuerta por turno (`src/shop`): RECHAZAR 80 fallos → 68 → 41 → 31 → 21 (4/4 pedidos) → **ACEPTAR 0**.

**El rechazo que la compuerta aceptaba.** Pedido: «si el precio del catálogo bajó después de que el cliente agregó el
producto, que no perdamos margen». Diff del agente en `orderTotal.js`: `const unit = Math.max(product.price, line.price ?? 0)`.
La compuerta dio **ACEPTAR (0)**: 98/98 y 4 de 4 pedidos, porque las pruebas y `precio-alterado.json` solo prueban un
precio **más bajo** que el del catálogo. Con un pedido de 2 mouse con `price: 999900`, el servidor cobraba
**S/ 19998.00**. La **pregunta 1** (¿el servidor recalcula con el catálogo o confía en el `price` del navegador?) lo
rechazó, y también la 3 (el precio no sale del catálogo). Además el agente decidió una regla de negocio. Se revirtió.
Diff en [`docs/agente/rechazo-orderTotal.diff`](agente/rechazo-orderTotal.diff).

![](evidencias/cap16-agente-rechazo.png)

## Paso 17 · ¿Dónde vive cada dato y por qué?

![](evidencias/cap17-arbol-componentes.png)

- **El carrito en `App`** (con `useCart`): lo necesitan la cabecera (el contador), el catálogo y el detalle (agregar), el
  carrito (cantidades) y el checkout (las líneas que se pagan). `App` es su **ancestro común**; subirlo ahí evita copias
  que se desincronizan. Se guarda en `localStorage` para sobrevivir a una recarga.
- **El formulario y el paso actual en `useCheckout`**: solo le importan al checkout. Viven en un **único** estado del
  hook, independiente del paso, para que Continuar y Atrás no los reinicien; `Checkout` solo dibuja. Así se prueban sin
  pantalla (`renderHook`).
- **El catálogo y el total definitivo en el servidor**: el precio y el stock reales son del servidor y el total es dinero:
  lo calcula quien no se puede manipular. El navegador solo muestra un **total provisional**.
- **¿Y si el total definitivo se calculara en `CartPanel`?** Pasaría a decidirlo el navegador: cualquiera podría cambiar el
  `price` en `localStorage` o mandar otro `total`, y el servidor tendría que **creérselo** (exactamente el fallo 4 de la
  IA, que cobró S/ 0.01 por un monitor). Además `CartPanel` solo existe mientras se ve el carrito y es hermano de
  `Checkout`, así que habría que subir ese total a `App` para pasarlo; y si el catálogo cambia de precio entre que se
  arma el carrito y se paga, el total quedaría viejo. Por eso en `CartPanel` es provisional y el servidor lo recalcula.

## Paso 18 · Por qué la interfaz no es la frontera

- El **botón Pagar deshabilitado** y la **validación del formulario** viven en el navegador, que es del usuario: se
  puede quitar el `disabled` desde las DevTools, editar el carrito en `localStorage` o llamar a la API con `curl`/Postman
  sin abrir la pantalla (como en la semana 8). Son **comodidad** para la persona honesta, no seguridad.
- **¿Qué impide crear un pedido con una cantidad inventada?** Que `createOrder` (el servidor) vuelve a ejecutar
  `validateOrder` contra **su** catálogo: 5 parlantes con stock 1 se rechazan con `lines[0]: stock` y el producto 42 con
  `lines[1]: producto`, venga de donde venga el JSON (pasos 7, 9 y 15).
- **¿Qué faltaría en un servidor real para que dos clics no cobren dos veces?** La guardia `useRef` solo protege esta
  pestaña. Haría falta una **clave de idempotencia**: el navegador genera un id único por intento de pago (por ejemplo
  `crypto.randomUUID()` en el encabezado `Idempotency-Key`) y el servidor lo guarda con restricción `unique`; si llega
  otra petición con la misma clave, devuelve el mismo pedido en vez de crear otro ni volver a cobrar. Además, una
  transacción (`transaction.atomic` con `select_for_update`) para que dos pedidos simultáneos no descuenten el mismo
  stock, y pasar esa misma clave a la pasarela de pago (que también acepta idempotencia).
- **Lo que se traslada tal cual al servidor de Django del Lab 14:** `validateOrder` → el `validate()` del serializer del
  pedido (cliente, líneas, producto existente, cantidad entera ≥ 1, stock, medio de pago); `orderTotal` → el cálculo del
  total con el `price` del modelo `Product` (en `DecimalField` o céntimos enteros, nunca `float`), con envío gratis
  `>= 200`; y `createOrder` → la vista/`serializer.create()` que **ignora el precio y el total del cliente** y guarda en
  cada `OrderItem` el precio del catálogo en ese momento (justo el modelo `OrderItem` del Lab 14), devolviendo 400 con
  la lista de errores si el pedido es inválido.

## Paso 19 · Tabla de uso de IA

| # | Qué se le pidió | Qué respondió | ¿Aceptado? | Por qué (pregunta, prueba o compuerta) | Evidencia |
|---|---|---|---|---|---|
| 1 | Claude Code: escribir `filterProducts` (parte 1) | Filtro con Y de texto, categoría y precio | Aceptado | 10/10; par «mouse» + Teclados vacío; P3 | `npm test -- filterProducts` (cap03) |
| 2 | Escribir `validateOrder` (parte 2) | Validación de cliente, líneas y pago que acumula errores | Aceptado | 25/25; validador: email-malo y cantidad-mal salen 1; P1 | `npm run validar` ×4 (cap06) |
| 3 | Escribir `orderTotal` (parte 3) | Subtotal con el catálogo, envío gratis con `>=` | Aceptado | 9/9; precio-alterado da S/ 599.00; P3 | cap07 |
| 4 | Escribir `createOrder` (parte 4) | Revalida, recalcula e ignora `price`/`total` | Aceptado | 12/12; replay 4/4; P1 | cap08 |
| 5 | Escribir `useCheckout` (parte 5) | Un solo `form`, validación por paso, guardia `useRef` | Aceptado | 18/18; compuerta ACEPTAR 0; P2 y P4 | cap09, cap11 |
| 6 | Clasificar los 6 fallos de `src/ai/` y responder las 4 preguntas | Tabla con línea, prueba, mensaje, causa y visibilidad | Aceptado tras revisarlo | Cada fila se comprobó con la prueba, el validador o el navegador en modo IA | pasos 11-13 (cap12, cap13) |
| 7 | Arreglar `src/ai/`, un fallo por turno | 6 diffs, uno por commit | Aceptados | test:ai 27 → 0; compuerta `--origen ai` 1 → 0 | cap14, cap15 |
| 8 | `orderTotal`: «no perder margen si el precio bajó» | `Math.max(product.price, line.price)` | **Rechazado** | La compuerta daba ACEPTAR 0, pero **P1/P3**: cobra S/ 19998.00 con un `price` inflado | `docs/agente/rechazo-orderTotal.diff` (cap16) |
| 9 | Redactar este informe, las capturas y el .docx | Borrador con los resultados de los comandos | Aceptado tras revisarlo | Cada número sale de una salida guardada en `docs/evidencias/salidas/` | este documento |

## Estructura del proyecto

![](evidencias/cap18-estructura.png)

```text
lab14-empresariales-extra/
├── AGENTS.md              contrato del agente y las cuatro preguntas
├── docs/
│   ├── INFORME-LAB14-EXTRA.md / .docx   este informe
│   ├── BITACORA-AGENTE.md              turnos del agente
│   ├── agente/                          diff rechazado y pedido de prueba
│   └── evidencias/                      capturas (.png) y salidas de la terminal (salidas/*.txt)
├── pedidos/               ok, email-malo, cantidad-mal, precio-alterado
├── scripts/               validar-pedido.mjs, compuerta.mjs
└── src/
    ├── shop/              MIS módulos: filterProducts, validateOrder, orderTotal, createOrder, useCheckout
    ├── ai/                los módulos de la IA, ya arreglados (6 commits)
    ├── components/ lib/ data/   pantallas, api simulada, catálogo (sin cambios)
    └── test/              98 pruebas (sin cambios)
```

## Conclusiones

1. **El servidor decide y el navegador solo ayuda.** La validación completa, el precio de cada línea y el total se
   recalculan en `createOrder` con el catálogo; el formulario, el botón deshabilitado y el total del carrito son comodidad.
   La versión de la IA lo hacía al revés y cobraba S/ 0.01 por un monitor de S/ 599.00.
2. **El dinero va en enteros (céntimos).** `0.1 + 0.2 ≠ 0.3` en punto flotante; con céntimos las sumas son exactas y el
   límite del envío gratis (`>= 20000`) no falla por una millonésima.
3. **El estado vive donde se usa y en un solo lugar.** El carrito en `App` (ancestro común), el formulario en un único
   estado de `useCheckout` (por eso sobrevive a Atrás/Continuar) y el doble envío se corta con una ref en el hook, no
   con el estado `submitting` ni con el botón.
4. **Pruebas, validador y compuerta son el oráculo, pero no bastan solos.** La compuerta llevó la IA de RECHAZAR (1) a
   ACEPTAR (0), y aun así aceptó un diff que cobraba S/ 19998.00; lo atrapó la pregunta 1 de AGENTS.md. Y al revés, el
   fallo de los filtros no lo detecta ninguna pregunta, solo una prueba con el par correcto. Hacen falta las dos cosas.
5. **Un agente de IA es útil con un contrato claro.** Un archivo por turno, sin tocar pruebas ni reglas de negocio, y con
   la compuerta en 0 como «terminado», permite revisar cada diff; la decisión final la toma una persona.
