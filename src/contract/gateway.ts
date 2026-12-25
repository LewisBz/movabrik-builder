import type { Language } from "./catalogs";
import type {
  Order,
  PublicProduct,
  PublicStore,
  Product,
  Session,
  Store,
  StoreCustomer,
  StoreRevision,
} from "./entities";
import type { CreateOrderInput, CreateProductInput, Credentials, ProposeEditsInput, SignUpInput, UpdateProductPhotoInput } from "./inputs";
import type { Photo } from "./photo-schemas";
import type { StoreSnapshot } from "./snapshot";
import type { StoreEdit } from "./store-edits";

export const ERROR_CODES = [
  "UNAUTHENTICATED",
  "NOT_FOUND",
  "VALIDATION",
  "CONFLICT",
  "RATE_LIMITED",
  "AI_UNAVAILABLE",
  "NETWORK",
  "UNKNOWN",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface GatewayError {
  readonly code: ErrorCode;
  // Seconds until the client may try again. Only set for RATE_LIMITED.
  readonly retryAfter?: number;
}

export type Result<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: GatewayError };

export interface GenerationResult {
  readonly revision: StoreRevision;
  // True when the generated output was rejected and the default template was used instead.
  readonly usedFallback: boolean;
}

export interface ProposedEdits {
  // In order. They count together: one that does not fit the store undoes the others.
  readonly edits: readonly StoreEdit[];
  // What the assistant says about them, as plain text. Null when it gave nothing that can be used.
  readonly reply: string | null;
}

export interface PublishedStore {
  readonly store: PublicStore;
  readonly snapshot: StoreSnapshot;
  readonly products: readonly PublicProduct[];
}

export interface OrderReceipt {
  readonly number: string;
  readonly total: number;
  readonly currency: Store["currency"];
  readonly whatsappPhone: string | null;
}

export interface DemoStart {
  readonly session: Session;
  readonly storeId: string;
}

// Operations the storefront needs, plus store settings and password reset.
// The session is implicit: operations that act on a store use the signed-in user of the request.
// Rules every implementation must follow:
// - A price of 0 means "not priced yet". getPublishedStore leaves such products out and
//   createOrder answers VALIDATION for them.
// - importCatalog gives every imported product a suggested price.
// - A product or a snapshot can only use photos of its own store: any other answers VALIDATION.
// - uploadPhoto answers VALIDATION for a file that is not a picture, and CONFLICT when the store holds MAX_PHOTOS_PER_STORE.
// - createOrder answers VALIDATION when the order total exceeds MONEY_MAX_MINOR.
// - createOrder records a requestId once per store. Sent again, it answers the receipt of the first order.
// - An operation that fails changes nothing.
export interface StorefrontGateway {
  getSession(): Promise<Result<Session | null>>;
  signUp(input: SignUpInput): Promise<Result<Session>>;
  signIn(input: Credentials): Promise<Result<Session>>;
  signOut(): Promise<Result<null>>;
  requestPasswordReset(input: { readonly email: string; readonly language?: Language }): Promise<Result<null>>;
  // The token comes in the link of the email. One that expired, was used or never existed is NOT_FOUND.
  resetPassword(input: { readonly token: string; readonly newPassword: string }): Promise<Result<null>>;
  startDemo(): Promise<Result<DemoStart>>;

  getMyStore(): Promise<Result<Store | null>>;
  createStore(input: { readonly name: string }): Promise<Result<Store>>;
  updateStoreSettings(input: {
    readonly storeId: string;
    readonly name?: string;
    readonly whatsappPhone?: string | null;
  }): Promise<Result<Store>>;

  generateStore(input: { readonly storeId: string; readonly prompt: string; readonly baseRevId: string }): Promise<Result<GenerationResult>>;
  // Asks the assistant for the changes of one request. It saves nothing: the editor makes them, as if the owner had.
  proposeEdits(input: ProposeEditsInput): Promise<Result<ProposedEdits>>;
  saveRevision(input: {
    readonly storeId: string;
    readonly parentRevId: string;
    readonly snapshot: StoreSnapshot;
    readonly message: string;
  }): Promise<Result<StoreRevision>>;
  listRevisions(storeId: string): Promise<Result<StoreRevision[]>>;
  restoreRevision(input: { readonly storeId: string; readonly revisionId: string }): Promise<Result<Store>>;
  publishRevision(input: { readonly storeId: string; readonly revisionId: string }): Promise<Result<Store>>;

  listProducts(storeId: string): Promise<Result<Product[]>>;
  importCatalog(storeId: string): Promise<Result<Product[]>>;
  updateProductPrice(input: { readonly storeId: string; readonly productId: string; readonly price: number }): Promise<Result<Product>>;

  // A product of the merchant's own, apart from the supplier catalogue.
  createProduct(input: CreateProductInput): Promise<Result<Product>>;
  updateProductPhoto(input: UpdateProductPhotoInput): Promise<Result<Product>>;

  uploadPhoto(input: { readonly storeId: string; readonly image: Blob }): Promise<Result<Photo>>;
  // The latest first.
  listPhotos(storeId: string): Promise<Result<Photo[]>>;

  getPublishedStore(slug: string): Promise<Result<PublishedStore>>;
  createOrder(input: CreateOrderInput): Promise<Result<OrderReceipt>>;
  listOrders(storeId: string): Promise<Result<Order[]>>;
  // The customer with the latest order first.
  listCustomers(storeId: string): Promise<Result<StoreCustomer[]>>;
}

export type GatewayOperation = keyof StorefrontGateway;
