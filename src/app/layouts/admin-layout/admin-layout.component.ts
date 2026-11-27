import { Component, OnInit } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';

import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive
  ],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss'
})
export class AdminLayoutComponent implements OnInit {

  adminProfile: any = null;
  isSigningOut = false;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  menuItems = [
    { label: 'Dashboard', icon: 'pi pi-home', route: '/admin/dashboard' },
    { label: 'Bookings', icon: 'pi pi-calendar', route: '/admin/bookings' },
    { label: 'Branches', icon: 'pi pi-building', route: '/admin/branches' },
    { label: 'Treatments', icon: 'pi pi-heart', route: '/admin/treatments' },
    { label: 'Rooms', icon: 'pi pi-th-large', route: '/admin/rooms' },
    { label: 'Therapists', icon: 'pi pi-users', route: '/admin/therapists' },
    { label: 'Clients', icon: 'pi pi-user', route: '/admin/clients' },
    { label: 'Memberships', icon: 'pi pi-id-card', route: '/admin/memberships' }
  ];

  async ngOnInit(): Promise<void> {
    await this.loadAdminProfile();
  }

  async loadAdminProfile(): Promise<void> {
    try {
      this.adminProfile = await this.authService.getAdminProfile();
    } catch (error) {
      console.error('Failed to load administrator profile:', error);
    }
  }

  get adminName(): string {
    return this.adminProfile?.full_name || 'Administrator';
  }

  get adminRole(): string {
    const role = this.adminProfile?.role || 'admin';

    return role
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char: string) => char.toUpperCase());
  }

  get adminInitial(): string {
    return this.adminName.charAt(0).toUpperCase();
  }

  async logout(): Promise<void> {
    if (this.isSigningOut) return;

    this.isSigningOut = true;

    try {
      await this.authService.signOut();
      await this.router.navigateByUrl('/');
    } catch (error) {
      console.error('Logout failed:', error);
      this.isSigningOut = false;
    }
  }
}