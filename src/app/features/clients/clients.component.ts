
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
import { InputTextareaModule } from 'primeng/inputtextarea';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { InputSwitchModule } from 'primeng/inputswitch';
import { CalendarModule } from 'primeng/calendar';
import { TabViewModule } from 'primeng/tabview';
import { MessageService } from 'primeng/api';
import { TooltipModule } from 'primeng/tooltip';

interface Client {
  id: string;
  full_name: string;
  email: string | null;
  phone: string;
  date_of_birth: string | null;
  preferred_therapist_id: string | null;
  requires_preferred_therapist: boolean;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  preferred_therapist?: { full_name: string } | null;
}

interface Therapist {
  id: string;
  full_name: string;
  is_active: boolean;
}

interface Booking {
  id: string;
  booking_number: string;
  start_at: string;
  end_at: string;
  status: string;
  treatment_price: number;
  branch?: { name: string } | null;
  treatment?: { name: string } | null;
  therapist?: { full_name: string } | null;
}

interface Membership {
  id: string;
  membership_name: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
}

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TooltipModule,
    ReactiveFormsModule,
    TableModule,
    DialogModule,
    InputTextModule,
    InputTextareaModule,
    DropdownModule,
    ButtonModule,
    TagModule,
    ToastModule,
    InputSwitchModule,
    CalendarModule,
    TabViewModule
  ],
  providers: [MessageService],
  templateUrl: './clients.component.html',
  styleUrl: './clients.component.scss'
})
export class ClientsComponent implements OnInit {

  clients: Client[] = [];
  filteredClients: Client[] = [];
  therapists: Therapist[] = [];

  bookings: Booking[] = [];
  memberships: Membership[] = [];

  loading = false;
  saving = false;

  searchTerm = '';
  statusFilter: boolean | null = null;

  dialogVisible = false;
  detailsVisible = false;
  editing = false;

  selectedClient: Client | null = null;

  clientForm!: FormGroup;

  statusOptions = [
    { label: 'All Status', value: null },
    { label: 'Active', value: true },
    { label: 'Inactive', value: false }
  ];

  therapistOptions: { label: string; value: string | null }[] = [];

  constructor(
    private supabase: SupabaseService,
    private fb: FormBuilder,
    private messageService: MessageService
  ) {
    this.createForm();
  }

  ngOnInit(): void {
    this.loadClients();
    this.loadTherapists();
  }

  createForm(): void {
    this.clientForm = this.fb.group({
      full_name: ['', [Validators.required, Validators.maxLength(150)]],
      phone: ['', [Validators.required, Validators.maxLength(30)]],
      email: ['', [Validators.email, Validators.maxLength(150)]],
      date_of_birth: [null],
      preferred_therapist_id: [null],
      requires_preferred_therapist: [false],
      notes: [''],
      is_active: [true]
    });
  }

  async loadClients(): Promise<void> {
    this.loading = true;

    const { data, error } = await this.supabase.client
      .from('clients')
      .select(`
        id,
        full_name,
        email,
        phone,
        date_of_birth,
        preferred_therapist_id,
        requires_preferred_therapist,
        notes,
        is_active,
        created_at,
        preferred_therapist:therapists!clients_preferred_therapist_id_fkey(full_name)
      `)
      .order('created_at', { ascending: false });

    this.loading = false;

    if (error) {
      this.showError(error.message);
      return;
    }

    this.clients = (data || []) as unknown as Client[];
    this.applyFilters();
  }

  async loadTherapists(): Promise<void> {
    const { data, error } = await this.supabase.client
      .from('therapists')
      .select('id, full_name, is_active')
      .eq('is_active', true)
      .order('full_name');

    if (error) {
      this.showError(error.message);
      return;
    }

    this.therapists = data || [];

    this.therapistOptions = [
      { label: 'No preferred therapist', value: null },
      ...this.therapists.map(t => ({
        label: t.full_name,
        value: t.id
      }))
    ];
  }

  applyFilters(): void {
    const term = this.searchTerm.trim().toLowerCase();

    this.filteredClients = this.clients.filter(client => {
      const matchesSearch =
        !term ||
        client.full_name.toLowerCase().includes(term) ||
        client.phone.toLowerCase().includes(term) ||
        (client.email || '').toLowerCase().includes(term);

      const matchesStatus =
        this.statusFilter === null ||
        client.is_active === this.statusFilter;

      return matchesSearch && matchesStatus;
    });
  }

  openCreate(): void {
    this.editing = false;
    this.selectedClient = null;

    this.clientForm.reset({
      full_name: '',
      phone: '',
      email: '',
      date_of_birth: null,
      preferred_therapist_id: null,
      requires_preferred_therapist: false,
      notes: '',
      is_active: true
    });

    this.dialogVisible = true;
  }

