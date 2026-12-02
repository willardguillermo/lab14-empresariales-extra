# Tienda revisada por pruebas — catálogo, filtros, checkout por pasos y validación

> **Entrega de Guillermo Willard (Sección A):** informe en [`docs/INFORME-LAB14-EXTRA.md`](docs/INFORME-LAB14-EXTRA.md)
> (también en [.docx](docs/INFORME-LAB14-EXTRA.docx)), bitácora del agente en [`docs/BITACORA-AGENTE.md`](docs/BITACORA-AGENTE.md)
> y capturas en [`docs/evidencias/`](docs/evidencias/). Resultado: `npm test` 98/98, `npm run test:ai` 98/98 y
> compuerta ACEPTAR (0) en los dos orígenes. Con Node 25 o superior, ejecutar las pruebas con
> `NODE_OPTIONS=--no-experimental-webstorage`.

Repositorio del laboratorio **extra de la semana 14** de Desarrollo de Aplicaciones Empresariales (DAE).
Es una tienda pequeña (React 19 + Vite 7 + Vitest) con catálogo, filtros, detalle de producto, carrito y un **checkout por
pasos** (datos, pago, resumen, confirmación). La pantalla ya está escrita. Faltan **cinco módulos de lógica** que escribes
tú contra pruebas. Después revisas los mismos cinco módulos «escritos por una IA»: se ven bien, compilan, la compra se
completa y el pedido se crea, y tienen **seis fallos** típicos de una tienda (uno de ellos se nota en el resumen del
checkout si lo miras con atención; los demás, solo con pruebas o hablando con el servidor sin la pantalla).

Todo es **local**: el «servidor» es una simulación (`src/lib/api.js` llama a tu `createOrder` tras 400 ms) que hace de la vista
de Django REST Framework del curso. No hay pasarela de pago ni base de datos.

La guía del laboratorio (con su rúbrica) está en el campus virtual; aquí está el código.

## Puesta en marcha

Necesitas **Node 20.19 o superior** (o Node 22.12 o superior): `node -v`. En PowerShell:

```powershell
npm install
npm run dev        # abre la dirección que imprime (http://localhost:5173); déjalo corriendo
```

En **otra terminal** corres las pruebas. Al empezar, la tienda se dibuja pero no filtra, el total sale en cero y el checkout no
avanza: las pruebas fallan a propósito y tu trabajo es ponerlas en verde.

```powershell
npm test           # tu código (src/shop): 98 pruebas, 80 fallan al empezar
```

## Las partes del laboratorio

Cada módulo tiene un comentario `TODO` con lo que debes hacer. Después de cada uno:

| Parte | Archivo | Qué escribes | Comando |
|---|---|---|---|
| 1 | `src/shop/filterProducts.js` | Filtra el catálogo por texto, categoría y precio máximo, **combinando** los filtros | `npm test -- filterProducts` |
| 2 | `src/shop/validateOrder.js` | Valida el pedido completo (cliente, líneas, stock, pago) y devuelve todos los errores | `npm test -- validateOrder` |
| 3 | `src/shop/orderTotal.js` | Subtotal, envío y total con precios del **catálogo**, en céntimos | `npm test -- orderTotal` |
| 4 | `src/shop/createOrder.js` | El servidor: valida, recalcula el total y crea el pedido; no se fía del navegador | `npm test -- createOrder` |
| 5 | `src/shop/useCheckout.js` | El hook de los pasos: conserva lo escrito, valida cada paso y evita el doble envío | `npm test -- useCheckout` |
| 6 | `src/ai/` | Revisar los cinco módulos «de la IA»: clasificar sus **6 fallos** con evidencia y arreglarlos | `npm run test:ai` y `npm run compuerta -- --origen ai` |
| 7 | tu entregable | Dónde vive cada dato, por qué la interfaz no es la frontera y la tabla de uso de IA | — |

`App`, `Catalog`, `ProductDetail`, `CartPanel`, `Checkout`, el carrito (`useCart`), el catálogo de datos y las pruebas
ya están escritos: **no los cambies**. Ya usan tus módulos: el catálogo llama a `filterProducts`, el carrito a `orderTotal`,
el checkout a `useCheckout` y el «servidor» a `createOrder`.

## El validador de pedidos sin pantalla

