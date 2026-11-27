
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { SupabaseService } from '../../core/services/supabase.service';
import { MessageService } from 'primeng/api';

import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputSwitchModule } from 'primeng/inputswitch';
import { DropdownModule } from 'primeng/dropdown';
import { MultiSelectModule } from 'primeng/multiselect';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';

interface Therapist {
  id: string;
  profile_id: string | null;
  full_name: string;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
interface TherapistWorkingHour {
  id?: string;
  therapist_id: string;
  branch_id: string;
  weekday: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
}

interface WorkingHourForm {
  weekday: number;
  dayName: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
}

interface Branch {
  id: string;
  name: string;
  code: string;
  is_active: boolean;
}

interface Treatment {
  id: string;
  name: string;
  code: string;
  duration_minutes: number;
  is_active: boolean;
}

interface BranchAssignment {
  id: string;
  therapist_id: string;
  branch_id: string;
  buffer_minutes: number;
  is_active: boolean;
}

interface TherapistTreatment {
  id: string;
  therapist_id: string;
  treatment_id: string;
}

@Component({
  selector: 'app-therapists',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    DialogModule,
    InputTextModule,
    InputNumberModule,
    InputSwitchModule,
    DropdownModule,
    MultiSelectModule,
    ButtonModule,
    TagModule,
    ToastModule,
    TooltipModule
  ],
  providers: [MessageService],
  templateUrl: './therapists.component.html',
  styleUrl: './therapists.component.scss'
})
export class TherapistsComponent implements OnInit {
  therapists: Therapist[] = [];
  branches: Branch[] = [];
  treatments: Treatment[] = [];
  branchAssignments: BranchAssignment[] = [];
  therapistTreatments: TherapistTreatment[] = [];

  loading = false;
  saving = false;

  searchTerm = '';
  statusFilter: boolean | null = null;

  therapistDialogVisible = false;
  assignmentDialogVisible = false;
  treatmentDialogVisible = false;

  isEditing = false;
  selectedTherapist: Therapist | null = null;

  therapistForm = {
    full_name: '',
    phone: '',
    email: '',
    is_active: true
  };

  selectedBranchId: string | null = null;
  bufferMinutes = 0;

  selectedTreatmentIds: string[] = [];

  statusOptions = [
    { label: 'All Status', value: null },
    { label: 'Active', value: true },
    { label: 'Inactive', value: false }
  ];
  workingHoursDialogVisible = false;
  workingHoursLoading = false;
  workingHoursSaving = false;

