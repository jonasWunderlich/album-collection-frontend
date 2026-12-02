import { Component, inject } from '@angular/core';
import { ScrollTopButton } from '../../../ui/scroll-top-button/scroll-top-button';
import { WallView } from '../wall-view';

/**
 * Round buttons in the bottom right corner: tiles/list, infos on/off (tiles only),
 * and "back to top", which only appears after scrolling down. Keys: L and I.
 */
@Component({
  selector: 'app-view-controls',
  imports: [ScrollTopButton],
  templateUrl: './view-controls.html',
  styleUrl: './view-controls.scss',
})
export class ViewControls {
  readonly view = inject(WallView);
}
