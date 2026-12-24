import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Button, ToastProvider, useToast } from "./index";

function Trigger() {
  const toast = useToast();
  return (
    <>
      <Button onClick={() => toast.show({ tone: "success", title: "Store saved", duration: 300 })}>Save</Button>
      <Button
        onClick={() => toast.show({ tone: "danger", title: "Publish failed", description: "Try again." })}
      >
        Publish
      </Button>
    </>
  );
}

function renderToasts() {
  return render(
    <ToastProvider>
      <Trigger />
    </ToastProvider>,
  );
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("Toast", () => {
  it("announces messages through a live region that exists before the first toast", async () => {
    const user = userEvent.setup();
    renderToasts();

    const region = screen.getByRole("region", { name: "Notifications" });
    expect(region).toHaveAttribute("aria-live", "polite");

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(region).toHaveTextContent("Store saved");
  });

  it("removes success toasts after their duration", async () => {
    const user = userEvent.setup();
    renderToasts();

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Store saved")).toBeInTheDocument();

    await waitFor(() => expect(screen.queryByText("Store saved")).not.toBeInTheDocument(), { timeout: 2000 });
  });

  it("keeps error toasts until the visitor dismisses them", async () => {
    const user = userEvent.setup();
    renderToasts();

    await user.click(screen.getByRole("button", { name: "Publish" }));
    await wait(200);

    expect(screen.getByRole("alert")).toHaveTextContent("Publish failed");

    await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByText("Publish failed")).not.toBeInTheDocument();
  });

  it("pauses the timer while the pointer is over the toast", async () => {
    const user = userEvent.setup();
    renderToasts();

    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.hover(screen.getByText("Store saved"));
    await wait(600);
    expect(screen.getByText("Store saved")).toBeInTheDocument();

    await user.unhover(screen.getByText("Store saved"));
    await waitFor(() => expect(screen.queryByText("Store saved")).not.toBeInTheDocument(), { timeout: 2000 });
  });
});

describe("Toast action", () => {
  it("offers one action, runs it once and dismisses the toast", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    function WithAction() {
      const toast = useToast();
      return (
        <Button
          onClick={() =>
            toast.show({ tone: "success", title: "Restored", action: { label: "Undo", onClick: () => calls.push("undo") } })
          }
        >
          Restore
        </Button>
      );
    }
    render(
      <ToastProvider>
        <WithAction />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Restore" }));
    await user.click(screen.getByRole("button", { name: "Undo" }));

    expect(calls).toEqual(["undo"]);
    await waitFor(() => expect(screen.queryByText("Restored")).not.toBeInTheDocument());
  });
});
