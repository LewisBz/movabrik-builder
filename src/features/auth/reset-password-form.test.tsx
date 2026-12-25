import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { StorefrontGateway } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { createMockGateway } from "@/mocks/gateway-mock";
import { ResetPasswordForm } from "./reset-password-form";

function renderForm(resetPassword: StorefrontGateway["resetPassword"], token = "token-of-the-link") {
  const gateway = { ...createMockGateway(), resetPassword };
  render(
    <GatewayProvider gateway={gateway}>
      <ResetPasswordForm token={token} />
    </GatewayProvider>,
  );
}

async function submit(password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/^New password/, { selector: "input" }), password);
  await user.click(screen.getByRole("button", { name: "Save password" }));
}

describe("ResetPasswordForm", () => {
  it("sends the token of the link with the new password, and leads to the sign-in page", async () => {
    const reset = vi.fn<StorefrontGateway["resetPassword"]>().mockResolvedValue({ ok: true, data: null });
    renderForm(reset);
    await submit("a-new-password");
    expect(await screen.findByText("Your password was changed.")).toBeInTheDocument();
    expect(reset).toHaveBeenCalledExactlyOnceWith({ token: "token-of-the-link", newPassword: "a-new-password" });
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("names a short password and sends nothing", async () => {
    const reset = vi.fn<StorefrontGateway["resetPassword"]>();
    renderForm(reset);
    await submit("short");
    expect(await screen.findByText("Use at least 8 characters.")).toBeInTheDocument();
    expect(reset).not.toHaveBeenCalled();
  });

  it("offers a new link when this one no longer works", async () => {
    renderForm(async () => ({ ok: false, error: { code: "NOT_FOUND" } }));
    await submit("a-new-password");
    expect(await screen.findByRole("link", { name: "Send a new link" })).toHaveAttribute("href", "/forgot-password");
  });

  it("offers a new link at once when the address has no token", () => {
    renderForm(vi.fn(), "");
    expect(screen.getByText("This link no longer works.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save password" })).toBeNull();
  });
});
