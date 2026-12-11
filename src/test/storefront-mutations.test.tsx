import { webcrypto } from "node:crypto";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PrototypeProvider, usePrototype } from "@/lib/prototype";
import { DEFAULT_SHOP_ID } from "@/lib/workflow";
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <PrototypeProvider>{children}</PrototypeProvider>
);
beforeEach(() => vi.stubGlobal("crypto", webcrypto));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe("Shop-scoped review and notification mutations", () => {
  it("records notifications and unread state only for the owning shop", () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    act(() => h.result.current.notify("Pesanan baru"));
    expect(h.result.current.notificationItems[0]?.shopId).toBe(DEFAULT_SHOP_ID);
    expect(h.result.current.notificationItems[0]?.read).toBe(false);
    act(() => h.result.current.markNotificationsRead("other"));
    expect(h.result.current.notificationItems[0]?.read).toBe(false);
    act(() => h.result.current.markNotificationsRead(DEFAULT_SHOP_ID));
    expect(h.result.current.notificationItems[0]?.read).toBe(true);
  });
  it("guards review ownership and duplicate submissions in current state", async () => {
    const h = renderHook(() => usePrototype(), { wrapper });
    await act(async () => {
      expect(
        await h.result.current.signupBuyer({
          name: "Dewa",
          phone: "081234567899",
          email: "review@example.com",
          password: "password123",
          privacy: true,
        }),
      ).toBeNull();
    });
    act(() => h.result.current.verifyBuyerOtp("123456"));
    const template = h.result.current.orders[0];
    if (!template) throw new Error("Missing fixture");
    act(() =>
      h.result.current.setOrders((os) => [
        ...os,
        {
          ...template,
          id: "review-owned",
          shopId: DEFAULT_SHOP_ID,
          buyer: "Dewa",
          buyerPhone: "081234567899",
          buyerEmail: "review@example.com",
          status: "Selesai",
          paidAt: "2026-12-11",
        },
      ]),
    );
    act(() => {
      expect(h.result.current.submitReview("review-owned", 5, "Bagus")).toBeNull();
      expect(h.result.current.submitReview("review-owned", 4, "Ulang")).not.toBeNull();
    });
    expect(h.result.current.orders.find((o) => o.id === "review-owned")?.review?.rating).toBe(5);
    act(() => expect(h.result.current.submitReview(template.id, 5, "Bukan saya")).not.toBeNull());
  });
});
