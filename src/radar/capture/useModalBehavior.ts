import { useEffect, useEffectEvent, useState, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// What a modal does besides drawing itself: Tab cycles inside `container`, Escape calls `close`
// (`null` when it cannot be closed, as while it sends), and the focus goes back to the element
// that had it when the modal opened. An Escape that something inside already handled (an open
// menu) does not close it.
export function useModalBehavior(
  container: RefObject<HTMLElement | null>,
  close: (() => void) | null,
) {
  // Read while rendering: the field that takes the focus when the modal mounts (`autoFocus`) has
  // it before any effect runs.
  const [opener] = useState(() => document.activeElement);
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const root = container.current;
    if (root === null) {
      return;
    }
    if (event.key === "Escape") {
      if (!event.defaultPrevented && close !== null) {
        event.preventDefault();
        close();
      }
      return;
    }
    if (event.key !== "Tab") {
      return;
    }
    const focusable = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (first === undefined || last === undefined) {
      // Nothing can take the focus (while it sends): it stays where it is.
      event.preventDefault();
      return;
    }
    const { activeElement } = document;
    if (!root.contains(activeElement)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  useEffect(() => {
    function handle(event: KeyboardEvent) {
      onKeyDown(event);
    }
    document.addEventListener("keydown", handle);
    return () => {
      document.removeEventListener("keydown", handle);
      if (opener instanceof HTMLElement) {
        opener.focus();
      }
    };
  }, [opener]);
}
