import { z } from "zod";
import { LANGUAGES } from "./catalogs";
import { LIMITS, MAX_ORDER_LINES, QUANTITY_RANGE } from "./limits";
import { CustomerSchema } from "./entities";
import { assetRefSchema } from "./photo-schemas";
import { idSchema, moneySchema, textSchema, whatsappPhoneSchema } from "./primitives";
import { StoreSnapshotSchema } from "./snapshot";

const emailSchema = z.string().trim().toLowerCase().pipe(z.email().min(LIMITS.email.min).max(LIMITS.email.max));

export const CredentialsSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(LIMITS.password.max),
});

export const SignUpSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(LIMITS.password.min).max(LIMITS.password.max),
});

// The language is the one of the email and of the page its link opens.
export const PasswordResetSchema = z.strictObject({ email: emailSchema, language: z.enum(LANGUAGES).default("en") });

export const NewPasswordSchema = z.strictObject({
  token: z.string().min(1).max(512),
  newPassword: z.string().min(LIMITS.password.min).max(LIMITS.password.max),
});

export const CreateStoreSchema = z.strictObject({ name: textSchema(LIMITS.storeName) });

export const UpdateStoreSettingsSchema = z.strictObject({
  storeId: idSchema,
  name: textSchema(LIMITS.storeName).optional(),
  whatsappPhone: whatsappPhoneSchema.nullable().optional(),
});

export const GenerateStoreSchema = z.strictObject({
  storeId: idSchema,
  prompt: textSchema(LIMITS.prompt),
  baseRevId: idSchema,
});

// What the owner has chosen on the preview.
export const EditFocusSchema = z.strictObject({ sectionId: idSchema, layerId: idSchema.optional() });

export const ProposeEditsSchema = z.strictObject({
  storeId: idSchema,
  prompt: textSchema(LIMITS.prompt),
  // The language of the screen, for the reply.
  language: z.enum(LANGUAGES),
  // The store as the owner sees it, with what is not saved yet.
  snapshot: StoreSnapshotSchema,
  focus: EditFocusSchema.optional(),
});

export const SaveRevisionSchema = z.strictObject({
  storeId: idSchema,
  parentRevId: idSchema,
  snapshot: StoreSnapshotSchema,
  message: textSchema(LIMITS.revisionMessage),
});

export const RevisionRefSchema = z.strictObject({
  storeId: idSchema,
  revisionId: idSchema,
});

export const UpdateProductPriceSchema = z.strictObject({
  storeId: idSchema,
  productId: idSchema,
  price: moneySchema,
});

export const CreateProductSchema = z.strictObject({
  storeId: idSchema,
  title: textSchema(LIMITS.productTitle),
  category: textSchema(LIMITS.category),
  price: moneySchema,
  cost: moneySchema,
  assetId: assetRefSchema,
});

export const UpdateProductPhotoSchema = z.strictObject({
  storeId: idSchema,
  productId: idSchema,
  assetId: assetRefSchema,
});

export const CreateOrderInputSchema = z.strictObject({
  // One per order the visitor means to place. Sending it again with the same id does not create another order.
  requestId: idSchema,
  slug: z.string().min(LIMITS.slug.min).max(LIMITS.slug.max),
  items: z
    .array(
      z.strictObject({
        productId: idSchema,
        quantity: z.number().int().min(QUANTITY_RANGE.min).max(QUANTITY_RANGE.max),
      }),
    )
    .min(1)
    .max(MAX_ORDER_LINES)
    .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, "A product can appear once"),
  customer: CustomerSchema,
});

export type Credentials = z.infer<typeof CredentialsSchema>;
export type SignUpInput = z.infer<typeof SignUpSchema>;
export type CreateProductInput = z.infer<typeof CreateProductSchema>;
export type UpdateProductPhotoInput = z.infer<typeof UpdateProductPhotoSchema>;
export type CreateOrderInput = z.infer<typeof CreateOrderInputSchema>;
export type GenerateStoreInput = z.infer<typeof GenerateStoreSchema>;
export type EditFocus = z.infer<typeof EditFocusSchema>;
export type ProposeEditsInput = z.infer<typeof ProposeEditsSchema>;
export type SaveRevisionInput = z.infer<typeof SaveRevisionSchema>;
