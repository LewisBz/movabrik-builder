import type { Order, OrderItem, StoreCustomer } from "@/contract";
import type { Queryable } from "@/server/shared/database";
import type { OwnedStoreId } from "@/server/shared/owned-store";

interface OrderRow {
  readonly id: string;
  readonly number: string;
  readonly store_id: string;
  readonly total: number;
  readonly margin: number;
  readonly customer_name: string;
  readonly customer_phone: string;
  readonly customer_address: string;
  readonly customer_city: string;
  readonly customer_notes: string;
  readonly status: Order["status"];
  readonly created_at: Date;
  readonly items: OrderItem[];
}

// Each store counts its own orders, so a number says nothing about the rest of the platform.
// Updating the row also locks it: two orders at the same time get different numbers.
export async function nextOrderNumber(db: Queryable, storeId: string): Promise<string> {
  const [row] = await db.query<{ last_number: number }>(
    `insert into order_counters (store_id, last_number) values ($1, 1)
     on conflict (store_id) do update set last_number = order_counters.last_number + 1 returning last_number`,
    [storeId],
  );
  if (!row) throw new Error("the order number was not assigned");
  return `ORD-${String(row.last_number).padStart(6, "0")}`;
}

// The id of the customer with this phone, new or not. The update changes nothing: without it an existing row
// would not be returned.
export async function findOrAddCustomer(db: Queryable, storeId: string, key: string): Promise<string> {
  const [row] = await db.query<{ id: string }>(
    `insert into customers (store_id, phone_key) values ($1, $2)
     on conflict (store_id, phone_key) do update set phone_key = excluded.phone_key returning id`,
    [storeId, key],
  );
  if (!row) throw new Error("the customer was not stored");
  return row.id;
}

export async function findByRequest(
  db: Queryable,
  storeId: string,
  requestId: string,
): Promise<Pick<Order, "number" | "total"> | null> {
  const [row] = await db.query<Pick<Order, "number" | "total">>(
    "select number, total from orders where store_id = $1 and request_id = $2",
    [storeId, requestId],
  );
  return row ?? null;
}

export interface NewOrder extends Omit<Order, "id" | "createdAt" | "status"> {
  readonly customerId: string;
  readonly requestId: string;
}

// Returns false when the store already has an order with this request id.
export async function insertOrder(db: Queryable, order: NewOrder): Promise<boolean> {
  const [row] = await db.query<{ id: string }>(
    `insert into orders (store_id, number, total, margin, customer_name, customer_phone, customer_address, customer_city, customer_notes,
                         customer_id, request_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     on conflict (store_id, request_id) do nothing returning id`,
    [
      order.storeId,
      order.number,
      order.total,
      order.margin,
      order.customer.name,
      order.customer.phone,
      order.customer.address,
      order.customer.city,
      order.customer.notes,
      order.customerId,
      order.requestId,
    ],
  );
  if (!row) return false;
  await db.query(
    `insert into order_items (order_id, position, product_id, title, quantity, unit_price, unit_cost)
     select $1, item.position, item.product_id, item.title, item.quantity, item.unit_price, item.unit_cost
       from rows from (jsonb_to_recordset($2::jsonb)
              as ("productId" text, title text, quantity int, "unitPrice" int, "unitCost" int))
            with ordinality as item(product_id, title, quantity, unit_price, unit_cost, position)`,
    [row.id, JSON.stringify(order.items)],
  );
  return true;
}

export async function listOrders(db: Queryable, storeId: OwnedStoreId): Promise<Order[]> {
  const rows = await db.query<OrderRow>(
    `select o.id, o.number, o.store_id, o.total, o.margin, o.customer_name, o.customer_phone, o.customer_address,
            o.customer_city, o.customer_notes, o.status, o.created_at,
            (select jsonb_agg(jsonb_build_object('productId', i.product_id, 'title', i.title, 'quantity', i.quantity,
                                                 'unitPrice', i.unit_price, 'unitCost', i.unit_cost) order by i.position)
               from order_items i where i.order_id = o.id) as items
       from orders o where o.store_id = $1 order by o.sequence desc`,
    [storeId],
  );
  return rows.map((row) => ({
    id: row.id,
    number: row.number,
    storeId: row.store_id,
    items: row.items,
    total: row.total,
    margin: row.margin,
    customer: {
      name: row.customer_name,
      phone: row.customer_phone,
      address: row.customer_address,
      city: row.customer_city,
      notes: row.customer_notes,
    },
    status: row.status,
    createdAt: row.created_at.toISOString(),
  }));
}

interface CustomerRow {
  readonly customer_id: string;
  readonly customer_name: string;
  readonly customer_phone: string;
  readonly customer_address: string;
  readonly customer_city: string;
  readonly order_count: number;
  readonly total_ordered: number;
  readonly created_at: Date;
}

// One row per customer: their latest order, with the count and the sum of all of them.
export async function listCustomers(db: Queryable, storeId: OwnedStoreId): Promise<StoreCustomer[]> {
  const rows = await db.query<CustomerRow>(
    `select * from (
       select distinct on (customer_id) customer_id, customer_name, customer_phone, customer_address, customer_city,
              (count(*) over of_customer)::int as order_count, (sum(total) over of_customer)::float8 as total_ordered,
              created_at, sequence
         from orders where store_id = $1
       window of_customer as (partition by customer_id)
        order by customer_id, sequence desc
     ) latest order by sequence desc`,
    [storeId],
  );
  return rows.map((row) => ({
    id: row.customer_id,
    name: row.customer_name,
    phone: row.customer_phone,
    address: row.customer_address,
    city: row.customer_city,
    orderCount: row.order_count,
    totalOrdered: row.total_ordered,
    lastOrderAt: row.created_at.toISOString(),
  }));
}
