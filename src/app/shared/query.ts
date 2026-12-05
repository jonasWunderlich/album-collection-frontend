import { HttpErrorResponse } from '@angular/common/http';
import { computed, EnvironmentProviders, Signal } from '@angular/core';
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

/**
 * A failed request worth telling about: the backend is down, timed out or answered 5xx. An
 * unknown entry (404, e.g. a genre the backend doesn't know) is no error to the user: the view
 * just shows nothing, as before.
 */
export function isLoadError(error: unknown): boolean {
  return !!error && !(error instanceof HttpErrorResponse && error.status === 404);
}

/** The parts of a query (injectQuery, injectInfiniteQuery) that loadState() looks at. */
interface QueryLike {
  data: Signal<unknown>;
  error: Signal<unknown>;
  isFetching: Signal<boolean>;
  refetch: () => unknown;
}

/**
 * What a view shows about a query besides its data:
 * - `loading`: no data yet and the request is on its way (also again after "Nochmal versuchen"),
 * - `failed`: the request failed (see isLoadError) and is not being repeated right now,
 * - `retry()`: asks the backend again.
 */
export function loadState(query: QueryLike) {
  return {
    loading: computed(() => query.isFetching() && query.data() === undefined),
    failed: computed(() => !query.isFetching() && isLoadError(query.error())),
    retry: () => void query.refetch(),
  };
}
