# Laboratorio extra S14 · El checkout de la tienda revisado por pruebas

**Alumno:** Guillermo Willard · **Sección:** A · **Curso:** Desarrollo de Aplicaciones Empresariales · **Docente:** Michael Montgomery Rosell · **Semana:** 14

**Repositorio:** https://github.com/willardguillermo/lab14-empresariales-extra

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
