import { orderTotal } from "./orderTotal.js";
import { validateOrder } from "./validateOrder.js";

let counter = 0;

export async function createOrder(payload, catalog) {
  // Fix 4: the server validates the WHOLE order again; what the form checked in the browser does not count.
  const errors = validateOrder(payload, catalog);
  if (errors.length > 0) throw Object.assign(new Error("Pedido inválido"), { errors });

  // Totals and line prices come from the catalog; payload.total and line.price are never read.
  const { subtotal, shipping, total } = orderTotal(payload.lines, catalog);
  counter += 1;
  const lines = payload.lines.map((line) => {
    const product = catalog.find((p) => p.id === line.productId);
    return { productId: line.productId, name: product.name, qty: line.qty, unitPrice: product.price };
  });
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
