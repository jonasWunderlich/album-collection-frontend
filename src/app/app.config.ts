import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withEnabledBlockingInitialNavigation,
  withInMemoryScrolling,
} from '@angular/router';
import { environment } from '../environments/environment';
import { provideApi } from './api';
import { provideQueryCache } from './shared/query';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      [],
      withComponentInputBinding(),
      withEnabledBlockingInitialNavigation(),
      // "Back" returns to where the page was scrolled; a new filter view starts at the top.
      // Works because the query cache has the old view's data at once.
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    provideHttpClient(),
    provideApi(environment.apiBasePath),
    provideQueryCache(),
  ],
};
