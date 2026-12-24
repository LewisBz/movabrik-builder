import type { BlockProps, PropsOf } from "../block-context";
import { STORE_COPY } from "../copy";
import { CONTENT, GUTTER, LINK } from "./styles";

type FooterProps = PropsOf<"Footer">;

// A longer closing text is a paragraph, not a heading, and is set one size down.
const LONG_TEXT = 80;

export function Footer({ props, ctx }: BlockProps<FooterProps>) {
  const copy = STORE_COPY[ctx.language];
  const links = props.links.filter((link) => ctx.renderedIds.has(link.targetSectionId));

  return (
    <footer className="@container border-t border-(--store-divider) bg-(--store-surface)">
      <div className={`grid gap-8 ${CONTENT} ${GUTTER} pb-10 pt-[clamp(3rem,8cqi,4.5rem)] @min-[40rem]:grid-cols-[1fr_auto] @min-[40rem]:items-baseline`}>
        <div className="flex max-w-[36rem] flex-col gap-3">
          <p className="text-balance" style={{ fontFamily: "var(--store-heading-font)", fontSize: props.text.length > LONG_TEXT ? "var(--store-size-lead)" : "var(--store-size-h3)", lineHeight: 1.35 }}>
            {props.text}
          </p>
          <p style={{ fontSize: "var(--store-size-body)", color: "var(--store-text-muted)" }}>{props.contact}</p>
        </div>
        {links.length > 0 ? (
          <nav aria-label={copy.footerNavigation}>
            <ul className="flex flex-wrap gap-x-6 gap-y-3">
              {links.map((link, index) => (
                <li key={`${index}-${link.targetSectionId}`}>
                  <a href={`#${link.targetSectionId}`} className={LINK} style={{ fontSize: "var(--store-size-body)" }}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
      <p className={`${CONTENT} ${GUTTER} pb-8`} style={{ fontSize: "var(--store-size-small)", color: "var(--store-text-muted)" }}>
        {copy.madeWith}
      </p>
    </footer>
  );
}
