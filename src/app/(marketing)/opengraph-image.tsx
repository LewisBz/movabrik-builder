import { ImageResponse } from "next/og";
import { BRAND_NAME } from "@/config/brand";

export const alt = `${BRAND_NAME}: from an idea to a store that sells, without anything breaking`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#14201c";
const ACCENT = "#f5b800";

// The picture shown when somebody shares the landing page. It is drawn once, when the app is built.
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: INK, color: "#ffffff", padding: 80 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 700 }}>
          <div style={{ fontSize: 36, fontWeight: 600 }}>{BRAND_NAME}</div>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>From an idea to a store that sells, without anything breaking</div>
          <div style={{ fontSize: 30, color: "#c2cdc8" }}>Cash on delivery and WhatsApp orders</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", marginLeft: "auto", gap: 20 }}>
          <div style={{ display: "flex", gap: 20 }}>
            <div style={{ width: 130, height: 130, borderRadius: 24, background: "#ffffff" }} />
            <div style={{ width: 130, height: 130, borderRadius: 24, background: ACCENT }} />
          </div>
          <div style={{ width: 280, height: 130, borderRadius: 24, background: "#c2cdc8" }} />
        </div>
      </div>
    ),
    size,
  );
}
