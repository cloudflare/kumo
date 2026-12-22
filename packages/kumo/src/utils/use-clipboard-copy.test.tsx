import { act, renderHook } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { useClipboardCopy } from "./use-clipboard-copy";

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe("useClipboardCopy", () => {
  const writeText = vi.fn();
  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("waits for success and gives repeated results distinct announcement updates", async () => {
    const pending = deferred();
    writeText.mockReturnValueOnce(pending.promise);
    const onCopy = vi.fn();
    const { result } = renderHook(() =>
      useClipboardCopy("synthetic-value", 2000, onCopy),
    );
    let operation!: Promise<void>;
    act(() => {
      operation = result.current.copy();
    });
    expect(result.current.copied).toBe(false);
    expect(onCopy).not.toHaveBeenCalled();
    await act(async () => {
      pending.resolve();
      await operation;
    });
    const firstKey = result.current.announcementKey;
    expect(result.current.copied).toBe(true);
    expect(onCopy).toHaveBeenCalledOnce();
    await act(() => result.current.copy());
    expect(result.current.announcementKey).toBeGreaterThan(firstKey);
    expect(onCopy).toHaveBeenCalledTimes(2);
  });

  it("ignores stale success and failure when a newer copy finishes", async () => {
    const first = deferred();
    const second = deferred();
    writeText
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const onCopy = vi.fn();
    const { result } = renderHook(() =>
      useClipboardCopy("synthetic-value", 2000, onCopy),
    );
    let oldCopy!: Promise<void>;
    act(() => {
      oldCopy = result.current.copy();
    });
    let latestCopy!: Promise<void>;
    act(() => {
      latestCopy = result.current.copy();
    });
    await act(async () => {
      second.resolve();
      await latestCopy;
    });
    await act(async () => {
      first.reject(new Error("Older failure"));
      await oldCopy;
    });
    expect(result.current.copied).toBe(true);
    expect(result.current.failed).toBe(false);
    expect(onCopy).toHaveBeenCalledOnce();
  });

  it("clears feedback and invalidates pending writes on a value change or unmount", async () => {
    const pending = deferred();
    writeText.mockReturnValueOnce(pending.promise);
    const onCopy = vi.fn();
    const { result, rerender, unmount } = renderHook(
      ({ value }) => useClipboardCopy(value, 2000, onCopy),
      { initialProps: { value: "old-synthetic-value" } },
    );
    let operation!: Promise<void>;
    act(() => {
      operation = result.current.copy();
    });
    rerender({ value: "new-synthetic-value" });
    await act(async () => {
      pending.resolve();
      await operation;
    });
    expect(result.current.copied).toBe(false);
    expect(onCopy).not.toHaveBeenCalled();
    await act(() => result.current.copy());
    expect(writeText).toHaveBeenLastCalledWith("new-synthetic-value");
    expect(result.current.copied).toBe(true);
    rerender({ value: "another-synthetic-value" });
    expect(result.current.copied).toBe(false);
    const pendingUnmount = deferred();
    writeText.mockReturnValueOnce(pendingUnmount.promise);
    act(() => {
      operation = result.current.copy();
    });
    unmount();
    await act(async () => {
      pendingUnmount.resolve();
      await operation;
    });
    expect(onCopy).toHaveBeenCalledOnce();
  });

  it("restarts the feedback timer and cleans it up on unmount", async () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() =>
      useClipboardCopy("synthetic-value", 2000),
    );
    await act(() => result.current.copy());
    await act(() => vi.advanceTimersByTime(1500));
    await act(() => result.current.copy());
    await act(() => vi.advanceTimersByTime(1500));
    expect(result.current.copied).toBe(true);
    await act(() => vi.advanceTimersByTime(500));
    expect(result.current.copied).toBe(false);
    await act(() => result.current.copy());
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("treats a rejected fallback as failure and restores focus/selection", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    const execCommand = vi.fn().mockReturnValue(false);
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: execCommand,
    });
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.value = "synthetic-value";
    input.focus();
    input.setSelectionRange(2, 6);
    const { result, unmount } = renderHook(() =>
      useClipboardCopy("synthetic-value", 2000),
    );
    await act(() => result.current.copy());
    expect(result.current.failed).toBe(true);
    expect(result.current.copied).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(2);
    expect(input.selectionEnd).toBe(6);
    expect(document.querySelector("textarea")).toBeNull();
    execCommand.mockReturnValue(true);
    await act(() => result.current.copy());
    expect(result.current.copied).toBe(true);
    expect(result.current.failed).toBe(false);
    unmount();
    input.remove();
  });
});
