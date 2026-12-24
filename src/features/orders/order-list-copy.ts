import { defineCopy } from "@/i18n/copy";

export const ORDER_LIST_COPY = defineCopy({
  en: {
    table: "Orders",
    columns: { order: "Order", date: "Date", customer: "Customer", items: "Items", total: "Total", profit: "Profit", margin: "Margin" },
    new: "New",
    more: (count: number) => `+ ${count} more`,
  },
  es: {
    table: "Pedidos",
    columns: { order: "Pedido", date: "Fecha", customer: "Cliente", items: "Productos", total: "Total", profit: "Ganancia", margin: "Margen" },
    new: "Nuevo",
    more: (count) => `+ ${count} más`,
  },
});
