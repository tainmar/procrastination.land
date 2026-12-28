import type { ErrorEvent } from "@sentry/react";

const dsn: string | undefined = import.meta.env.VITE_SENTRY_DSN;

// Loaded only where it is used, since it weighs more than the rest of the home page.
const sentry = dsn
  ? import("@sentry/react").then((sentry) => {
      sentry.init({
        dsn,
        // By default it sends cookies, bodies and query strings along.
        dataCollection: {
          userInfo: false,
          cookies: false,
          httpHeaders: false,
          httpBodies: [],
          urlQueryParams: false,
        },
        beforeSend: withoutTokens,
      });
      return sentry;
    })
  : undefined;

/** Our addresses hold password and unsubscribe tokens, which open doors. Error reports don't need them. */
function withoutTokens(event: ErrorEvent): ErrorEvent {
  return JSON.parse(
    JSON.stringify(event).replace(/(\/(?:confirm\/|unsubscribe\/|set-password#))[^/"\s]+/g, "$1[token]"),
  );
}

export function report(error: unknown) {
  sentry?.then((sentry) => sentry.captureException(error)).catch(() => undefined);
}
