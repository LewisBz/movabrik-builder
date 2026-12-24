import type { ComponentType } from "react";
import {
  CashIcon,
  HeadsetIcon,
  ReturnIcon,
  ShieldIcon,
  StarIcon,
  TruckIcon,
  type IconProps,
} from "@/components/ui/icons";
import type { TrustBadge } from "@/contract";
import type { BlockProps, PropsOf } from "../block-context";
import { STORE_COPY } from "../copy";
import { CONTENT, GUTTER } from "./styles";

type TrustProps = PropsOf<"TrustBadges">;

const ICONS: Record<TrustBadge["icon"], ComponentType<IconProps>> = {
  "cash-on-delivery": CashIcon,
  shipping: TruckIcon,
  returns: ReturnIcon,
  support: HeadsetIcon,
  secure: ShieldIcon,
  quality: StarIcon,
};

// One row on wide containers, a 2 by 2 grid on narrow ones.
function wideColumns(count: number): string {
  if (count <= 2) return "@min-[48rem]:grid-cols-2";
  if (count === 3) return "@min-[48rem]:grid-cols-3";
  return "@min-[48rem]:grid-cols-4";
}

export function TrustBadges({ props, ctx }: BlockProps<TrustProps>) {
  const copy = STORE_COPY[ctx.language];
  return (
    <section aria-label={copy.trustLabel} className="@container" style={{ backgroundColor: "var(--store-surface)" }}>
      <ul
        className={`grid grid-cols-1 gap-x-4 gap-y-6 @min-[40rem]:gap-x-6 ${CONTENT} ${GUTTER} py-[clamp(3rem,8cqi,5rem)] @min-[28rem]:grid-cols-2 ${wideColumns(props.badges.length)}`}
      >
        {props.badges.map((badge, index) => {
          const Icon = ICONS[badge.icon];
          return (
            <li key={`${index}-${badge.icon}`} className="flex items-start gap-4">
              <Icon className="mt-0.5" style={{ color: "var(--store-primary-text)" }} />
              <p style={{ fontSize: "var(--store-size-body)", lineHeight: 1.4 }}>{badge.text}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
