
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { SupabaseService } from '../../core/services/supabase.service';

import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { CalendarModule } from 'primeng/calendar';
import { MessageService } from 'primeng/api';
import { TooltipModule } from 'primeng/tooltip';

interface Client {
  id: string;
  full_name: string;
  phone: string;
  is_active: boolean;
}

interface Membership {
  id: string;
  client_id: string;
  membership_name: string;
  status: 'active' | 'expired' | 'cancelled';
  starts_at: string;
  ends_at: string | null;
  created_at: string;
  client?: Client;
}

@Component({
  selector: 'app-memberships',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TooltipModule,
    ReactiveFormsModule,
    TableModule,
    DialogModule,
    InputTextModule,
    DropdownModule,
    ButtonModule,
    TagModule,
    ToastModule,
    CalendarModule,
    TooltipModule
  ],
  providers: [MessageService],
  templateUrl: './memberships.component.html',
  styleUrl: './memberships.component.scss'
})
export class MembershipsComponent implements OnInit {

  memberships: Membership[] = [];
  filteredMemberships: Membership[] = [];
  clients: Client[] = [];

  loading = false;
  saving = false;

  searchTerm = '';
  statusFilter: string | null = null;

  dialogVisible = false;
  editing = false;
  selectedMembership: Membership | null = null;

  membershipForm!: FormGroup;

  statusOptions = [
    { label: 'All Status', value: null },
    { label: 'Active', value: 'active' },
    { label: 'Expired', value: 'expired' },
    { label: 'Cancelled', value: 'cancelled' }
  ];

  formStatusOptions = [
    { label: 'Active', value: 'active' },
    { label: 'Expired', value: 'expired' },
    { label: 'Cancelled', value: 'cancelled' }
  ];

  clientOptions: { label: string; value: string }[] = [];

  constructor(
    private supabase: SupabaseService,
    private fb: FormBuilder,
    private messageService: MessageService
  ) {
    this.createForm();
  }

  ngOnInit(): void {
    this.loadClients();
    this.loadMemberships();
  }

  createForm(): void {
    this.membershipForm = this.fb.group({
      client_id: [null, Validators.required],
      membership_name: ['', [
        Validators.required,
        Validators.maxLength(100)
      ]],
      status: ['active', Validators.required],
      starts_at: [new Date(), Validators.required],
      ends_at: [null]
    });
  }

  async loadClients(): Promise<void> {
    const { data, error } = await this.supabase.client
      .from('clients')
      .select('id, full_name, phone, is_active')
      .eq('is_active', true)
      .order('full_name');

    if (error) {
      this.showError(error.message);
      return;
    }

    this.clients = data || [];

    this.clientOptions = this.clients.map(client => ({
      label: `${client.full_name} (${client.phone})`,
      value: client.id
    }));
  }

  async loadMemberships(): Promise<void> {
    this.loading = true;

    const { data, error } = await this.supabase.client
      .from('client_memberships')
      .select(`
        id,
        client_id,
        membership_name,
        status,
        starts_at,
        ends_at,
        created_at,
        client:clients!client_memberships_client_id_fkey(
          id,
          full_name,
          phone,
          is_active
        )
      `)
      .order('created_at', { ascending: false });

    this.loading = false;

    if (error) {
      this.showError(error.message);
      return;
    }

    this.memberships = (data || []) as unknown as Membership[];
    this.applyFilters();
  }

  applyFilters(): void {
    const term = this.searchTerm.trim().toLowerCase();

    this.filteredMemberships = this.memberships.filter(membership => {
      const client = membership.client;

      const matchesSearch =
        !term ||
        membership.membership_name.toLowerCase().includes(term) ||
        (client?.full_name || '').toLowerCase().includes(term) ||
        (client?.phone || '').toLowerCase().includes(term);

      const matchesStatus =
        this.statusFilter === null ||
        membership.status === this.statusFilter;

      return matchesSearch && matchesStatus;
    });
  }

  openCreate(): void {
    this.editing = false;
    this.selectedMembership = null;

    this.membershipForm.reset({
      client_id: null,
      membership_name: '',
      status: 'active',
      starts_at: new Date(),
      ends_at: null
    });

    this.dialogVisible = true;
  }

  openEdit(membership: Membership): void {
    this.editing = true;
    this.selectedMembership = membership;

    this.membershipForm.patchValue({
      client_id: membership.client_id,
      membership_name: membership.membership_name,
      status: membership.status,
      starts_at: this.parseDate(membership.starts_at),
      ends_at: membership.ends_at
        ? this.parseDate(membership.ends_at)
        : null
    });

    // Keep the existing client selectable even if inactive.
    const client = membership.client;

    if (
      client &&
      !this.clientOptions.some(option => option.value === client.id)
    ) {
      this.clientOptions = [
        {
          label: `${client.full_name} (${client.phone}) - Inactive`,
          value: client.id
        },
        ...this.clientOptions
      ];
    }

    this.dialogVisible = true;
  }

  async saveMembership(): Promise<void> {
    if (this.membershipForm.invalid) {
      this.membershipForm.markAllAsTouched();
      return;
    }

    const value = this.membershipForm.getRawValue();

    const startDate = this.toDateString(value.starts_at);
    const endDate = value.ends_at
      ? this.toDateString(value.ends_at)
      : null;

    if (endDate && endDate < startDate) {
      this.showError('End date cannot be earlier than start date.');
      return;
    }

    const payload = {
      client_id: value.client_id,
      membership_name: value.membership_name.trim(),
      status: value.status,
      starts_at: startDate,
      ends_at: endDate
    };

    this.saving = true;

    const query = this.editing && this.selectedMembership
      ? this.supabase.client
          .from('client_memberships')
          .update(payload)
          .eq('id', this.selectedMembership.id)
      : this.supabase.client
          .from('client_memberships')
          .insert(payload);

    const { error } = await query;

    this.saving = false;

    if (error) {
      this.showError(error.message);
      return;
    }

    this.messageService.add({
      severity: 'success',
      summary: 'Success',
      detail: this.editing
        ? 'Membership updated successfully.'
        : 'Membership created successfully.'
    });

    this.dialogVisible = false;
    await this.loadMemberships();
  }

  async updateStatus(
    membership: Membership,
    status: 'active' | 'expired' | 'cancelled'
  ): Promise<void> {
    const { error } = await this.supabase.client
      .from('client_memberships')
      .update({ status })
      .eq('id', membership.id);

    if (error) {
      this.showError(error.message);
      return;
    }

    this.messageService.add({
      severity: 'success',
      summary: 'Status Updated',
      detail: `Membership marked as ${status}.`
    });

    await this.loadMemberships();
  }

  toDateString(value: Date): string {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  parseDate(value: string): Date {
    return new Date(`${value.substring(0, 10)}T00:00:00`);
  }

  formatDate(value: string | null): string {
    if (!value) return 'No expiry';

    return this.parseDate(value).toLocaleDateString();
  }

  getStatusSeverity(
    status: string
  ): 'success' | 'danger' | 'warning' {
    switch (status) {
      case 'active':
        return 'success';
      case 'expired':
        return 'warning';
      default:
        return 'danger';
    }
  }

  get activeCount(): number {
    return this.memberships.filter(m => m.status === 'active').length;
  }

  get expiredCount(): number {
    return this.memberships.filter(m => m.status === 'expired').length;
  }

  get cancelledCount(): number {
    return this.memberships.filter(m => m.status === 'cancelled').length;
  }

  showError(detail: string): void {
    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail
    });
  }
}
