import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { isLoadError, loadState } from './query';

describe('isLoadError', () => {
  it('is quiet about an unknown entry (404)', () => {
    expect(isLoadError(new HttpErrorResponse({ status: 404 }))).toBe(false);
    expect(isLoadError(null)).toBe(false);
  });

  it('reports a server error, a missing backend or a timeout', () => {
    expect(isLoadError(new HttpErrorResponse({ status: 500 }))).toBe(true);
    expect(isLoadError(new HttpErrorResponse({ status: 0 }))).toBe(true);
    expect(isLoadError(new Error('timeout'))).toBe(true);
  });
});

describe('loadState', () => {
  function query() {
    return {
      data: signal<unknown>(undefined),
      error: signal<unknown>(null),
      isFetching: signal(false),
      refetch: vi.fn(),
    };
  }

  it('shows the error only while the request is not being repeated', () => {
    const q = query();
    const state = loadState(q);
    q.error.set(new HttpErrorResponse({ status: 503 }));
    expect(state.failed()).toBe(true);
    expect(state.loading()).toBe(false);

    state.retry();
    expect(q.refetch).toHaveBeenCalled();
    q.isFetching.set(true);
    expect(state.failed()).toBe(false);
    expect(state.loading()).toBe(true);
  });

  it('shows no loading bar while cached data is refreshed', () => {
    const q = query();
    q.data.set({});
    q.isFetching.set(true);
    expect(loadState(q).loading()).toBe(false);
  });
});
