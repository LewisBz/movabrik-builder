import { BRAND_NAME } from "@/config/brand";

const INK = "#14201c";
const ACCENT = "#f5b800";

// The picture of the landing when somebody shares it. Each language draws its own, once, when the app is built.
export function ShareCard({ headline, tagline }: Readonly<{ headline: string; tagline: string }>) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: INK, color: "#ffffff", padding: 80 }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 700 }}>
        <div style={{ fontSize: 36, fontWeight: 600 }}>{BRAND_NAME}</div>
        <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>{headline}</div>
        <div style={{ fontSize: 30, color: "#c2cdc8" }}>{tagline}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", marginLeft: "auto", gap: 20 }}>
        <div style={{ display: "flex", gap: 20 }}>
          <div style={{ width: 130, height: 130, borderRadius: 24, background: "#ffffff" }} />
          <div style={{ width: 130, height: 130, borderRadius: 24, background: ACCENT }} />
        </div>
        <div style={{ width: 280, height: 130, borderRadius: 24, background: "#c2cdc8" }} />
      </div>
    </div>
  );
}
