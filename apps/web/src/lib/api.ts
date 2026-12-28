import createClient from "openapi-fetch";
import type { components, paths } from "./api-schema";

export type Schemas = components["schemas"];
export type Link = Schemas["PublicLink"];
export type AdminLink = Schemas["AdminLink"];
export type LinkStatus = Schemas["LinkStatus"];
export type Category = Schemas["CategoryWithCount"];
export type Scope = Schemas["Scope"];

export const api = createClient<paths>({ headers: { Accept: "application/json" } });

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** What is wrong with each field of the form that was sent. */
    readonly fields: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

/** Turns a refused request into an exception, which is what TanStack Query expects. */
export async function send<T>(call: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await call;
  if (response.ok) {
    return data as T;
  }

  const body = (typeof error === "object" ? error : null) as Partial<Schemas["ErrorBody"]> | null;
  const message =
    response.status === 429
      ? "Easy, tiger. Too many tries. Waste some time and come back."
      : (body?.message ?? "Something broke, and for once it wasn't your motivation. Try again.");
  throw new ApiError(response.status, message, body?.errors ?? {});
}

export function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : "Can't reach the server. Are you even online?";
}
