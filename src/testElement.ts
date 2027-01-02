// An element that a test found with a query that may return none: it fails the test with a clear
// message instead of a "cannot read properties of null" further on.
export function element(value: Element | null | undefined): HTMLElement {
  if (!(value instanceof HTMLElement)) {
    throw new Error("Expected an element, found none");
  }
  return value;
}
