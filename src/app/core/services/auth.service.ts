
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { SupabaseService } from './supabase.service';

export interface AdminProfile {
  id: string;
  full_name: string;
  email: string | null;
  role: string;
  is_active: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  constructor(
    private supabaseService: SupabaseService,
    private router: Router
  ) {}

  private get supabase() {
    return this.supabaseService.client;
  }

  async signIn(email: string, password: string): Promise<void> {
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      throw new Error('Invalid email or password.');
    }

    if (!data.user) {
      await this.supabase.auth.signOut();
      throw new Error('Unable to authenticate your account.');
    }

    const { data: profile, error: profileError } = await this.supabase
      .from('user_profiles')
      .select('id, full_name, email, role, is_active')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError || !profile) {
      await this.supabase.auth.signOut();
      throw new Error('Admin profile not found. Please contact your system administrator.');
    }

    if (
      !profile.is_active ||
      !['super_admin', 'admin'].includes(profile.role)
    ) {
      await this.supabase.auth.signOut();
      throw new Error('You do not have permission to access the admin dashboard.');
    }
  }

  async getAdminProfile(): Promise<AdminProfile | null> {
    const { data: sessionData, error: sessionError } =
      await this.supabase.auth.getSession();

    if (sessionError || !sessionData.session) {
      return null;
    }

    const user = sessionData.session.user;

    const { data: profile, error } = await this.supabase
      .from('user_profiles')
      .select('id, full_name, email, role, is_active')
      .eq('id', user.id)
      .maybeSingle();

    if (
      error ||
      !profile ||
      !profile.is_active ||
      !['super_admin', 'admin'].includes(profile.role)
    ) {
      return null;
    }

    return profile as AdminProfile;
  }

  async isAuthenticatedAdmin(): Promise<boolean> {
    return !!(await this.getAdminProfile());
  }

  async signOut(): Promise<void> {
    const { error } = await this.supabase.auth.signOut();

    if (error) {
      throw error;
    }

    await this.router.navigate(['/login']);
  }
}
