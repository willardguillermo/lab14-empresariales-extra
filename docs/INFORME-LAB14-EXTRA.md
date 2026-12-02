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
