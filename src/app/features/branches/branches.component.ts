
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { SupabaseService } from '../../core/services/supabase.service';

import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TooltipModule } from 'primeng/tooltip';

interface Branch {
  id: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  timezone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface BranchForm {
  name: string;
  code: string;
  address: string;
  phone: string;
  email: string;
  timezone: string;
  is_active: boolean;
}

interface BranchOpeningHour {
  id?: string;
  branch_id: string;
  weekday: number;
  opens_at: string | null;
  closes_at: string | null;
  is_closed: boolean;
}

interface OpeningHourForm {
  weekday: number;
  dayName: string;
  opens_at: string;
  closes_at: string;
  is_closed: boolean;
}

@Component({
  selector: 'app-branches',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TableModule,
    TagModule,
    ToastModule,
    TooltipModule
  ],
  providers: [MessageService],
  templateUrl: './branches.component.html',
  styleUrl: './branches.component.scss'
})
export class BranchesComponent implements OnInit {
  branches: Branch[] = [];

  loading = false;
  saving = false;
  deleting = false;

  searchTerm = '';
  statusFilter: 'all' | 'active' | 'inactive' = 'all';

  branchDialogVisible = false;
  deleteDialogVisible = false;

  isEditMode = false;
  selectedBranch: Branch | null = null;
  branchToDelete: Branch | null = null;

  form: BranchForm = this.getEmptyForm();

  // Opening hours
  openingHoursDialogVisible = false;
  openingHoursLoading = false;
  openingHoursSaving = false;

  selectedBranchForHours: Branch | null = null;

  openingHours: OpeningHourForm[] = this.getEmptyOpeningHours();

  constructor(
    private supabaseService: SupabaseService,
    private messageService: MessageService
  ) {}

  ngOnInit(): void {
    this.loadBranches();
  }

  private get supabase() {
    return this.supabaseService.client;
  }

  private getEmptyForm(): BranchForm {
    return {
      name: '',
      code: '',
      address: '',
      phone: '',
      email: '',
      timezone: 'Asia/Yangon',
      is_active: true
    };
  }

  private getEmptyOpeningHours(): OpeningHourForm[] {
    const days = [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday'
    ];

    return days.map((dayName, weekday) => ({
      weekday,
      dayName,
      opens_at: '',
      closes_at: '',
      is_closed: false
    }));
  }

  async loadBranches(): Promise<void> {
    this.loading = true;

    try {
      const { data, error } = await this.supabase
        .from('branches')
        .select('*')
        .order('name', { ascending: true });

      if (error) {
        throw error;
      }

      this.branches = (data ?? []) as Branch[];
    } catch (error: any) {
      this.showMessage(
        'error',
        'Unable to load branches',
        error.message || 'Please try again.'
      );
    } finally {
      this.loading = false;
    }
  }

  get filteredBranches(): Branch[] {
    let result = [...this.branches];

    if (this.statusFilter === 'active') {
      result = result.filter(branch => branch.is_active);
    } else if (this.statusFilter === 'inactive') {
      result = result.filter(branch => !branch.is_active);
    }

    const keyword = this.searchTerm.trim().toLowerCase();

    if (keyword) {
      result = result.filter(branch =>
        [
          branch.name,
          branch.code,
          branch.address,
          branch.phone,
          branch.email
        ].some(value => (value ?? '').toLowerCase().includes(keyword))
      );
    }

    return result;
  }

  get totalBranches(): number {
    return this.branches.length;
  }

  get activeBranches(): number {
    return this.branches.filter(branch => branch.is_active).length;
  }

  get inactiveBranches(): number {
    return this.branches.filter(branch => !branch.is_active).length;
  }

  openCreateDialog(): void {
    this.isEditMode = false;
    this.selectedBranch = null;
    this.form = this.getEmptyForm();
    this.branchDialogVisible = true;
  }

  openEditDialog(branch: Branch): void {
    this.isEditMode = true;
    this.selectedBranch = branch;

    this.form = {
      name: branch.name,
      code: branch.code,
      address: branch.address ?? '',
      phone: branch.phone ?? '',
      email: branch.email ?? '',
      timezone: branch.timezone || 'Asia/Yangon',
      is_active: branch.is_active
    };

    this.branchDialogVisible = true;
  }

