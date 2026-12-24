import { render, screen } from "@testing-library/react";
import { Suspense, useState } from "react";
import { describe, expect, it } from "vitest";
import { runParts } from "./server-parts";

function Price({ amount }: { readonly amount: number }) {
  return <span>COP {amount}</span>;
}

function Broken(): never {
  throw new Error("broken part");
}

describe("runParts", () => {
  it("runs nested components at once and keeps what they show", () => {
    render(
      <>
        {runParts(
          <ul>
            {[1, 2].map((amount) => (
              <li key={amount}>
                <Price amount={amount} />
              </li>
            ))}
          </ul>,
        )}
      </>,
    );
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["COP 1", "COP 2"]);
  });

  it("throws where it is called when a nested component is broken", () => {
    expect(() =>
      runParts(
        <div title="store">
          <p>
            <Broken />
          </p>
        </div>,
      ),
    ).toThrow("broken part");
  });

  it("leaves what a Suspense boundary contains to that boundary", () => {
    function Counter() {
      const [count] = useState(3);
      return <p>count {count}</p>;
    }
    render(<>{runParts(<Suspense fallback={null}>{<Counter />}</Suspense>)}</>);
    expect(screen.getByText("count 3")).toBeInTheDocument();
  });
});
