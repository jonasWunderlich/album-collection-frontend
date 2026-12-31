import { Component, inject } from '@angular/core';
import { AlbumWall } from './features/album-wall/album-wall/album-wall';
import { PasswordDialog } from './features/password/password-dialog/password-dialog';
import { PasswordService } from './features/password/password.service';
import { BandcampBar } from './features/player/bandcamp-bar/bandcamp-bar';
import { PlayerHost } from './features/player/player-host/player-host';
import { QueuePanel } from './features/queue/queue-panel/queue-panel';

@Component({
  selector: 'app-root',
  imports: [AlbumWall, BandcampBar, PasswordDialog, PlayerHost, QueuePanel],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly authenticated = inject(PasswordService).authenticated;
}