  closeBranchDialog(): void {
    if (this.saving) {
      return;
    }

    this.branchDialogVisible = false;
    this.selectedBranch = null;
  }

  async saveBranch(): Promise<void> {
    if (!this.form.name.trim() || !this.form.code.trim()) {
      this.showMessage(
        'warn',
        'Required fields',
        'Please enter the branch name and branch code.'
      );
      return;
    }

    this.saving = true;

    const payload = {
      name: this.form.name.trim(),
      code: this.form.code.trim().toUpperCase(),
      address: this.form.address.trim() || null,
      phone: this.form.phone.trim() || null,
      email: this.form.email.trim() || null,
      timezone: this.form.timezone.trim() || 'Asia/Yangon',
      is_active: this.form.is_active
    };

    try {
      if (this.isEditMode && this.selectedBranch) {
        const { error } = await this.supabase
          .from('branches')
          .update(payload)
          .eq('id', this.selectedBranch.id);

        if (error) {
          throw error;
        }

        this.showMessage(
          'success',
          'Branch updated',
          `${payload.name} has been updated successfully.`
        );
      } else {
        const { error } = await this.supabase
          .from('branches')
          .insert(payload);

        if (error) {
          throw error;
        }

        this.showMessage(
          'success',
          'Branch created',
          `${payload.name} has been added successfully.`
        );
      }

      this.branchDialogVisible = false;
      this.selectedBranch = null;
      await this.loadBranches();
    } catch (error: any) {
      this.showMessage(
        'error',
        'Unable to save branch',
        error.message || 'Please check your information and try again.'
      );
    } finally {
      this.saving = false;
    }
  }

  async toggleBranchStatus(branch: Branch): Promise<void> {
    const nextStatus = !branch.is_active;
    const action = nextStatus ? 'reactivate' : 'deactivate';

    const confirmed = window.confirm(
      `Are you sure you want to ${action} "${branch.name}"?`
    );

    if (!confirmed) {
      return;
    }

    try {
      const { error } = await this.supabase
        .from('branches')
        .update({ is_active: nextStatus })
        .eq('id', branch.id);

      if (error) {
        throw error;
      }

      this.showMessage(
        'success',
        nextStatus ? 'Branch reactivated' : 'Branch deactivated',
        `${branch.name} has been ${nextStatus ? 'activated' : 'deactivated'}.`
      );

      await this.loadBranches();
    } catch (error: any) {
      this.showMessage(
        'error',
        'Unable to update branch',
        error.message || 'Please try again.'
      );
    }
  }

  openDeleteDialog(branch: Branch): void {
    if (branch.is_active) {
      this.showMessage(
        'warn',
        'Deactivate branch first',
        'You must deactivate this branch before permanently deleting it.'
      );
      return;
    }

    this.branchToDelete = branch;
    this.deleteDialogVisible = true;
  }

  closeDeleteDialog(): void {
    if (this.deleting) {
      return;
    }

    this.deleteDialogVisible = false;
    this.branchToDelete = null;
  }

  private async getBranchDependencies(branchId: string): Promise<string[]> {
    const checks = [
      { table: 'bookings', label: 'bookings' },
      { table: 'rooms', label: 'rooms' },
      { table: 'branch_treatments', label: 'branch treatment configurations' },
      { table: 'branch_opening_hours', label: 'opening hour records' },
      { table: 'therapist_branch_assignments', label: 'therapist assignments' },
      { table: 'user_branch_access', label: 'staff access records' }
    ];

    const dependencies: string[] = [];

    for (const check of checks) {
      const { count, error } = await this.supabase
        .from(check.table)
        .select('branch_id', { count: 'exact', head: true })
        .eq('branch_id', branchId);

      if (error) {
        throw new Error(
          `Could not check ${check.label}: ${error.message}`
        );
      }

      if ((count ?? 0) > 0) {
        dependencies.push(`${count} ${check.label}`);
      }
    }

    return dependencies;
  }

