import { Component, inject, OnInit, signal } from '@angular/core';
import { PasswordService } from '../password.service';

@Component({
  selector: 'app-password-dialog',
  templateUrl: './password-dialog.html',
  styleUrl: './password-dialog.scss',
})
export class PasswordDialog implements OnInit {
  protected visible = signal(false);
  protected loading = signal(false);
  protected error = signal(false);
  protected readonly password = signal('');

  private readonly passwordService = inject(PasswordService);

  async ngOnInit(): Promise<void> {
    const authenticated = await this.passwordService.isAuthenticated();
    if (!authenticated) {
      this.visible.set(true);
    }
  }

  async submit(event: SubmitEvent): Promise<void> {
    // A native form would otherwise reload the page.
    event.preventDefault();
    const password = this.password();
    if (!password || this.loading()) return;
    this.loading.set(true);
    this.error.set(false);

    const success = await this.passwordService.login(password);
    if (success) {
      this.visible.set(false);
    } else {
      this.error.set(true);
      this.password.set('');
    }
    this.loading.set(false);
  }
}
