import { useCallback, useEffect, useState } from "react";
import { useCopyFeedback } from "./use-copy-feedback";

async function writeClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const activeElement = document.activeElement;
  const selection = document.getSelection();
  const range = selection?.rangeCount
    ? selection.getRangeAt(0).cloneRange()
    : null;
  const inputSelection =
    activeElement instanceof HTMLInputElement ||
    activeElement instanceof HTMLTextAreaElement
      ? { start: activeElement.selectionStart, end: activeElement.selectionEnd }
      : null;
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  try {
    textarea.select();
    if (!document.execCommand("copy")) {
      throw new Error("Clipboard write was not accepted");
    }
  } finally {
    textarea.remove();
    if (activeElement instanceof HTMLElement)
      activeElement.focus({ preventScroll: true });
    if (range) {
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    if (
      inputSelection?.start != null &&
      inputSelection.end != null &&
      (activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement)
    ) {
      activeElement.setSelectionRange(inputSelection.start, inputSelection.end);
    }
  }
}

/** Clipboard feedback tied to the current value and latest attempt, not the component's lifetime. */
export function useClipboardCopy(
  value: string,
  duration: number,
  onCopy?: () => void,
) {
  const { copied, runCopy, reset } = useCopyFeedback(duration);
  const [failed, setFailed] = useState(false);
  const [announcementKey, setAnnouncementKey] = useState(0);

  useEffect(() => {
    reset();
    setFailed(false);
  }, [value, reset]);

  const copy = useCallback(async () => {
    reset();
    setFailed(false);
    const success = await runCopy(
      () => writeClipboard(value),
      () => {
        setFailed(true);
        setAnnouncementKey((key) => key + 1);
      },
    );
    if (success) {
      setAnnouncementKey((key) => key + 1);
      onCopy?.();
    }
  }, [value, onCopy, reset, runCopy]);

  return { copied, failed, announcementKey, copy };
}