`scripts/validar-pedido.mjs` aplica `validateOrder` y `orderTotal` a un pedido en JSON, sin abrir el navegador:

```powershell
npm run validar -- pedidos/ok.json
npm run validar -- pedidos/email-malo.json --json
npm run validar -- pedidos/cantidad-mal.json --origen ai     # contra la versión de la IA (team, ai o solutions)
```

Sale con código 0 si el pedido es válido, 1 si no lo es y 2 si no pudo decidir (uso incorrecto, archivo ilegible o un error
interno al calcular el total). Lo puede usar una persona, un script de CI o un agente. En `pedidos/` hay cuatro ejemplos,
armados como los mandaría el navegador (con el `price` de cada línea y el `total` provisional): uno correcto, uno con el
correo mal, uno con una cantidad sobre el stock y un producto inventado, y uno con el precio y el total alterados (el
servidor debe cobrar el del catálogo).

## La compuerta: el agente propone, la compuerta decide

`scripts/compuerta.mjs` junta los dos oráculos sin pantalla y da un veredicto con código de salida, para que una persona, un
script o un agente sepa si un cambio se acepta:

1. las 98 pruebas contra el origen elegido (`team`, `ai` o `solutions`);
2. el **replay de los pedidos** de `pedidos/`: cada uno se le manda a `createOrder` (el «servidor») como lo mandaría
   alguien sin la pantalla, y se compara la respuesta con lo esperado.

```powershell
npm run compuerta                          # juzga tus módulos (src/shop)
npm run compuerta -- --origen ai           # juzga los de la IA (src/ai)
npm run compuerta -- --json                # el mismo veredicto en JSON: verdict, tests.failing, pedidos[].diferencia
```

| Código | Veredicto | Cuándo |
|---|---|---|
| 0 | `aceptar` | Todas las pruebas pasan y cada pedido de `pedidos/` da lo esperado |
| 1 | `rechazar` | Alguna prueba falla o algún pedido no da lo esperado |
| 2 | `no_disponible` | El origen no existe en esta copia o falta `npm install` |

«Lo esperado» es la regla del servidor: `ok.json` y `precio-alterado.json` se crean y cobran el precio del **catálogo**
(S/ 128.00 y S/ 599.00, diga lo que diga el pedido); `email-malo.json` y `cantidad-mal.json` se **rechazan** con sus errores.
La tabla está al principio del script, en diez líneas que se pueden leer. **Terminado = compuerta en 0.** Pero la
compuerta solo sabe lo que las pruebas y los pedidos preguntan: las cuatro preguntas de `AGENTS.md` las responde una persona.

## AGENTS.md: si usas un agente

Este repositorio trae un [`AGENTS.md`](AGENTS.md) en la raíz: el **contrato del agente**. Solo puede editar los cinco
módulos de `src/shop/` (y, en la parte 6, los de `src/ai/`); no toca las pruebas ni las pantallas, no instala paquetes, no
cobra, trabaja un archivo por turno, no decide reglas de negocio y da el trabajo por terminado solo con la compuerta en 0.
Trae las **cuatro preguntas** para revisar el diff.

## Estructura

```text
src/shop/        TUS módulos (con TODO): filterProducts, validateOrder, orderTotal, createOrder, useCheckout
src/ai/          los mismos cinco módulos «escritos por una IA», con fallos sembrados (solo para revisar)
src/components/  pantallas ya escritas
src/lib/         api.js (el servidor simulado), useCart.js, money.js
src/data/        el catálogo
src/test/        98 pruebas (no las cambies)
scripts/         validar-pedido.mjs (el validador sin pantalla) y compuerta.mjs (pruebas + replay de pedidos)
pedidos/         pedidos de ejemplo en JSON, como los mandaría el navegador
AGENTS.md        el contrato del agente y las cuatro preguntas de revisión del diff
```

## Modos de prueba

| Comando | Qué prueba |
|---|---|
| `npm test` | tu código (`src/shop/`) |
| `npm run test:ai` | la versión de la IA (`src/ai/`) |
| `npm run test:solutions` | las soluciones (`teacher/solutions/`; solo en la copia del docente) |
| `npm run compuerta` | pruebas + replay de `pedidos/` y veredicto (`-- --origen ai` para la IA) |
