export const SHIPPING_COST = 1000; // S/ 10.00
export const FREE_SHIPPING_FROM = 20000; // envío gratis desde S/ 200.00, inclusive

export function orderTotal(lines, catalog) {
  let subtotal = 0;
  for (const line of lines) {
    const product = catalog.find((p) => p.id === line.productId);
    if (!product) throw new Error(`Producto desconocido: ${line.productId}`);
    // Fix 2: only the catalog price counts; line.price comes from the browser and is ignored.
    subtotal += product.price * line.qty;
  }
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_COST;
  return { subtotal, shipping, total: subtotal + shipping };
}
