import 'scheduler-polyfill';

import { enableProdMode } from '@angular/core';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';

import { AppModule } from './app/app.module';
import { preloadStoredMod } from './app/helpers/mod-storage';
import { APP_CONFIG } from './environments/environment';

if (APP_CONFIG.production) {
  enableProdMode();
}

preloadStoredMod()
  .then(() =>
    platformBrowserDynamic().bootstrapModule(AppModule, {
      preserveWhitespaces: false,
    }),
  )
  .catch((err) => console.error(err));
