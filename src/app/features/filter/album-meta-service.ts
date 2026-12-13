import { computed, inject, Service } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { YearsAndDecadesResponse, YearsAndDecadesService } from '../../api';

const NONE: YearsAndDecadesResponse = { releaseYears: [], decades: [] };

/** Release years and decades that exist in the collection (for the menu). */
@Service()
export class AlbumMetaService {
  private readonly yearsAndDecadesService = inject(YearsAndDecadesService);

  private readonly resource = rxResource({
    stream: () => this.yearsAndDecadesService.yearsAndDecadesGet(),
    defaultValue: NONE,
  });

  /**
   * The years and decades; none while loading or when the request failed. A failed request
   * must not throw here: that would stop the whole filter bar from updating.
   */
  readonly data = computed(() =>
    this.resource.hasValue() ? this.resource.value() : NONE,
  );
}