  async deleteBranch(): Promise<void> {
    if (!this.branchToDelete) {
      return;
    }

    this.deleting = true;

    const branch = this.branchToDelete;

    try {
      const dependencies = await this.getBranchDependencies(branch.id);

      if (dependencies.length > 0) {
        this.showMessage(
          'warn',
          'Branch cannot be deleted',
          `This branch still has related records: ${dependencies.join(', ')}. Deactivate it instead.`
        );

        this.deleteDialogVisible = false;
        this.branchToDelete = null;
        return;
      }

      const { error } = await this.supabase
        .from('branches')
        .delete()
        .eq('id', branch.id);

      if (error) {
        throw error;
      }

      this.showMessage(
        'success',
        'Branch deleted',
        `${branch.name} has been permanently deleted.`
      );

      this.deleteDialogVisible = false;
      this.branchToDelete = null;

      await this.loadBranches();
    } catch (error: any) {
      this.showMessage(
        'error',
        'Unable to delete branch',
        error.message || 'The branch could not be deleted.'
      );
    } finally {
      this.deleting = false;
    }
  }

  // ==========================================
  // BRANCH OPENING HOURS
  // ==========================================

  async openOpeningHoursDialog(branch: Branch): Promise<void> {
    this.selectedBranchForHours = branch;
    this.openingHoursDialogVisible = true;
    this.openingHoursLoading = true;

    try {
      const { data, error } = await this.supabase
        .from('branch_opening_hours')
        .select('*')
        .eq('branch_id', branch.id)
        .order('weekday');

      if (error) {
        throw error;
      }

      const records = (data ?? []) as BranchOpeningHour[];

      this.openingHours = this.getEmptyOpeningHours().map(day => {
        const record = records.find(
          item => item.weekday === day.weekday
        );

        if (!record) {
          return day;
        }

        return {
          ...day,
          opens_at: record.opens_at
            ? record.opens_at.substring(0, 5)
            : '',
          closes_at: record.closes_at
            ? record.closes_at.substring(0, 5)
            : '',
          is_closed: record.is_closed
        };
      });
    } catch (error: any) {
      this.showMessage(
        'error',
        'Unable to load opening hours',
        error.message || 'Please try again.'
      );
    } finally {
      this.openingHoursLoading = false;
    }
  }

  closeOpeningHoursDialog(): void {
    if (this.openingHoursSaving) {
      return;
    }

    this.openingHoursDialogVisible = false;
    this.selectedBranchForHours = null;
  }

  onOpeningDayClosedChange(day: OpeningHourForm): void {
    if (day.is_closed) {
      day.opens_at = '';
      day.closes_at = '';
    }
  }

  async saveOpeningHours(): Promise<void> {
    if (!this.selectedBranchForHours) {
      return;
    }

    for (const day of this.openingHours) {
      if (day.is_closed) {
        continue;
      }

      if (!day.opens_at || !day.closes_at) {
        this.showMessage(
          'warn',
          'Missing opening hours',
          `Please enter opening and closing times for ${day.dayName}, or mark it as closed.`
        );
        return;
      }

      if (day.opens_at >= day.closes_at) {
        this.showMessage(
          'warn',
          'Invalid opening hours',
          `Closing time must be later than opening time on ${day.dayName}.`
        );
        return;
      }
    }

    this.openingHoursSaving = true;

    const payload = this.openingHours.map(day => ({
      branch_id: this.selectedBranchForHours!.id,
      weekday: day.weekday,
      opens_at: day.is_closed ? null : `${day.opens_at}:00`,
      closes_at: day.is_closed ? null : `${day.closes_at}:00`,
      is_closed: day.is_closed
    }));

    try {
      const { error } = await this.supabase
        .from('branch_opening_hours')
        .upsert(payload, {
          onConflict: 'branch_id,weekday'
        });

      if (error) {
        throw error;
      }

      this.showMessage(
        'success',
        'Opening hours saved',
        `Opening hours for ${this.selectedBranchForHours.name} have been updated.`
      );

      this.openingHoursDialogVisible = false;
      this.selectedBranchForHours = null;
    } catch (error: any) {
      this.showMessage(
        'error',
        'Unable to save opening hours',
        error.message || 'Please try again.'
      );
    } finally {
      this.openingHoursSaving = false;
    }
  }

  getStatusSeverity(active: boolean): 'success' | 'danger' {
    return active ? 'success' : 'danger';
  }

  private showMessage(
    severity: 'success' | 'info' | 'warn' | 'error',
    summary: string,
    detail: string
  ): void {
    this.messageService.add({
      severity,
      summary,
      detail,
      life: 4000
    });
  }
}
