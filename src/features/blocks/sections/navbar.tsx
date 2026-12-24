import { DisclosureMenu } from "../client/disclosure-menu";
import type { BlockProps, PropsOf } from "../block-context";
import { STORE_COPY } from "../copy";
import { CONTENT, GUTTER, LINK } from "./styles";

type NavbarProps = PropsOf<"Navbar">;

// Wide containers show the links in a row; narrow ones show a disclosure menu. Both follow the container, not the viewport.
export function Navbar({ props, ctx }: BlockProps<NavbarProps>) {
  const copy = STORE_COPY[ctx.language];
  const links = props.links.filter((link) => ctx.renderedIds.has(link.targetSectionId));
  const Name = ctx.isPageHeading ? "h1" : "p";

  return (
    <header className="@container border-b border-(--store-divider) bg-(--store-background)">
      <div className={`flex items-center justify-between gap-4 ${CONTENT} ${GUTTER} py-4 @min-[34rem]:flex-wrap @min-[34rem]:items-baseline @min-[34rem]:gap-y-2`}>
        <Name
          className="min-w-0 wrap-anywhere @min-[34rem]:flex-[1_0_14rem]"
          style={{ fontFamily: "var(--store-heading-font)", fontSize: "var(--store-size-h3)", lineHeight: 1.2 }}
        >
          {props.storeName}
        </Name>
        <div className="flex shrink-0 items-center gap-4 @min-[34rem]:min-w-0 @min-[34rem]:shrink">
          {links.length > 0 ? (
            <nav aria-label={copy.navigation} className="hidden @min-[34rem]:block">
              <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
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
          {links.length > 0 ? (
            <DisclosureMenu label={copy.menu} className="@min-[34rem]:hidden">
              <nav aria-label={copy.navigation}>
                <ul className="flex min-w-48 flex-col gap-3">
                  {links.map((link, index) => (
                    <li key={`${index}-${link.targetSectionId}`}>
                      <a href={`#${link.targetSectionId}`} className={LINK} style={{ fontSize: "var(--store-size-body)" }}>
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </DisclosureMenu>
          ) : null}
          {props.showCart ? ctx.slots.cart : null}
        </div>
      </div>
    </header>
  );
}
