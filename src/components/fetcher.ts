/** Generic JSON fetch helper that surfaces `userErrors` and Zod issues as thrown errors. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(input: RequestInfo | URL, init: RequestInit = {}): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: {
      ...(init.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      Accept: "application/json",
      ...init.headers,
    },
  });
  const text = await res.text();
  const parsed = text ? (JSON.parse(text) as unknown) : null;
  if (!res.ok) {
    const body = parsed as { error?: string } | null;
    throw new ApiError(body?.error ?? `Request failed with status ${res.status}`, res.status, parsed);
  }
  return parsed as T;
}
