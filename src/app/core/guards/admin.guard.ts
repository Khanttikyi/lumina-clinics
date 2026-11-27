
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const adminGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const authorized = await authService.isAuthenticatedAdmin();

  if (authorized) {
    return true;
  }

  return router.createUrlTree(['/login']);
};
