import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button, ConfirmDialog, Dialog } from "./index";

function Harness({ dismissible = true, onClose }: Readonly<{ dismissible?: boolean; onClose?: () => void }>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Rename store</Button>
      <Dialog
        open={open}
        title="Rename store"
        description="The new name appears in the header."
        dismissible={dismissible}
        onClose={() => {
          setOpen(false);
          onClose?.();
        }}
        footer={<Button onClick={() => setOpen(false)}>Done</Button>}
      >
        <input aria-label="Name" />
      </Dialog>
    </>
  );
}

describe("Dialog", () => {
  it("opens as a modal named by its title and describes its purpose", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Rename store" }));

    const dialog = screen.getByRole("dialog", { name: "Rename store" });
    expect(dialog).toHaveAccessibleDescription("The new name appears in the header.");
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
  });

  it("closes on Escape and returns focus to the element that opened it", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const trigger = screen.getByRole("button", { name: "Rename store" });

    await user.click(trigger);
    await user.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveFocus();
  });

  it("ignores Escape when it is not dismissible", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness dismissible={false} onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Rename store" }));
    await user.keyboard("{Escape}");

    expect(screen.getByRole("dialog", { name: "Rename store" })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes when the backdrop is clicked", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Rename store" }));
    await user.click(screen.getByRole("dialog", { name: "Rename store" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps open when the content is clicked", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Rename store" }));
    await user.click(screen.getByRole("textbox", { name: "Name" }));

    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("ConfirmDialog", () => {
  it("runs onConfirm from the confirm button and onCancel from the cancel button", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        open
        title="Delete this revision?"
        description="This cannot be undone."
        confirmLabel="Delete revision"
        tone="danger"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Delete revision" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
