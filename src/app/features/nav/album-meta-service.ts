import { inject, Service } from '@angular/core';
import { AlbumApi } from '../../backend';

/** Release years and decades that exist in the collection (for the menu). */
@Service()
export class AlbumMetaService {
  readonly data = inject(AlbumApi).yearsAndDecades();
}
