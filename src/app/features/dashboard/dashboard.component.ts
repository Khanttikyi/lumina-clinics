
import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

import { SupabaseService } from '../../core/services/supabase.service';

interface DashboardStats {
  totalBookings: number;
  todayBookings: number;
  totalClients: number;
  totalBranches: number;
  totalTherapists: number;
}

interface RecentBooking {
  id: string;
  start_at: string;
  status: string;
  branch_id: string | null;
  branch_name: string;
}

interface BranchPerformance {
  id: string;
  name: string;
  bookingCount: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    RouterLink,
    ButtonModule,
    TagModule,
    ProgressSpinnerModule
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {

  loading = true;
  errorMessage = '';

  stats: DashboardStats = {
    totalBookings: 0,
    todayBookings: 0,
    totalClients: 0,
    totalBranches: 0,
    totalTherapists: 0
  };

  recentBookings: RecentBooking[] = [];
  branchPerformance: BranchPerformance[] = [];

  currentDate = new Date();

  constructor(private supabaseService: SupabaseService) {}

  ngOnInit(): void {
    this.loadDashboard();
  }

  async loadDashboard(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      const supabase = this.supabaseService.client;

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const [
        bookingsResult,
        todayResult,
        clientsResult,
        branchesResult,
        therapistsResult,
        recentResult,
        branchesDataResult
      ] = await Promise.all([

        supabase
          .from('bookings')
          .select('id', { count: 'exact', head: true }),

        supabase
          .from('bookings')
          .select('id', { count: 'exact', head: true })
          .gte('start_at', startOfDay.toISOString())
          .lte('start_at', endOfDay.toISOString()),

        supabase
          .from('clients')
          .select('id', { count: 'exact', head: true }),

        supabase
          .from('branches')
          .select('id', { count: 'exact', head: true }),

        supabase
          .from('therapists')
          .select('id', { count: 'exact', head: true }),

        supabase
          .from('bookings')
          .select('id, start_at, status, branch_id')
          .order('start_at', { ascending: false })
          .limit(7),

        supabase
          .from('branches')
          .select('id, name')
          .order('name', { ascending: true })
      ]);

      const results = [
        bookingsResult,
        todayResult,
        clientsResult,
        branchesResult,
        therapistsResult,
        recentResult,
        branchesDataResult
      ];

      const failedResult = results.find(result => result.error);

      if (failedResult?.error) {
        throw failedResult.error;
      }

      this.stats = {
        totalBookings: bookingsResult.count ?? 0,
        todayBookings: todayResult.count ?? 0,
        totalClients: clientsResult.count ?? 0,
        totalBranches: branchesResult.count ?? 0,
        totalTherapists: therapistsResult.count ?? 0
      };

      const branches = branchesDataResult.data ?? [];

      const branchMap = new Map<string, string>(
        branches.map(branch => [branch.id, branch.name])
      );

      this.recentBookings = (recentResult.data ?? []).map(booking => ({
        ...booking,
        branch_name: booking.branch_id
          ? branchMap.get(booking.branch_id) ?? 'Unknown branch'
          : 'Not assigned'
      }));

      await this.loadBranchPerformance(branches);

    } catch (error: any) {
      console.error('Dashboard loading error:', error);

      this.errorMessage =
        error?.message || 'Unable to load dashboard data.';
    } finally {
      this.loading = false;
    }
  }

  async loadBranchPerformance(
    branches: { id: string; name: string }[]
  ): Promise<void> {
    const supabase = this.supabaseService.client;

    const performance = await Promise.all(
      branches.map(async branch => {
        const { count, error } = await supabase
          .from('bookings')
          .select('id', { count: 'exact', head: true })
          .eq('branch_id', branch.id);

        if (error) {
          throw error;
        }

        return {
          id: branch.id,
          name: branch.name,
          bookingCount: count ?? 0
        };
      })
    );

    this.branchPerformance = performance.sort(
      (a, b) => b.bookingCount - a.bookingCount
    );
  }

  get maxBranchBookings(): number {
    return Math.max(
      1,
      ...this.branchPerformance.map(branch => branch.bookingCount)
    );
  }

  getBranchBarWidth(count: number): number {
    return (count / this.maxBranchBookings) * 100;
  }

  getStatusSeverity(
    status: string
  ): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
    switch (status?.toLowerCase()) {
      case 'confirmed':
        return 'success';

      case 'completed':
        return 'info';

      case 'pending':
        return 'warning';

      case 'cancelled':
      case 'expired':
        return 'danger';

      default:
        return 'secondary';
    }
  }

  getBookingReference(id: string): string {
    return id.substring(0, 8).toUpperCase();
  }
}
