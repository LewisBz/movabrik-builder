import type { Language } from "@/contract";
import type { FieldError } from "./customer-form";

// Every fixed text of the cart and the order, one dictionary per language. Merchant and product text is never here.
export interface CheckoutCopy {
  readonly locale: "es-CO" | "en-US";
  readonly cart: string;
  readonly cartWithCount: (count: number) => string;
  readonly itemCount: (count: number) => string;
  readonly addToCart: string;
  readonly addedToCart: (title: string) => string;
  readonly decrease: (title: string) => string;
  readonly increase: (title: string) => string;
  readonly remove: (title: string) => string;
  readonly removeShort: string;
  readonly quantityNow: (title: string, quantity: number) => string;
  readonly limitReached: string;
  readonly cartFull: string;
  readonly cartPanel: string;
  readonly close: string;
  readonly emptyCart: string;
  readonly subtotal: string;
  readonly payWhenReceived: string;
  readonly details: string;
  readonly dataUse: (store: string) => string;
  readonly fields: { readonly name: string; readonly phone: string; readonly address: string; readonly city: string; readonly notes: string };
  readonly optional: string;
  readonly fieldError: (error: FieldError, max: number, min: number) => string;
  readonly checkFields: string;
  readonly placeOrder: string;
  readonly sending: string;
  readonly networkError: string;
  readonly validationError: string;
  readonly notFoundError: string;
  readonly opening: string;
  readonly notOpened: string;
  readonly tryAgain: string;
  readonly refusedError: string;
  readonly unknownError: string;
  readonly removedNotice: (count: number) => string;
  readonly pricesNotice: string;
  readonly dismiss: string;
  readonly orderReceived: string;
  readonly orderNumber: (number: string) => string;
  readonly totalRecorded: string;
  readonly totalDiffers: (shown: string) => string;
  readonly nextSteps: string;
  readonly confirmOnWhatsapp: string;
  readonly noWhatsapp: string;
  readonly done: string;
  readonly floatingCart: string;
}

