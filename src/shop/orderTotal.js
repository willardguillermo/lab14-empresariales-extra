export const SHIPPING_COST = 1000; // S/ 10.00
export const FREE_SHIPPING_FROM = 20000; // envío gratis desde S/ 200.00, inclusive

// Parte 3: calcular el total de un pedido. Todo en ENTEROS (céntimos).
//
//   lines    [{ productId, qty, price? }]   `price` es lo que vio el navegador: NO se usa
//   catalog  [{ id, price, ... }]           el precio que vale es el del catálogo
//
//   subtotal = suma de (precio del catálogo x qty)
//   shipping = SHIPPING_COST, salvo que el subtotal sea 0 (nada que enviar) o llegue a FREE_SHIPPING_FROM (inclusive)
//   total    = subtotal + shipping
//
// Un productId que no está en el catálogo lanza un Error ("Producto desconocido: 42").
export function orderTotal(lines, catalog) {
  const subtotal = lines.reduce((sum, line) => {
    const product = catalog.find((p) => p.id === line.productId);
    if (!product) throw new Error(`Producto desconocido: ${line.productId}`);
    // Only the catalog price counts; line.price is what the browser saw and is ignored on purpose.
    return sum + product.price * line.qty;
  }, 0);

  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_COST;
  return { subtotal, shipping, total: subtotal + shipping };
}
