import { describe, it, expect } from "vitest";
import { createOverlayStore } from "../../../src/core/createOverlayStore";

describe("createOverlayStore", () => {
  it("store callbacks: detached invocation -> publishes current items and retains the initial snapshot", () => {
    const { open, subscribe, getSnapshot, getInitialSnapshot } = createOverlayStore();
    const initialSnapshot = getInitialSnapshot();
    const snapshots: Array<ReturnType<typeof getSnapshot>> = [];
    const unsubscribe = subscribe(() => snapshots.push(getSnapshot()));

    open({ id: "detached", type: "modal" });

    expect(snapshots).toEqual([getSnapshot()]);
    expect(snapshots[0][0].id).toBe("detached");
    expect(getInitialSnapshot()).toBe(initialSnapshot);
    expect(initialSnapshot).toEqual([]);
    unsubscribe();
  });

  describe("open", () => {
    it("adds item to snapshot after open", () => {
      const store = createOverlayStore();

      store.open({ type: "modal" });

      const items = store.getSnapshot();
      expect(items).toHaveLength(1);
      expect(items[0].type).toBe("modal");
      expect(items[0].status).toBe("open");
    });

    it("returns id and promise from open", () => {
      const store = createOverlayStore();

      const { id, promise } = store.open({ type: "modal" });

      expect(id).toBeDefined();
      expect(promise).toBeInstanceOf(Promise);
    });

    it("uses provided id when given", () => {
      const store = createOverlayStore();

      store.open({ id: "custom-id", type: "modal" });

      const items = store.getSnapshot();
      expect(items[0].id).toBe("custom-id");
    });

    it("returns existing request when open is called with duplicate id", () => {
      const store = createOverlayStore();
      const first = store.open({ id: "dup", type: "modal" });
      const second = store.open({ id: "dup", type: "modal" });

      expect(second.id).toBe(first.id);
      expect(second.promise).toBe(first.promise);
    });

    it("does not add a second item when open is called with duplicate id", () => {
      const store = createOverlayStore();
      store.open({ id: "dup", type: "modal" });
      store.open({ id: "dup", type: "modal" });

      expect(store.getSnapshot()).toHaveLength(1);
    });

    it("does not leave a dangling Promise on duplicate id open", async () => {
      const store = createOverlayStore();
      const first = store.open<string>({ id: "dup", type: "modal" });
      store.open({ id: "dup", type: "modal" });

      store.close("dup", "result");
      store.remove("dup");

      await expect(first.promise).resolves.toBe("result");
    });

    it("allows reusing id after the original item is removed", () => {
      const store = createOverlayStore();
      store.open({ id: "reuse", type: "modal" });
      store.remove("reuse");

      store.open({ id: "reuse", type: "modal" });

      expect(store.getSnapshot()).toHaveLength(1);
      expect(store.getSnapshot()[0].id).toBe("reuse");
    });

    it("creates separate items when no id is provided", () => {
      const store = createOverlayStore();
      store.open({ type: "modal" });
      store.open({ type: "modal" });

      expect(store.getSnapshot()).toHaveLength(2);
    });
  });

  describe("close", () => {
    it("transitions status to closing and sets closeResult", () => {
      const store = createOverlayStore();
      const { id } = store.open({ type: "modal" });

      store.close(id, "done");

      const item = store.getSnapshot().find((i) => i.id === id);
      expect(item?.status).toBe("closing");
      expect(item?.closeResult).toBe("done");
    });

    it("ignores close on already-closing item", () => {
      const store = createOverlayStore();
      const { id } = store.open({ type: "modal" });

      store.close(id, "first");
      store.close(id, "second");

      const item = store.getSnapshot().find((i) => i.id === id);
      expect(item?.closeResult).toBe("first");
    });
  });

  describe("reject", () => {
    it("rejects Promise with reason when reject then remove", async () => {
      const store = createOverlayStore();
      const { id, promise } = store.open<string>({ type: "modal" });

      store.reject(id, new Error("timeout"));
      store.remove(id);

      await expect(promise).rejects.toThrow("timeout");
    });

    it("resolves Promise with result when close then remove (regression)", async () => {
      const store = createOverlayStore();
      const { id, promise } = store.open<string>({ type: "modal" });

      store.close(id, "success");
      store.remove(id);

      await expect(promise).resolves.toBe("success");
    });

    it("resolves with undefined when remove is called without close (existing behavior)", async () => {
      const store = createOverlayStore();
      const { id, promise } = store.open<string>({ type: "modal" });

      store.remove(id);

      await expect(promise).resolves.toBeUndefined();
    });

    it("rejects with undefined reason when reject(id, undefined) is called", async () => {
      const store = createOverlayStore();
      const { id, promise } = store.open<string>({ type: "modal" });

      store.reject(id, undefined);
      store.remove(id);

      await expect(promise).rejects.toBeUndefined();
    });

    it("transitions status to closing and sets rejected flag", () => {
      const store = createOverlayStore();
      const { id } = store.open({ type: "modal" });

      store.reject(id, "reason");

      const item = store.getSnapshot().find((i) => i.id === id);
      expect(item?.status).toBe("closing");
      expect(item?.rejected).toBe(true);
      expect(item?.rejectReason).toBe("reason");
    });

    it("ignores reject on already-closing item", () => {
      const store = createOverlayStore();
      const { id } = store.open({ type: "modal" });

      store.close(id, "first");
      store.reject(id, "reason");

      const item = store.getSnapshot().find((i) => i.id === id);
      expect(item?.closeResult).toBe("first");
      expect(item?.rejected).toBeUndefined();
    });

    it("ignores reject on non-existent id", () => {
      const store = createOverlayStore();

      expect(() => store.reject("non-existent", "reason")).not.toThrow();
    });
  });

  describe("remove", () => {
    it.each(["explicit", "omitted", "undefined"] as const)(
      "remove: empty string id selected by %s -> removes and resolves its result",
      async (selection) => {
        const store = createOverlayStore();
        store.open({ id: "under", type: "modal" });
        const request = store.open<string>({ id: "", type: "modal" });
        if (selection === "explicit") {
          store.open({ id: "above", type: "modal" });
        }
        store.close("", "done");

        if (selection === "omitted") {
          store.remove();
        } else {
          store.remove(selection === "explicit" ? "" : undefined);
        }

        expect(store.getSnapshot().map((item) => item.id)).toEqual(
          selection === "explicit" ? ["under", "above"] : ["under"]
        );
        await expect(request.promise).resolves.toBe("done");
      }
    );

    it("remove: rejected empty string id -> removes and preserves rejection reason", async () => {
      const store = createOverlayStore();
      const request = store.open({ id: "", type: "modal" });
      const reason = new Error("cancelled");
      const outcome = request.promise.catch((error: unknown) => error);
      store.reject("", reason);

      store.remove("");

      expect(store.getSnapshot()).toEqual([]);
      await expect(outcome).resolves.toBe(reason);
    });

    it("remove: empty string id absent -> leaves the topmost item untouched", () => {
      const store = createOverlayStore();
      store.open({ id: "top", type: "modal" });
      const snapshot = store.getSnapshot();

      store.remove("");

      expect(store.getSnapshot()).toBe(snapshot);
    });

    it("removes item from snapshot", () => {
      const store = createOverlayStore();
      const { id } = store.open({ type: "modal" });

      store.remove(id);

      expect(store.getSnapshot()).toHaveLength(0);
    });

    it("removes last item when called without id", () => {
      const store = createOverlayStore();
      store.open({ id: "first", type: "modal" });
      store.open({ id: "second", type: "modal" });

      store.remove();

      const items = store.getSnapshot();
      expect(items).toHaveLength(1);
      expect(items[0].id).toBe("first");
    });

    it("ignores remove when no items exist", () => {
      const store = createOverlayStore();

      expect(() => store.remove()).not.toThrow();
    });
  });

  describe("closeAll", () => {
    it("transitions all open items to closing", () => {
      const store = createOverlayStore();
      store.open({ id: "first", type: "modal" });
      store.open({ id: "second", type: "modal" });

      store.closeAll();

      const items = store.getSnapshot();
      expect(items).toHaveLength(2);
      expect(items.every((i) => i.status === "closing")).toBe(true);
    });

    it("does not remove items from snapshot (unlike clear)", () => {
      const store = createOverlayStore();
      store.open({ type: "modal" });
      store.open({ type: "modal" });

      store.closeAll();

      expect(store.getSnapshot()).toHaveLength(2);
    });

    it("does not settle promises (promises remain pending)", () => {
      const store = createOverlayStore();
      const { promise } = store.open<string>({ type: "modal" });

      store.closeAll();

      let settled = false;
      promise.then(
        () => { settled = true; },
        () => { settled = true; }
      );

      expect(settled).toBe(false);
    });

    it("resolves all promises after closeAll then remove each", async () => {
      const store = createOverlayStore();
      const { id: id1, promise: p1 } = store.open<string>({ type: "modal" });
      const { id: id2, promise: p2 } = store.open<string>({ type: "modal" });

      store.closeAll();
      store.remove(id1);
      store.remove(id2);

      await expect(p1).resolves.toBeUndefined();
      await expect(p2).resolves.toBeUndefined();
    });

    it("preserves closeResult on already-closing items", () => {
      const store = createOverlayStore();
      const { id } = store.open({ type: "modal" });

      store.close(id, "first");
      store.closeAll();

      const item = store.getSnapshot().find((i) => i.id === id);
      expect(item?.closeResult).toBe("first");
    });

    it("does not set closeResult on items closed by closeAll", () => {
      const store = createOverlayStore();
      store.open({ id: "a", type: "modal" });

      store.closeAll();

      const item = store.getSnapshot().find((i) => i.id === "a");
      expect(item?.closeResult).toBeUndefined();
    });

    it("does nothing when no items exist", () => {
      const store = createOverlayStore();

      expect(() => store.closeAll()).not.toThrow();
      expect(store.getSnapshot()).toHaveLength(0);
    });
  });

  describe("clear", () => {
    it("removes all items from snapshot", () => {
      const store = createOverlayStore();
      store.open({ type: "modal" });
      store.open({ type: "modal" });

      store.clear();

      expect(store.getSnapshot()).toHaveLength(0);
    });

    it("settles all pending promises on clear", async () => {
      const store = createOverlayStore();
      const { promise: p1 } = store.open<string>({ type: "modal" });
      const { promise: p2 } = store.open<string>({ type: "modal" });

      store.clear();

      await expect(p1).resolves.toBeUndefined();
      await expect(p2).resolves.toBeUndefined();
    });

    it("rejects pending rejected items on clear", async () => {
      const store = createOverlayStore();
      const { id, promise: rejectedPromise } = store.open<string>({ type: "modal" });
      const { promise: normalPromise } = store.open<string>({ type: "modal" });

      store.reject(id, "cleared-error");
      store.clear();

      await expect(rejectedPromise).rejects.toBe("cleared-error");
      await expect(normalPromise).resolves.toBeUndefined();
    });
  });

  describe("subscribe", () => {
    it("calls listener when state changes", () => {
      const store = createOverlayStore();
      let callCount = 0;

      store.subscribe(() => {
        callCount++;
      });

      store.open({ type: "modal" });
      store.close(store.getSnapshot()[0].id);

      expect(callCount).toBeGreaterThanOrEqual(2);
    });

    it("returns unsubscribe function", () => {
      const store = createOverlayStore();
      let callCount = 0;

      const unsubscribe = store.subscribe(() => {
        callCount++;
      });

      unsubscribe();
      store.open({ type: "modal" });

      expect(callCount).toBe(0);
    });
  });

  describe("getInitialSnapshot", () => {
    it("returns empty array initially", () => {
      const store = createOverlayStore();

      expect(store.getInitialSnapshot()).toEqual([]);
    });
  });
});
