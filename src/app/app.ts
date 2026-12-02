import { Component, inject } from '@angular/core';
import { AlbumWall } from './features/album-wall/album-wall/album-wall';
import { PasswordDialog } from './features/password/password-dialog/password-dialog';
import { PasswordService } from './features/password/password.service';

@Component({
  selector: 'app-root',
  imports: [AlbumWall, PasswordDialog],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly authenticated = inject(PasswordService).authenticated;
}
