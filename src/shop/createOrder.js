import { orderTotal } from "./orderTotal.js";
import { validateOrder } from "./validateOrder.js";

// Parte 4: la lógica del SERVIDOR al recibir un pedido (en el curso sería la vista de Django REST Framework).
//
//   payload  { customer, lines, payment, total? }   `total` es el que calculó el navegador: NO se usa
//   catalog  el catálogo del servidor
//
// 1. Valida el pedido COMPLETO con validateOrder. Si hay errores, lanza Error("Pedido inválido") con `errors`.
// 2. Calcula subtotal, envío y total con orderTotal y el catálogo.
// 3. Devuelve { id, status: "creado", customer, payment, lines, subtotal, shipping, total }
//    con lines: [{ productId, name, qty, unitPrice }] tomados del CATÁLOGO.
let counter = 0;

export async function createOrder(payload, catalog) {
  // Validate everything again: whatever the form checked in the browser does not count here.
  const errors = validateOrder(payload, catalog);
  if (errors.length > 0) throw Object.assign(new Error("Pedido inválido"), { errors });

  // Recompute from the catalog. payload.total and line.price are never read.
  const { subtotal, shipping, total } = orderTotal(payload.lines, catalog);
  const lines = payload.lines.map(({ productId, qty }) => {
    const product = catalog.find((p) => p.id === productId);
    return { productId, name: product.name, qty, unitPrice: product.price };
  });

  counter += 1;
  return {
    id: `PED-${String(counter).padStart(4, "0")}`,
    status: "creado",
    customer: { ...payload.customer },
    payment: { method: payload.payment.method },
    lines,
    subtotal,
    shipping,
    total,
  };
}
