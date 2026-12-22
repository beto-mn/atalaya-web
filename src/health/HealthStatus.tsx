import { ApiError } from "../api/errors";
import { useHealth } from "./useHealth";

export function HealthStatus() {
  const { data, error, isPending } = useHealth();

  if (isPending) {
    return <p role="status">Checking core...</p>;
  }
  if (error) {
    const detail = error instanceof ApiError ? ` (${error.errorCode})` : "";
    return <p role="alert">Core is not available{detail}.</p>;
  }
  return <p role="status">Core is ok, version {data.version}.</p>;
}
