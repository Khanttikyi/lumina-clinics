
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';

interface Treatment {
  id: string;
  name: string;
  code: string;
  description: string | null;
  duration_minutes: number;
  price: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

@Component({
  selector: 'app-treatments',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TableModule,
    TagModule,
    ToastModule,
    TooltipModule
  ],
  providers: [MessageService],
  templateUrl: './treatments.component.html',
  styleUrl: './treatments.component.scss'
})
export class TreatmentsComponent implements OnInit {
  treatments: Treatment[] = [];
  filteredTreatments: Treatment[] = [];

  treatmentForm!: FormGroup;

  loading = false;
  saving = false;

  dialogVisible = false;
  editingTreatment: Treatment | null = null;

  searchTerm = '';
  statusFilter = 'all';

  deleteDialogVisible = false;
  treatmentToDelete: Treatment | null = null;
  deleting = false;

  message = '';
  messageType: 'success' | 'error' = 'success';

  readonly durationOptions = [
    { label: '30 minutes', value: 30 },
    { label: '60 minutes', value: 60 },
    { label: '90 minutes', value: 90 }
  ];

  constructor(
    private fb: FormBuilder,
    private supabaseService: SupabaseService
  ) {
    this.initializeForm();
  }

  ngOnInit(): void {
    this.loadTreatments();
  }

  private initializeForm(): void {
    this.treatmentForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      code: ['', [
        Validators.required,
        Validators.maxLength(30),
        Validators.pattern(/^[A-Za-z0-9_-]+$/)
      ]],
      description: ['', Validators.maxLength(500)],
      duration_minutes: [60, Validators.required],
      price: [0, [
        Validators.required,
        Validators.min(0),
        Validators.max(999999999)
      ]],
      is_active: [true]
    });
  }

  async loadTreatments(): Promise<void> {
    this.loading = true;
    this.message = '';

    try {
      const { data, error } = await this.supabaseService.client
        .from('treatments')
        .select('*')
        .order('name', { ascending: true });

      if (error) {
        throw error;
      }

      this.treatments = (data || []) as Treatment[];
      this.applyFilters();
    } catch (error: any) {
      this.showMessage(
        error?.message || 'Unable to load treatments.',
        'error'
      );
    } finally {
      this.loading = false;
    }
  }

  applyFilters(): void {
    const search = this.searchTerm.trim().toLowerCase();

    this.filteredTreatments = this.treatments.filter((treatment) => {
      const matchesSearch =
        !search ||
        treatment.name.toLowerCase().includes(search) ||
        treatment.code.toLowerCase().includes(search) ||
        (treatment.description || '').toLowerCase().includes(search);

      const matchesStatus =
        this.statusFilter === 'all' ||
        (this.statusFilter === 'active' && treatment.is_active) ||
        (this.statusFilter === 'inactive' && !treatment.is_active);

      return matchesSearch && matchesStatus;
    });
  }

  openCreateDialog(): void {
    this.editingTreatment = null;
    this.treatmentForm.reset({
      name: '',
      code: '',
      description: '',
      duration_minutes: 60,
      price: 0,
      is_active: true
    });

    this.dialogVisible = true;
  }

  openEditDialog(treatment: Treatment): void {
    this.editingTreatment = treatment;

    this.treatmentForm.reset({
      name: treatment.name,
      code: treatment.code,
      description: treatment.description || '',
      duration_minutes: treatment.duration_minutes,
      price: treatment.price,
      is_active: treatment.is_active
    });

    this.dialogVisible = true;
  }

  closeDialog(): void {
    if (this.saving) {
      return;
    }

    this.dialogVisible = false;
    this.editingTreatment = null;
    this.treatmentForm.reset();
  }

  async saveTreatment(): Promise<void> {
    if (this.treatmentForm.invalid || this.saving) {
      this.treatmentForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.message = '';

    const formValue = this.treatmentForm.getRawValue();

    const payload = {
      name: String(formValue.name).trim(),
      code: String(formValue.code).trim().toUpperCase(),
      description: String(formValue.description || '').trim() || null,
      duration_minutes: Number(formValue.duration_minutes),
      price: Number(formValue.price),
      is_active: Boolean(formValue.is_active),
      updated_at: new Date().toISOString()
    };

    try {
      let error: any = null;

      if (this.editingTreatment) {
        const result = await this.supabaseService.client
          .from('treatments')
          .update(payload)
          .eq('id', this.editingTreatment.id);

        error = result.error;
      } else {
        const result = await this.supabaseService.client
          .from('treatments')
          .insert(payload);

        error = result.error;
      }

      if (error) {
        throw error;
      }

      this.dialogVisible = false;
      this.editingTreatment = null;

      this.showMessage(
        this.editingTreatment
          ? 'Treatment updated successfully.'
          : 'Treatment created successfully.',
        'success'
      );

      await this.loadTreatments();
    } catch (error: any) {
      this.showMessage(
        error?.message || 'Unable to save treatment.',
        'error'
      );
    } finally {
      this.saving = false;
    }
  }

  async toggleStatus(treatment: Treatment): Promise<void> {
    const newStatus = !treatment.is_active;

    try {
      const { error } = await this.supabaseService.client
        .from('treatments')
        .update({
          is_active: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', treatment.id);

      if (error) {
        throw error;
      }

      this.showMessage(
        newStatus
          ? 'Treatment activated successfully.'
          : 'Treatment deactivated successfully.',
        'success'
      );

      await this.loadTreatments();
    } catch (error: any) {
      this.showMessage(
        error?.message || 'Unable to update treatment status.',
        'error'
      );
    }
  }

  confirmDelete(treatment: Treatment): void {
    this.treatmentToDelete = treatment;
    this.deleteDialogVisible = true;
  }

  closeDeleteDialog(): void {
    if (this.deleting) {
      return;
    }

    this.deleteDialogVisible = false;
    this.treatmentToDelete = null;
  }

  async deleteTreatment(): Promise<void> {
    if (!this.treatmentToDelete || this.deleting) {
      return;
    }

    this.deleting = true;

    try {
      const { error } = await this.supabaseService.client
        .from('treatments')
        .delete()
        .eq('id', this.treatmentToDelete.id);

      if (error) {
        throw error;
      }

      this.deleteDialogVisible = false;
      this.treatmentToDelete = null;

      this.showMessage('Treatment deleted successfully.', 'success');
      await this.loadTreatments();
    } catch (error: any) {
      this.showMessage(
        error?.message ||
          'Unable to delete this treatment. It may be linked to existing bookings or branches.',
        'error'
      );
    } finally {
      this.deleting = false;
    }
  }

  get totalTreatments(): number {
    return this.treatments.length;
  }

  get activeTreatments(): number {
    return this.treatments.filter(t => t.is_active).length;
  }

  get inactiveTreatments(): number {
    return this.treatments.filter(t => !t.is_active).length;
  }

  get averagePrice(): number {
    if (!this.treatments.length) {
      return 0;
    }

    return this.treatments.reduce(
      (sum, treatment) => sum + Number(treatment.price || 0),
      0
    ) / this.treatments.length;
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 0
    }).format(Number(price || 0));
  }

  private showMessage(
    message: string,
    type: 'success' | 'error'
  ): void {
    this.message = message;
    this.messageType = type;
  }

  get nameControl() {
    return this.treatmentForm.get('name');
  }

  get codeControl() {
    return this.treatmentForm.get('code');
  }

  get priceControl() {
    return this.treatmentForm.get('price');
  }
}
