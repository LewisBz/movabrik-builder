import { defineCopy } from "@/i18n/copy";

// The card of the last change, the notice for featured products and the margin table.
export const RESULT_COPY = defineCopy({
  en: {
    lastChange: "Last change",
    fallbackTitle: "The request could not be turned into a store",
    fallbackText: "A safe template was used instead. Your request is still in the box.",
    tryAgain: "Try again",
    featuredTitle: "Some featured products are not for sale",
    notInCatalogue: (count: number) => `${count} ${count === 1 ? "is" : "are"} no longer in your catalogue.`,
    noPriceYet: (count: number) => `${count} ${count === 1 ? "has" : "have"} no price yet.`,
    featuredSuffix: "Visitors do not see them, and the rest of your store still shows. Describe a change to build it again with the products you can sell now.",
    profitInView: "Profit in view",
    noProfit: "No priced products are shown in this store yet, so there is no profit to show.",
    product: "Product",
    cost: "Cost",
    price: "Price",
    profit: "Profit",
    margin: "Margin",
    averageMargin: "Average margin",
    marginHint: "Average margin is total profit divided by total price.",
  },
  es: {
    lastChange: "Último cambio",
    fallbackTitle: "No se pudo convertir la solicitud en una tienda",
    fallbackText: "Se usó una plantilla segura en su lugar. Tu solicitud sigue en el cuadro.",
    tryAgain: "Intentar de nuevo",
    featuredTitle: "Algunos productos destacados no están a la venta",
    notInCatalogue: (count) => `${count} ${count === 1 ? "ya no está" : "ya no están"} en tu catálogo.`,
    noPriceYet: (count) => `${count} ${count === 1 ? "no tiene" : "no tienen"} precio todavía.`,
    featuredSuffix:
      "Los visitantes no los ven, y el resto de tu tienda sigue visible. Describe un cambio para crearla de nuevo con los productos que puedes vender ahora.",
    profitInView: "Ganancia a la vista",
    noProfit: "Todavía no hay productos con precio en esta tienda, así que no hay ganancia que mostrar.",
    product: "Producto",
    cost: "Costo",
    price: "Precio",
    profit: "Ganancia",
    margin: "Margen",
    averageMargin: "Margen promedio",
    marginHint: "El margen promedio es la ganancia total dividida entre el precio total.",
  },
});
