import { beforeEach, describe, expect, it } from "vitest";
import { controlInUse } from "./control-in-use";

describe("the control in use", () => {
  beforeEach(() => {
    document.body.innerHTML = '<main tabindex="-1"><button id="open"><span>Open</span></button><button id="other">Other</button></main>';
  });
  const byId = (id: string) => document.getElementById(id) as HTMLElement;

  it("is the focused one, as every browser but Safari leaves it after a click", () => {
    byId("other").focus();
    expect(controlInUse()).toBe(byId("other"));
  });

  it("is the clicked one when the focus stayed on what is around it, as in Safari", () => {
    byId("open").querySelector("span")?.click();
    expect(document.activeElement).toBe(document.body);
    expect(controlInUse()).toBe(byId("open"));
    document.querySelector<HTMLElement>("main")?.focus();
    expect(controlInUse()).toBe(byId("open"));
  });

  it("is the one with the focus when the keyboard moved on after a click", () => {
    byId("open").click();
    byId("other").focus();
    expect(controlInUse()).toBe(byId("other"));
  });

  it("forgets a clicked control that is gone", () => {
    byId("open").click();
    byId("open").remove();
    expect(controlInUse()).toBe(document.body);
  });
});
