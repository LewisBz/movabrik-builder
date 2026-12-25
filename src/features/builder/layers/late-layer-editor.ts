import { lateCode } from "@/features/late-code/late-code";

// Most visits never open a free design. Both places ask for it as soon as any section is open, so it is usually there
// before the first layer is.
export const layerEditor = lateCode(() => import("./layer-editor"));
