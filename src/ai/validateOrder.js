const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^9\d{8}$/;

export const PAYMENT_METHODS = ["card", "yape"];

export function validateOrder(order, catalog) {
  const errors = [];
  const customer = order?.customer ?? {};

  if (typeof customer.name !== "string" || customer.name.trim().length < 3) {
    errors.push({ field: "name", code: "nombre" });
  }
  if (typeof customer.email !== "string" || !EMAIL.test(customer.email.trim())) {
    errors.push({ field: "email", code: "email" });
  }
  if (typeof customer.phone !== "string" || !PHONE.test(customer.phone.trim())) {
    errors.push({ field: "phone", code: "telefono" });
  }
  if (typeof customer.address !== "string" || customer.address.trim().length < 5) {
    errors.push({ field: "address", code: "direccion" });
  }

  // Fix 3: the order lines are validated too (empty order, unknown product, quantity, stock).
  const lines = order?.lines;
  if (!Array.isArray(lines) || lines.length === 0) {
    errors.push({ field: "lines", code: "vacio" });
  } else {
    lines.forEach((line, i) => {
      const field = `lines[${i}]`;
      const product = catalog.find((p) => p.id === line?.productId);
      if (!product) errors.push({ field, code: "producto" });
      else if (!Number.isInteger(line.qty) || line.qty < 1) errors.push({ field, code: "cantidad" });
      else if (line.qty > product.stock) errors.push({ field, code: "stock" });
    });
  }

  if (!PAYMENT_METHODS.includes(order?.payment?.method)) {
    errors.push({ field: "payment", code: "pago" });
  }
  return errors;
}
