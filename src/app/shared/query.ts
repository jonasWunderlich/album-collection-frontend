import { HttpErrorResponse } from '@angular/common/http';
import { EnvironmentProviders } from '@angular/core';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';
import { Observable } from 'rxjs';

/** Server data counts as fresh this long: within it, the cache answers without a request. */
const STALE_MS = 5 * 60_000;
/** Data no view uses anymore stays in the cache this long (e.g. for "back"). */
const KEEP_MS = 30 * 60_000;

/**
 * The cache for everything the app loads from the backend (TanStack Query). One request per
 * query key: views that ask for the same data share it, and a view that comes back (browser
 * "back", a filter set again) gets its data at once, so the page has its old height and the
 * router can restore the scroll position.
 */
export function provideQueryCache(): EnvironmentProviders {
  return provideTanStackQuery(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: STALE_MS,
            gcTime: KEEP_MS,
            refetchOnWindowFocus: false,
            // An unknown entry answers 404; asking again won't change that.
            retry: (failures, error) =>
              failures < 2 &&
              !(
                error instanceof HttpErrorResponse &&
                error.status >= 400 &&
                error.status < 500
              ),
          },
        },
      }),
  );
}

/**
 * Turns a request of the Swagger client into the promise a query function returns. The request
 * is cancelled when the query aborts it (no view needs the data anymore).
 */
export function request<T>(source: Observable<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let value: T;
    const subscription = source.subscribe({
      next: next => (value = next),
      error: reject,
      complete: () => resolve(value),
    });
    signal.addEventListener(
      'abort',
      () => {
        subscription.unsubscribe();
        reject(signal.reason);
      },
      { once: true },
    );
  });
}
