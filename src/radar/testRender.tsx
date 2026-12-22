import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";

// Renders with a QueryClient of its own, so no test sees the cache of another. jsdom has no
// canvas: the probe that decides between the WebGL glass and the CSS one gets `null` (no WebGL2)
// instead of jsdom's "not implemented" error, so the bar draws its CSS look.
export function renderWithClient(ui: ReactElement) {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  const queryClient = new QueryClient();
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}