export const CHECKOUT_COPY = {
  en: {
    locale: "en-US",
    cart: "Cart",
    cartWithCount: (count) => `Cart, ${count} ${count === 1 ? "item" : "items"}`,
    itemCount: (count) => `${count} ${count === 1 ? "item" : "items"}`,
    addToCart: "Add to cart",
    addedToCart: (title) => `${title} added to your cart.`,
    decrease: (title) => `Decrease quantity of ${title}`,
    increase: (title) => `Increase quantity of ${title}`,
    remove: (title) => `Remove ${title}`,
    removeShort: "Remove",
    quantityNow: (title, quantity) => `${title}: ${quantity} in your cart.`,
    limitReached: "You can order up to 99 of each product.",
    cartFull: "Your cart is full. It can hold 50 different products.",
    cartPanel: "Your cart",
    close: "Close",
    emptyCart: "Your cart is empty.",
    subtotal: "Subtotal",
    payWhenReceived: "Pay in cash when you receive your order.",
    details: "Your details",
    dataUse: (store) => `${store} receives these details to deliver your order.`,
    fields: { name: "Full name", phone: "Phone number", address: "Address", city: "City", notes: "Notes" },
    optional: "optional",
    fieldError: (error, max, min) => {
      if (error === "required") return "This field is required.";
      if (error === "tooShort") return `Use at least ${min} characters.`;
      if (error === "tooLong") return `Use at most ${max} characters.`;
      return "Use digits only, for example 300 123 4567.";
    },
    checkFields: "Check the highlighted fields.",
    placeOrder: "Place order",
    sending: "Sending your order...",
    networkError:
      "The connection failed. Send the order again without changing it: if the store already has it, it will not be repeated.",
    validationError: "A product in your cart is no longer available. We refreshed your cart, so check it before you order.",
    notFoundError: "This store is no longer taking orders.",
    opening: "Opening your cart...",
    notOpened: "Your cart did not open. Check your connection.",
    tryAgain: "Try again",
    refusedError: "The security filter blocked your details. Remove symbols such as < and >, or web addresses, then try again.",
    unknownError: "Something went wrong. Your details are still here. Try again.",
    removedNotice: (count) =>
      count === 1
        ? "One product was removed from your cart because it is no longer available."
        : `${count} products were removed from your cart because they are no longer available.`,
    pricesNotice: "The store changed prices. Totals show the current prices.",
    dismiss: "Dismiss",
    orderReceived: "Order received",
    orderNumber: (number) => `Order number: ${number}`,
    totalRecorded: "Total recorded by the store",
    totalDiffers: (shown) => `This total differs from the ${shown} you saw. The store's total is the one that counts.`,
    nextSteps: "The store will contact you to confirm delivery. Pay in cash when your order arrives.",
    confirmOnWhatsapp: "Confirm on WhatsApp",
    noWhatsapp: "Your order is saved with the store.",
    done: "Done",
    floatingCart: "Open cart",
  },
  es: {
    locale: "es-CO",
    cart: "Carrito",
    cartWithCount: (count) => `Carrito, ${count} ${count === 1 ? "producto" : "productos"}`,
    itemCount: (count) => `${count} ${count === 1 ? "producto" : "productos"}`,
    addToCart: "Agregar al carrito",
    addedToCart: (title) => `${title} agregado al carrito.`,
    decrease: (title) => `Disminuir la cantidad de ${title}`,
    increase: (title) => `Aumentar la cantidad de ${title}`,
    remove: (title) => `Quitar ${title}`,
    removeShort: "Quitar",
    quantityNow: (title, quantity) => `${title}: ${quantity} en tu carrito.`,
    limitReached: "Puedes pedir hasta 99 unidades de cada producto.",
    cartFull: "Tu carrito está lleno. Admite hasta 50 productos distintos.",
    cartPanel: "Tu carrito",
    close: "Cerrar",
    emptyCart: "Tu carrito está vacío.",
    subtotal: "Subtotal",
    payWhenReceived: "Paga en efectivo cuando recibas tu pedido.",
    details: "Tus datos",
    dataUse: (store) => `${store} recibe estos datos para entregar tu pedido.`,
    fields: { name: "Nombre completo", phone: "Número de teléfono", address: "Dirección", city: "Ciudad", notes: "Notas" },
    optional: "opcional",
    fieldError: (error, max, min) => {
      if (error === "required") return "Este campo es obligatorio.";
      if (error === "tooShort") return `Usa al menos ${min} caracteres.`;
      if (error === "tooLong") return `Usa como máximo ${max} caracteres.`;
      return "Usa solo números, por ejemplo 300 123 4567.";
    },
    checkFields: "Revisa los campos marcados.",
    placeOrder: "Hacer pedido",
    sending: "Enviando tu pedido...",
    networkError:
      "Falló la conexión. Envía el pedido otra vez sin cambiarlo: si la tienda ya lo tiene, no se repetirá.",
    validationError: "Un producto de tu carrito ya no está disponible. Actualizamos tu carrito; revísalo antes de pedir.",
    notFoundError: "Esta tienda ya no recibe pedidos.",
    opening: "Abriendo tu carrito...",
    notOpened: "Tu carrito no se abrió. Revisa tu conexión.",
    tryAgain: "Intentar de nuevo",
    refusedError: "El filtro de seguridad bloqueó tus datos. Quita símbolos como < y >, o direcciones web, e inténtalo de nuevo.",
    unknownError: "Algo salió mal. Tus datos siguen aquí. Inténtalo de nuevo.",
    removedNotice: (count) =>
      count === 1
        ? "Quitamos un producto de tu carrito porque ya no está disponible."
        : `Quitamos ${count} productos de tu carrito porque ya no están disponibles.`,
    pricesNotice: "La tienda cambió algunos precios. Los totales muestran los precios actuales.",
    dismiss: "Cerrar aviso",
    orderReceived: "Pedido recibido",
    orderNumber: (number) => `Número de pedido: ${number}`,
    totalRecorded: "Total registrado por la tienda",
    totalDiffers: (shown) => `Este total es distinto al de ${shown} que viste. El que vale es el total de la tienda.`,
    nextSteps: "La tienda te escribirá para confirmar la entrega. Paga en efectivo cuando llegue tu pedido.",
    confirmOnWhatsapp: "Confirmar por WhatsApp",
    noWhatsapp: "Tu pedido quedó guardado en la tienda.",
    done: "Listo",
    floatingCart: "Abrir carrito",
  },
} as const satisfies Record<Language, CheckoutCopy>;
