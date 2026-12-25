import { z } from "zod";
import {
  OrderSchema,
  PhotoSchema,
  ProductSchema,
  SessionSchema,
  StoreRevisionSchema,
  StoreSchema,
  idSchema,
  type Order,
  type Photo,
  type Product,
  type Session,
  type Store,
  type StoreRevision,
} from "@/contract";
import { FIXTURE_PASSWORD, FIXTURES, MOCK_STATE_VERSION } from "./fixtures";

const isoDateSchema = z.iso.datetime();

const MockUserSchema = z.strictObject({
  id: idSchema,
  email: z.string().min(3).max(254),
  passwordDigest: z.string(),
});

const StoreRecordSchema = z.strictObject({
  store: StoreSchema,
  ownerId: idSchema,
});

export const MockStateSchema = z.strictObject({
  version: z.literal(MOCK_STATE_VERSION),
  session: SessionSchema.nullable(),
  users: z.array(MockUserSchema),
  stores: z.array(StoreRecordSchema),
  revisions: z.array(StoreRevisionSchema),
  products: z.array(ProductSchema),
  // What is known of each photo. The simulation does not keep the pictures. Data saved before photos has none.
  photos: z.array(PhotoSchema).default([]),
  orders: z.array(OrderSchema),
  orderSequence: z.number().int().min(0),
  // Which order each requestId created. Data saved before it existed has none.
  orderRequests: z.array(z.strictObject({ requestId: idSchema, orderId: idSchema })).default([]),
  promptLog: z.array(z.strictObject({ userId: idSchema, at: isoDateSchema })),
});

export interface MockUser {
  readonly id: string;
  readonly email: string;
  readonly passwordDigest: string;
}

export interface StoreRecord {
  readonly store: Store;
  readonly ownerId: string;
}

export interface MockState {
  readonly version: typeof MOCK_STATE_VERSION;
  session: Session | null;
  users: MockUser[];
  stores: StoreRecord[];
  revisions: StoreRevision[];
  products: Product[];
  photos: Photo[];
  orders: Order[];
  orderSequence: number;
  orderRequests: { requestId: string; orderId: string }[];
  promptLog: { userId: string; at: string }[];
}

// Mock only: a simple digest so that stored state does not hold plain passwords.
// It is not a password hash and must never be used outside the simulated adapter.
export function digestPassword(password: string): string {
  let hash = 5381;
  for (const char of password) hash = ((hash << 5) + hash + char.charCodeAt(0)) | 0;
  return `mock-${(hash >>> 0).toString(16)}`;
}

export function createFixtureState(): MockState {
  return {
    version: MOCK_STATE_VERSION,
    session: null,
    users: FIXTURES.users.map((user) => ({
      id: user.id,
      email: user.email,
      passwordDigest: digestPassword(FIXTURE_PASSWORD),
    })),
    stores: FIXTURES.stores.map((entry) => ({ store: { ...entry.store }, ownerId: entry.ownerId })),
    revisions: FIXTURES.revisions.map((revision) => ({ ...revision, snapshot: structuredClone(revision.snapshot) })),
    products: FIXTURES.products.map((product) => ({ ...product })),
    photos: [],
    orders: structuredClone(FIXTURES.orders),
    orderSequence: FIXTURES.orders.length,
    orderRequests: [],
    promptLog: [],
  };
}
