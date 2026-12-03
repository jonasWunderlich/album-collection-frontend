import { Component, inject } from '@angular/core';
import { ScrollTopButton } from '../../../ui/scroll-top-button/scroll-top-button';
import { WallView } from '../wall-view';

/**
 * Round buttons in the bottom right corner: info boxes on/off, tiles/list, infos on/off
 * (tiles only), and "back to top", which only appears after scrolling down. Keys: B, L
 * and I. All three settings are kept in cookies (see WallView).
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
