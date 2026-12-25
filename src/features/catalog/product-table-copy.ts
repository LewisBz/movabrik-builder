import { defineCopy } from "@/i18n/copy";

export const PRODUCT_TABLE_COPY = defineCopy({
  en: {
    table: "Products",
    columns: { product: "Product", cost: "Cost", price: "Price", profit: "Profit", margin: "Margin" },
    states: { loss: "Sold at a loss", "at-cost": "Sold at cost", unpriced: "No price" },
    notSavedYet: "Not saved yet",
    saving: "Saving",
    costPrefix: "Cost ",
    setPrice: "Set price",
    notPriced: "Not priced",
    changePhoto: (title: string) => `Change photo of ${title}`,
    priceButton: (price: string | null, title: string) =>
      price === null ? `No price. Edit price of ${title}` : `Price ${price}. Edit price of ${title}`,
  },
  es: {
    table: "Productos",
    columns: { product: "Producto", cost: "Costo", price: "Precio", profit: "Ganancia", margin: "Margen" },
    states: { loss: "Vendido con pérdida", "at-cost": "Vendido a costo", unpriced: "Sin precio" },
    notSavedYet: "Aún sin guardar",
    saving: "Guardando",
    costPrefix: "Costo ",
    setPrice: "Definir precio",
    notPriced: "Sin precio",
    changePhoto: (title) => `Cambiar foto de ${title}`,
    priceButton: (price, title) =>
      price === null ? `Sin precio. Editar precio de ${title}` : `Precio ${price}. Editar precio de ${title}`,
  },
});