  openEdit(client: Client): void {
    this.editing = true;
    this.selectedClient = client;

    this.clientForm.patchValue({
      full_name: client.full_name,
      phone: client.phone,
      email: client.email || '',
      date_of_birth: client.date_of_birth
        ? new Date(`${client.date_of_birth}T00:00:00`)
        : null,
      preferred_therapist_id: client.preferred_therapist_id,
      requires_preferred_therapist: client.requires_preferred_therapist,
      notes: client.notes || '',
      is_active: client.is_active
    });

    this.dialogVisible = true;
  }

  async saveClient(): Promise<void> {
    if (this.clientForm.invalid) {
      this.clientForm.markAllAsTouched();
      return;
    }

    const value = this.clientForm.getRawValue();

    const payload = {
      full_name: value.full_name.trim(),
      phone: value.phone.trim(),
      email: value.email?.trim() || null,
      date_of_birth: value.date_of_birth
        ? this.toDateString(value.date_of_birth)
        : null,
      preferred_therapist_id: value.preferred_therapist_id || null,
      requires_preferred_therapist:
        !!value.requires_preferred_therapist,
      notes: value.notes?.trim() || null,
      is_active: !!value.is_active
    };

    this.saving = true;

    const query = this.editing && this.selectedClient
      ? this.supabase.client
          .from('clients')
          .update(payload)
          .eq('id', this.selectedClient.id)
      : this.supabase.client
          .from('clients')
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
        ? 'Client updated successfully.'
        : 'Client created successfully.'
    });

    this.dialogVisible = false;
    await this.loadClients();
  }

  async openDetails(client: Client): Promise<void> {
    this.selectedClient = client;
    this.detailsVisible = true;

    this.bookings = [];
    this.memberships = [];

    await Promise.all([
      this.loadClientBookings(client.id),
      this.loadClientMemberships(client.id)
    ]);
  }

  async loadClientBookings(clientId: string): Promise<void> {
    const { data, error } = await this.supabase.client
      .from('bookings')
      .select(`
        id,
        booking_number,
        start_at,
        end_at,
        status,
        treatment_price,
        branch:branches(name),
        treatment:treatments(name),
        therapist:therapists(full_name)
      `)
      .eq('client_id', clientId)
      .order('start_at', { ascending: false });

    if (error) {
      this.showError(error.message);
      return;
    }

    this.bookings = (data || []) as unknown as Booking[];
  }

  async loadClientMemberships(clientId: string): Promise<void> {
    const { data, error } = await this.supabase.client
      .from('client_memberships')
      .select(`
        id,
        membership_name,
        status,
        starts_at,
        ends_at
      `)
      .eq('client_id', clientId)
      .order('starts_at', { ascending: false });

    if (error) {
      this.showError(error.message);
      return;
    }

    this.memberships = data || [];
  }

  async toggleStatus(client: Client): Promise<void> {
    const newStatus = !client.is_active;

    const { error } = await this.supabase.client
      .from('clients')
      .update({ is_active: newStatus })
      .eq('id', client.id);

    if (error) {
      this.showError(error.message);
      return;
    }

    this.messageService.add({
      severity: 'success',
      summary: 'Updated',
      detail: `${client.full_name} has been ${
        newStatus ? 'activated' : 'deactivated'
      }.`
    });

    await this.loadClients();
  }

  toDateString(value: Date): string {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  getStatusSeverity(status: string):
    'success' | 'info' | 'warning' | 'danger' | 'secondary' {
    switch (status.toLowerCase()) {
      case 'confirmed':
      case 'completed':
      case 'active':
        return 'success';

      case 'pending_payment':
      case 'checked_in':
        return 'warning';

      case 'cancelled':
      case 'expired':
      case 'no_show':
      case 'inactive':
        return 'danger';

      default:
        return 'info';
    }
  }

  getClientStatusSeverity(active: boolean):
    'success' | 'danger' {
    return active ? 'success' : 'danger';
  }

  formatDate(value: string | null): string {
    if (!value) return '—';

    return new Date(`${value.substring(0, 10)}T00:00:00`)
      .toLocaleDateString();
  }

  formatDateTime(value: string): string {
    return new Date(value).toLocaleString();
  }

  formatPrice(value: number): string {
    return new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 0
    }).format(Number(value || 0)) + ' MMK';
  }

  closeDetails(): void {
    this.detailsVisible = false;
    this.selectedClient = null;
  }

  showError(detail: string): void {
    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail
    });
  }

  get activeCount(): number {
    return this.clients.filter(c => c.is_active).length;
  }

  get inactiveCount(): number {
    return this.clients.filter(c => !c.is_active).length;
  }
}
