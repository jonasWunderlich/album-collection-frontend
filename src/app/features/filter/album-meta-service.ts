import { inject, Service } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { YearsAndDecadesService } from '../../api';

/** Release years and decades that exist in the collection (for the menu). */
@Service()
export class AlbumMetaService {
  private readonly yearsAndDecadesService = inject(YearsAndDecadesService);

  readonly data = rxResource({
    stream: () => this.yearsAndDecadesService.yearsAndDecadesGet(),
    defaultValue: { releaseYears: [], decades: [] },
  });
}
