import { HttpInterceptorFn } from '@angular/common/http';
import { inject, InjectionToken } from '@angular/core';
import { environment } from '../../environments/environment';

/** Base URL of the Quarkus backend, taken from the active environment file. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  factory: () => environment.apiBasePath,
});

/** Prefixes relative API URLs ("/albums") with the backend base URL. Absolute URLs pass through. */
export const apiBaseUrlInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/')) {
    return next(req);
  }
  const baseUrl = inject(API_BASE_URL).replace(/\/$/, '');
  return next(req.clone({ url: baseUrl + req.url }));
};
