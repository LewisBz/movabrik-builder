declare const organization: unique symbol;

// The id of the organization a request acts for. It comes from the membership of the signed-in user or from the
// address of a published store, and never from what the browser sends.
export type OrganizationId = string & { readonly [organization]: true };
