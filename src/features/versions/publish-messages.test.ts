import { describe, expect, it } from "vitest";
import { publishFailureMessage, settingsFailureMessage } from "./publish-messages";

describe("publishFailureMessage", () => {
  it("has no message for a published store", () => {
    expect(publishFailureMessage({ kind: "published", store: {} as never })).toBeNull();
  });

  it("says exactly that the number was saved when the publish fails after it", () => {
    const message = publishFailureMessage({ kind: "publish-failed", error: { code: "CONFLICT" }, numberSaved: true });
    expect(message).toContain("Your WhatsApp number is saved, but the store was not published.");
    expect(message).toContain("This changed while you were editing");
  });

  it("says the number was not saved, and the store was not published", () => {
    const message = publishFailureMessage({ kind: "number-not-saved", error: { code: "NETWORK" } });
    expect(message).toContain("Your WhatsApp number was not saved, so the store was not published.");
    expect(message).toContain("You appear to be offline");
  });

  it("says nothing was published when the changes could not be saved first", () => {
    expect(publishFailureMessage({ kind: "save-failed", error: { code: "UNAUTHENTICATED" } })).toContain("nothing was published");
  });

  it("does not mention a saved number when none was typed", () => {
    const message = publishFailureMessage({ kind: "publish-failed", error: { code: "NOT_FOUND" }, numberSaved: false });
    expect(message).toMatch(/^The store was not published\./);
    expect(message).not.toContain("WhatsApp");
  });

  it("asks to wait while another change runs", () => {
    expect(publishFailureMessage({ kind: "busy" })).toMatch(/Wait/);
  });
});

describe("settingsFailureMessage", () => {
  it("names the settings that were not saved", () => {
    expect(settingsFailureMessage({ code: "VALIDATION" })).toMatch(/^Store settings were not saved\./);
  });
});
