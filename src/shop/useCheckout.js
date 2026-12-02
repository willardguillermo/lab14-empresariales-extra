import { useRef, useState } from "react";
import { orderTotal } from "./orderTotal.js";
import { validateOrder } from "./validateOrder.js";

export const STEPS = ["datos", "pago", "resumen"];
export const EMPTY_FORM = { name: "", email: "", phone: "", address: "", method: "card" };

// Fields that each step is responsible for (as named by validateOrder).
const FIELDS_BY_STEP = { datos: ["name", "email", "phone", "address"], pago: ["payment"] };

// Parte 5: el hook del checkout por pasos. "datos" -> "pago" -> "resumen" y, al crearse el pedido, "confirmado".
// Recibe { lines, catalog, createOrder }: createOrder se inyecta para que la prueba controle cuándo y cómo responde.
//
// Todo lo escrito vive en UN solo estado (`form`) que no depende del paso: ir y venir no lo reinicia.
// El doble envío se corta con una ref (inFlight), que cambia al instante; `submitting` es solo para dibujar.
export function useCheckout({ lines, catalog, createOrder }) {
  const [step, setStep] = useState("datos");
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const inFlight = useRef(false);

  const toPayload = () => ({
    customer: { name: form.name, email: form.email, phone: form.phone, address: form.address },
    lines: lines.map(({ productId, qty, price }) => ({ productId, qty, price })),
    payment: { method: form.method },
  });

  const setField = (name, value) => setForm((current) => ({ ...current, [name]: value }));

  const next = () => {
    const fields = FIELDS_BY_STEP[step];
    if (!fields) return false; // "resumen" and "confirmado" have no next step
    const found = validateOrder(toPayload(), catalog).filter((e) => fields.includes(e.field));
    if (found.length > 0) {
      setErrors(Object.fromEntries(found.map((e) => [e.field, e.code])));
      return false;
    }
    setErrors({});
    setStep(STEPS[STEPS.indexOf(step) + 1]);
    return true;
  };

  const back = () => {
    const i = STEPS.indexOf(step);
    setErrors({});
    setError(null);
    if (i > 0) setStep(STEPS[i - 1]); // the form is untouched: what was typed survives
  };

  const submit = async () => {
    // The ref is read and written synchronously, so a second call in the same tick sees it already taken,
    // even before React re-renders with submitting = true.
    if (step !== "resumen" || inFlight.current) return null;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const payload = toPayload();
      const created = await createOrder({ ...payload, total: orderTotal(payload.lines, catalog).total });
      setOrder(created);
      setStep("confirmado");
      return created;
    } catch (err) {
      setError(err);
      return null;
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const reset = () => {
    inFlight.current = false;
    setStep("datos");
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitting(false);
    setOrder(null);
    setError(null);
  };

  return { step, form, errors, submitting, order, error, setField, next, back, submit, reset };
}