  readonly weekdays = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday'
  ];
  selectedScheduleBranchId: string | null = null;

  workingHours: WorkingHourForm[] = this.getEmptyWorkingHours();


  constructor(
    private supabaseService: SupabaseService,
    private messageService: MessageService
  ) { }

  ngOnInit(): void {
    this.loadData();
  }

  get filteredTherapists(): Therapist[] {
    const search = this.searchTerm.trim().toLowerCase();

    return this.therapists.filter((therapist) => {
      const matchesSearch =
        !search ||
        therapist.full_name.toLowerCase().includes(search) ||
        (therapist.phone || '').toLowerCase().includes(search) ||
        (therapist.email || '').toLowerCase().includes(search);

      const matchesStatus =
        this.statusFilter === null ||
        therapist.is_active === this.statusFilter;

      return matchesSearch && matchesStatus;
    });
  }

  get activeTherapistCount(): number {
    return this.therapists.filter(t => t.is_active).length;
  }

  get inactiveTherapistCount(): number {
    return this.therapists.filter(t => !t.is_active).length;
  }

  async loadData(): Promise<void> {
    this.loading = true;

    try {
      const client = this.supabaseService.client;

      const [
        therapistResult,
        branchResult,
        treatmentResult,
        assignmentResult,
        therapistTreatmentResult
      ] = await Promise.all([
        client.from('therapists')
          .select('*')
          .order('full_name', { ascending: true }),

        client.from('branches')
          .select('id, name, code, is_active')
          .order('name', { ascending: true }),

        client.from('treatments')
          .select('id, name, code, duration_minutes, is_active')
          .order('name', { ascending: true }),

        client.from('therapist_branch_assignments')
          .select('*'),

        client.from('therapist_treatments')
          .select('*')
      ]);

      if (therapistResult.error) throw therapistResult.error;
      if (branchResult.error) throw branchResult.error;
      if (treatmentResult.error) throw treatmentResult.error;
      if (assignmentResult.error) throw assignmentResult.error;
      if (therapistTreatmentResult.error) throw therapistTreatmentResult.error;

      this.therapists = therapistResult.data || [];
      this.branches = branchResult.data || [];
      this.treatments = treatmentResult.data || [];
      this.branchAssignments = assignmentResult.data || [];
      this.therapistTreatments = therapistTreatmentResult.data || [];

    } catch (error: any) {
      console.error('Therapist loading error:', error);

      this.showMessage(
        'error',
        'Loading failed',
        error.message || 'Unable to load therapist information.'
      );
    } finally {
      this.loading = false;
    }
  }

  openCreateDialog(): void {
    this.isEditing = false;
    this.selectedTherapist = null;

    this.therapistForm = {
      full_name: '',
      phone: '',
      email: '',
      is_active: true
    };

    this.therapistDialogVisible = true;
  }

  openEditDialog(therapist: Therapist): void {
    this.isEditing = true;
    this.selectedTherapist = therapist;

    this.therapistForm = {
      full_name: therapist.full_name,
      phone: therapist.phone || '',
      email: therapist.email || '',
      is_active: therapist.is_active
    };

    this.therapistDialogVisible = true;
  }

  async saveTherapist(): Promise<void> {
    const fullName = this.therapistForm.full_name.trim();

    if (!fullName) {
      this.showMessage('warn', 'Required field', 'Please enter the therapist name.');
      return;
    }

    this.saving = true;

    try {
      const payload = {
        full_name: fullName,
        phone: this.therapistForm.phone.trim() || null,
        email: this.therapistForm.email.trim() || null,
        is_active: this.therapistForm.is_active
      };

      const client = this.supabaseService.client;

      if (this.isEditing && this.selectedTherapist) {
        const { error } = await client
          .from('therapists')
          .update(payload)
          .eq('id', this.selectedTherapist.id);

        if (error) throw error;

        this.showMessage('success', 'Updated', 'Therapist profile updated successfully.');
      } else {
        const { error } = await client
          .from('therapists')
          .insert(payload);

        if (error) throw error;

        this.showMessage('success', 'Created', 'New therapist added successfully.');
      }

      this.therapistDialogVisible = false;
      await this.loadData();

    } catch (error: any) {
      console.error('Therapist save error:', error);

      this.showMessage(
        'error',
        'Save failed',
        error.message || 'Unable to save therapist.'
      );
    } finally {
      this.saving = false;
    }
  }

  async toggleTherapistStatus(therapist: Therapist): Promise<void> {
    const newStatus = !therapist.is_active;

    try {
      const { error } = await this.supabaseService.client
        .from('therapists')
        .update({ is_active: newStatus })
        .eq('id', therapist.id);

      if (error) throw error;

      this.showMessage(
        'success',
        'Status updated',
        `${therapist.full_name} has been ${newStatus ? 'activated' : 'deactivated'}.`
      );

      await this.loadData();

    } catch (error: any) {
      this.showMessage(
        'error',
        'Update failed',
        error.message || 'Unable to update therapist status.'
      );
    }
  }

  openAssignmentDialog(therapist: Therapist): void {
    this.selectedTherapist = therapist;
    this.selectedBranchId = null;
    this.bufferMinutes = 0;
    this.assignmentDialogVisible = true;
  }

  get selectedTherapistAssignments(): BranchAssignment[] {
    if (!this.selectedTherapist) return [];

    return this.branchAssignments.filter(
      assignment => assignment.therapist_id === this.selectedTherapist?.id
    );
  }

  get availableBranches(): Branch[] {
    const assignedIds = this.selectedTherapistAssignments.map(
      assignment => assignment.branch_id
    );

    return this.branches.filter(
      branch => branch.is_active && !assignedIds.includes(branch.id)
    );
  }

  getBranchName(branchId: string): string {
    return this.branches.find(b => b.id === branchId)?.name || 'Unknown branch';
  }

  async addBranchAssignment(): Promise<void> {
    if (!this.selectedTherapist || !this.selectedBranchId) {
      this.showMessage('warn', 'Select a branch', 'Please choose a branch first.');
      return;
    }

    if (this.bufferMinutes < 0) {
      this.showMessage('warn', 'Invalid buffer', 'Buffer minutes cannot be negative.');
      return;
    }

    try {
      const { error } = await this.supabaseService.client
        .from('therapist_branch_assignments')
        .insert({
          therapist_id: this.selectedTherapist.id,
          branch_id: this.selectedBranchId,
          buffer_minutes: this.bufferMinutes,
          is_active: true
        });

      if (error) throw error;

      this.selectedBranchId = null;
      this.bufferMinutes = 0;

      this.showMessage('success', 'Branch assigned', 'Branch assignment added successfully.');

      await this.loadData();

    } catch (error: any) {
      this.showMessage(
        'error',
        'Assignment failed',
        error.message || 'Unable to assign branch.'
      );
    }
  }

  async toggleBranchAssignment(assignment: BranchAssignment): Promise<void> {
    const newStatus = !assignment.is_active;

    try {
      const { error } = await this.supabaseService.client
        .from('therapist_branch_assignments')
        .update({ is_active: newStatus })
        .eq('id', assignment.id);

      if (error) throw error;

      this.showMessage(
        'success',
        'Assignment updated',
        `Branch assignment ${newStatus ? 'activated' : 'deactivated'}.`
      );

      await this.loadData();

    } catch (error: any) {
      this.showMessage(
        'error',
        'Update failed',
        error.message || 'Unable to update branch assignment.'
      );
    }
  }

  openTreatmentDialog(therapist: Therapist): void {
    this.selectedTherapist = therapist;

    this.selectedTreatmentIds = this.therapistTreatments
      .filter(item => item.therapist_id === therapist.id)
      .map(item => item.treatment_id);

    this.treatmentDialogVisible = true;
  }

  get treatmentOptions(): { label: string; value: string }[] {
    return this.treatments
      .filter(treatment => treatment.is_active)
      .map(treatment => ({
        label: `${treatment.name} (${treatment.duration_minutes} min)`,
        value: treatment.id
      }));
  }

  getTherapistTreatmentNames(therapistId: string): string[] {
    const treatmentIds = this.therapistTreatments
      .filter(item => item.therapist_id === therapistId)
      .map(item => item.treatment_id);

    return this.treatments
      .filter(treatment => treatmentIds.includes(treatment.id))
      .map(treatment => treatment.name);
  }

  getTherapistBranchNames(therapistId: string): string[] {
    const branchIds = this.branchAssignments
      .filter(item => item.therapist_id === therapistId && item.is_active)
      .map(item => item.branch_id);

    return this.branches
      .filter(branch => branchIds.includes(branch.id))
      .map(branch => branch.name);
  }

  async saveTreatments(): Promise<void> {
    if (!this.selectedTherapist) return;

    this.saving = true;

    try {
      const therapistId = this.selectedTherapist.id;

      const currentItems = this.therapistTreatments.filter(
        item => item.therapist_id === therapistId
      );

      const currentIds = currentItems.map(item => item.treatment_id);
      const selectedIds = this.selectedTreatmentIds || [];

      const idsToAdd = selectedIds.filter(id => !currentIds.includes(id));
      const idsToRemove = currentItems
        .filter(item => !selectedIds.includes(item.treatment_id))
        .map(item => item.id);

      const client = this.supabaseService.client;

      if (idsToAdd.length > 0) {
        const { error } = await client
          .from('therapist_treatments')
          .insert(
            idsToAdd.map(treatmentId => ({
              therapist_id: therapistId,
              treatment_id: treatmentId
            }))
          );

        if (error) throw error;
      }

      if (idsToRemove.length > 0) {
        const { error } = await client
          .from('therapist_treatments')
          .delete()
          .in('id', idsToRemove);

        if (error) throw error;
      }

      this.showMessage('success', 'Qualifications saved', 'Treatment qualifications updated.');

      this.treatmentDialogVisible = false;
      await this.loadData();

    } catch (error: any) {
      console.error('Treatment assignment error:', error);

      this.showMessage(
        'error',
        'Save failed',
        error.message || 'Unable to save treatment qualifications.'
      );

      await this.loadData();
    } finally {
      this.saving = false;
    }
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
      life: 3500
    });
  }
  getEmptyWorkingHours(): WorkingHourForm[] {
    return this.weekdays.map((dayName, weekday) => ({
      weekday,
      dayName,
      starts_at: '09:00',
      ends_at: '18:00',
      is_active: false
    }));
  }
  
  get scheduleBranchOptions(): { label: string; value: string }[] {
    if (!this.selectedTherapist) return [];
  
    return this.branchAssignments
      .filter(
        assignment =>
          assignment.therapist_id === this.selectedTherapist!.id &&
          assignment.is_active
      )
      .map(assignment => ({
        label: this.getBranchName(assignment.branch_id),
        value: assignment.branch_id
      }));
  }
  
  async openWorkingHoursDialog(therapist: Therapist): Promise<void> {
    this.selectedTherapist = therapist;
    this.selectedScheduleBranchId = null;
    this.workingHours = this.getEmptyWorkingHours();
  
    this.workingHoursDialogVisible = true;
  
    const branchOptions = this.scheduleBranchOptions;
  
    if (branchOptions.length === 0) {
      this.showMessage(
        'warn',
        'No branch assigned',
        'Assign this therapist to an active branch first.'
      );
      return;
    }
  
    this.selectedScheduleBranchId = branchOptions[0].value;
  
    await this.loadWorkingHours();
  }
  
  async onScheduleBranchChange(): Promise<void> {
    await this.loadWorkingHours();
  }
  
  async loadWorkingHours(): Promise<void> {
    if (!this.selectedTherapist || !this.selectedScheduleBranchId) return;
  
    this.workingHoursLoading = true;
    this.workingHours = this.getEmptyWorkingHours();
  
    try {
      const { data, error } = await this.supabaseService.client
        .from('therapist_working_hours')
        .select('*')
        .eq('therapist_id', this.selectedTherapist.id)
        .eq('branch_id', this.selectedScheduleBranchId)
        .order('weekday');
  
      if (error) throw error;
  
      for (const record of (data || []) as TherapistWorkingHour[]) {
        const day = this.workingHours.find(
          item => item.weekday === record.weekday
        );
  
        if (day) {
          day.starts_at = record.starts_at.substring(0, 5);
          day.ends_at = record.ends_at.substring(0, 5);
          day.is_active = record.is_active;
        }
      }
    } catch (error: any) {
      console.error('Working hours loading error:', error);
  
      this.showMessage(
        'error',
        'Loading failed',
        error.message || 'Unable to load therapist working hours.'
      );
    } finally {
      this.workingHoursLoading = false;
    }
  }
  
  async saveWorkingHours(): Promise<void> {
    if (!this.selectedTherapist || !this.selectedScheduleBranchId) {
      this.showMessage(
        'warn',
        'Select a branch',
        'Please select a branch first.'
      );
      return;
    }
  
    const activeDays = this.workingHours.filter(day => day.is_active);
  
    for (const day of activeDays) {
      if (!day.starts_at || !day.ends_at) {
        this.showMessage(
          'warn',
          'Missing working hours',
          `Please enter both start and end times for ${day.dayName}.`
        );
        return;
      }
  
      if (day.starts_at >= day.ends_at) {
        this.showMessage(
          'warn',
          'Invalid working hours',
          `${day.dayName}: End time must be later than start time.`
        );
        return;
      }
    }
  
    this.workingHoursSaving = true;
  
    try {
      const client = this.supabaseService.client;
      const therapistId = this.selectedTherapist.id;
      const branchId = this.selectedScheduleBranchId;
  
      const activePayload = activeDays.map(day => ({
        therapist_id: therapistId,
        branch_id: branchId,
        weekday: day.weekday,
        starts_at: `${day.starts_at}:00`,
        ends_at: `${day.ends_at}:00`,
        is_active: true
      }));
  
      // Remove existing records for days marked unavailable.
      const inactiveDays = this.workingHours
        .filter(day => !day.is_active)
        .map(day => day.weekday);
  
      if (inactiveDays.length > 0) {
        const { error } = await client
          .from('therapist_working_hours')
          .delete()
          .eq('therapist_id', therapistId)
          .eq('branch_id', branchId)
          .in('weekday', inactiveDays);
  
        if (error) throw error;
      }
  
      // Insert or update the active working days.
      if (activePayload.length > 0) {
        const { error } = await client
          .from('therapist_working_hours')
          .upsert(activePayload, {
            onConflict: 'therapist_id,branch_id,weekday'
          });
  
        if (error) throw error;
      }
  
      this.showMessage(
        'success',
        'Schedule saved',
        'Therapist weekly working hours updated successfully.'
      );
  
      await this.loadWorkingHours();
  
    } catch (error: any) {
      console.error('Working hours save error:', error);
  
      this.showMessage(
        'error',
        'Save failed',
        error.message || 'Unable to save working hours.'
      );
    } finally {
      this.workingHoursSaving = false;
    }
  }
}
