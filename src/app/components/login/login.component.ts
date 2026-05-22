import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
  email = signal('');
  password = signal('');
  error = signal<string | null>(null);
  loading = signal(false);
  emailTouched = signal(false);
  passwordTouched = signal(false);

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  get emailError(): string | null {
    if (!this.emailTouched()) return null;

    const emailValue = this.email();
    if (!emailValue) {
      return 'Email is required';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailValue)) {
      return 'Please enter a valid email address';
    }

    return null;
  }

  get passwordError(): string | null {
    if (!this.passwordTouched()) return null;

    const passwordValue = this.password();
    if (!passwordValue) {
      return 'Password is required';
    }

    if (passwordValue.length < 6) {
      return 'Password must be at least 6 characters';
    }

    return null;
  }

  get isFormValid(): boolean {
    return !!this.email() &&
           !!this.password() &&
           !this.emailError &&
           !this.passwordError;
  }

  async onSubmit(): Promise<void> {
    this.emailTouched.set(true);
    this.passwordTouched.set(true);

    if (!this.isFormValid) {
      return;
    }

    this.error.set(null);
    this.loading.set(true);

    const result = await this.authService.signIn(
      this.email(),
      this.password()
    );

    this.loading.set(false);

    if (result.success) {
      await this.router.navigate(['/home']);
    } else {
      this.error.set(result.error || 'Login failed. Please try again.');
    }
  }

  updateEmail(value: string): void {
    this.email.set(value);
  }

  updatePassword(value: string): void {
    this.password.set(value);
  }

  onEmailBlur(): void {
    this.emailTouched.set(true);
  }

  onPasswordBlur(): void {
    this.passwordTouched.set(true);
  }
}
