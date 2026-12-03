import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withEnabledBlockingInitialNavigation,
} from '@angular/router';
import { environment } from '../environments/environment';
import { provideApi } from './api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      [],
      withComponentInputBinding(),
      withEnabledBlockingInitialNavigation(),
    ),
    provideHttpClient(),
    provideApi(environment.apiBasePath),
  ],
};
