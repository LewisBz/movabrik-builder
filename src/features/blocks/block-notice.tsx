import { GUTTER } from "./sections/styles";

// Shown only in preview, in place of a block that cannot be displayed. Live stores show nothing instead.
export function BlockNotice({ message }: { readonly message: string }) {
  return (
    <div className={`${GUTTER} py-4`} data-block-notice>
      <p style={{ fontSize: "var(--store-size-small)", color: "var(--store-text-muted)" }}>{message}</p>
    </div>
  );
}
