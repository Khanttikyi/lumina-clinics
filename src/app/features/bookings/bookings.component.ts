
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { DialogModule } from 'primeng/dialog';
import { TagModule } from 'primeng/tag';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

import { SupabaseService } from '../../core/services/supabase.service';

interface Booking {
  id: string;
  booking_number: string;
  client_id: string;
  branch_id: string;
  treatment_id: string;
  therapist_id: string | null;
  room_id: string;
  start_at: string;
  end_at: string;
  duration_minutes: number;
  treatment_price: number;
  deposit_amount: number;
  status: string;
  booking_source: string;
  notes: string | null;
  cancellation_reason: string | null;
  created_at: string;

  client_name: string;
  client_phone: string;
  branch_name: string;
  treatment_name: string;
  therapist_name: string;
  room_name: string;
}

interface PaymentAttempt {
  id: string;
  booking_id: string;
  amount: number;
  currency: string;
  payment_method: string | null;
  provider: string | null;
  provider_reference: string | null;
  status: string;
  paid_at: string | null;
  created_at: string;
}

interface PaymentEvent {
  id: string;
  payment_attempt_id: string;
  event_type: string;
  event_data: Record<string, unknown> | null;
  created_at: string;
}

type DemoPaymentOutcome = 'succeeded' | 'failed' | 'cancelled';

@Component({
  selector: 'app-bookings',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    DecimalPipe,
    FormsModule,
    DialogModule,
    TagModule,
    ProgressSpinnerModule
  ],
  templateUrl: './bookings.component.html',
  styleUrl: './bookings.component.scss'
})
export class BookingsComponent implements OnInit {

  loading = true;
  errorMessage = '';

  bookings: Booking[] = [];
  filteredBookings: Booking[] = [];

  searchTerm = '';
  selectedStatus = '';
  selectedDate = '';

  statusOptions: string[] = [];

  selectedBooking: Booking | null = null;

  detailsVisible = false;
  paymentDialogVisible = false;

  payments: PaymentAttempt[] = [];
  paymentEvents: PaymentEvent[] = [];

  paymentsLoading = false;
  paymentsError = '';

  demoPaymentLoading = false;
  demoPaymentError = '';
  demoPaymentSuccess = '';

  constructor(
    private supabaseService: SupabaseService
  ) {}

  ngOnInit(): void {
    this.loadBookings();
  }

  // ==================================================
  // LOAD BOOKINGS
  // ==================================================

  async loadBookings(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      const supabase = this.supabaseService.client;

      const [
        bookingsResult,
        clientsResult,
        branchesResult,
        treatmentsResult,
        therapistsResult,
        roomsResult
      ] = await Promise.all([
        supabase
          .from('bookings')
          .select('*')
          .order('created_at', { ascending: false })
          .range(0, 199),

        supabase
          .from('clients')
          .select('id, full_name, phone'),

        supabase
          .from('branches')
          .select('id, name'),

        supabase
          .from('treatments')
          .select('id, name'),

        supabase
          .from('therapists')
          .select('id, full_name'),

        supabase
          .from('rooms')
          .select('id, room_name')
      ]);

      const results = [
        bookingsResult,
        clientsResult,
        branchesResult,
        treatmentsResult,
        therapistsResult,
        roomsResult
      ];

      const failedResult = results.find(result => result.error);

      if (failedResult?.error) {
        throw failedResult.error;
      }

      const clientsMap = new Map(
        (clientsResult.data ?? []).map(item => [item.id, item])
      );

      const branchesMap = new Map(
        (branchesResult.data ?? []).map(item => [item.id, item])
      );

      const treatmentsMap = new Map(
        (treatmentsResult.data ?? []).map(item => [item.id, item])
      );

      const therapistsMap = new Map(
        (therapistsResult.data ?? []).map(item => [item.id, item])
      );

      const roomsMap = new Map(
        (roomsResult.data ?? []).map(item => [item.id, item])
      );

      this.bookings = (bookingsResult.data ?? []).map((booking: any) => {
        const client = clientsMap.get(booking.client_id);
        const branch = branchesMap.get(booking.branch_id);
        const treatment = treatmentsMap.get(booking.treatment_id);

        const therapist = booking.therapist_id
          ? therapistsMap.get(booking.therapist_id)
          : null;

        const room = roomsMap.get(booking.room_id);

        return {
          ...booking,
          client_name: client?.full_name ?? 'Unknown client',
          client_phone: client?.phone ?? '—',
          branch_name: branch?.name ?? 'Unknown branch',
          treatment_name: treatment?.name ?? 'Unknown treatment',
          therapist_name: therapist?.full_name ?? 'Not assigned',
          room_name: room?.room_name ?? 'Unknown room'
        } as Booking;
      });

      this.statusOptions = [
        ...new Set(this.bookings.map(booking => booking.status))
      ].sort();

      this.applyFilters();

      // Keep the selected booking updated after a refresh.
      if (this.selectedBooking) {
        const updatedBooking = this.bookings.find(
          booking => booking.id === this.selectedBooking?.id
        );

        if (updatedBooking) {
          this.selectedBooking = updatedBooking;
        }
      }

    } catch (error: any) {
      console.error('Bookings loading error:', error);
      this.errorMessage = error?.message || 'Unable to load bookings.';
    } finally {
      this.loading = false;
    }
  }

  // ==================================================
  // FILTERS
  // ==================================================

  applyFilters(): void {
    const search = this.searchTerm.trim().toLowerCase();

    this.filteredBookings = this.bookings.filter(booking => {

      const matchesSearch =
        !search ||
        booking.booking_number?.toLowerCase().includes(search) ||
        booking.client_name?.toLowerCase().includes(search) ||
        booking.client_phone?.toLowerCase().includes(search) ||
        booking.branch_name?.toLowerCase().includes(search) ||
        booking.treatment_name?.toLowerCase().includes(search);

      const matchesStatus =
        !this.selectedStatus ||
        booking.status === this.selectedStatus;

      const matchesDate =
        !this.selectedDate ||
        this.getLocalDateKey(booking.start_at) === this.selectedDate;

      return matchesSearch && matchesStatus && matchesDate;
    });
  }

  getLocalDateKey(dateValue: string): string {
    const date = new Date(dateValue);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedStatus = '';
    this.selectedDate = '';

    this.applyFilters();
  }

  // ==================================================
  // BOOKING DETAILS DIALOG
  // ==================================================

  openDetails(booking: Booking): void {
    this.selectedBooking = booking;
    this.detailsVisible = true;
  }

  closeDetails(): void {
    this.detailsVisible = false;

    if (!this.paymentDialogVisible) {
      this.selectedBooking = null;
    }
  }

  onDetailsHide(): void {
    if (!this.paymentDialogVisible) {
      this.selectedBooking = null;
    }
  }

  // ==================================================
  // PAYMENT DIALOG
  // ==================================================

  openPaymentDialog(): void {
    if (!this.selectedBooking) {
      return;
    }

    this.demoPaymentError = '';
    this.demoPaymentSuccess = '';

    // Keep the selected booking while switching dialogs.
    this.paymentDialogVisible = true;
    this.detailsVisible = false;

    this.loadPaymentHistory(this.selectedBooking.id);
  }

  closePaymentDialog(): void {
    this.paymentDialogVisible = false;
    this.selectedBooking = null;

    this.payments = [];
    this.paymentEvents = [];

    this.paymentsError = '';
    this.demoPaymentError = '';
    this.demoPaymentSuccess = '';
  }

  // ==================================================
  // LOAD PAYMENT HISTORY
  // ==================================================

  async loadPaymentHistory(bookingId: string): Promise<void> {
    this.paymentsLoading = true;
    this.paymentsError = '';

    try {
      const supabase = this.supabaseService.client;

      const { data: paymentData, error: paymentError } = await supabase
        .from('payment_attempts')
        .select('*')
        .eq('booking_id', bookingId)
        .order('created_at', { ascending: false });

      if (paymentError) {
        throw paymentError;
      }

      this.payments = (paymentData ?? []) as PaymentAttempt[];

      const paymentIds = this.payments.map(payment => payment.id);

      if (paymentIds.length === 0) {
        this.paymentEvents = [];
        return;
      }

      const { data: eventData, error: eventError } = await supabase
        .from('payment_events')
        .select('*')
        .in('payment_attempt_id', paymentIds)
        .order('created_at', { ascending: false });

      if (eventError) {
        throw eventError;
      }

      this.paymentEvents = (eventData ?? []) as PaymentEvent[];

    } catch (error: any) {
      console.error('Payment history loading error:', error);
      this.paymentsError =
        error?.message || 'Unable to load payment history.';
    } finally {
      this.paymentsLoading = false;
    }
  }

  getPaymentEvents(paymentId: string): PaymentEvent[] {
    return this.paymentEvents.filter(
      event => event.payment_attempt_id === paymentId
    );
  }

  // ==================================================
  // DEMO PAYMENT SIMULATION
  // ==================================================

  canSimulateDemoPayment(booking: Booking): boolean {
    return booking.status === 'pending_payment';
  }

  async simulateDemoPayment(
    outcome: DemoPaymentOutcome
  ): Promise<void> {

    if (!this.selectedBooking || this.demoPaymentLoading) {
      return;
    }

    if (!this.canSimulateDemoPayment(this.selectedBooking)) {
      this.demoPaymentError =
        'Only pending payment bookings can be simulated.';
      return;
    }

    const outcomeLabels: Record<DemoPaymentOutcome, string> = {
      succeeded: 'SUCCESS',
      failed: 'FAILURE',
      cancelled: 'CANCELLATION'
    };

    const confirmed = window.confirm(
      `Are you sure you want to simulate a ${outcomeLabels[outcome]} payment for booking ${this.selectedBooking.booking_number}? This is a demo transaction only.`
    );

    if (!confirmed) {
      return;
    }

    const bookingId = this.selectedBooking.id;

    this.demoPaymentLoading = true;
    this.demoPaymentError = '';
    this.demoPaymentSuccess = '';

    try {
      const { data, error } = await this.supabaseService.client.rpc(
        'admin_simulate_demo_payment',
        {
          p_booking_id: bookingId,
          p_outcome: outcome
        }
      );

      if (error) {
        throw error;
      }

      const result = data as {
        success?: boolean;
        is_demo?: boolean;
        message?: string;
      } | null;

      if (!result?.success) {
        throw new Error(
          result?.message || 'The demo payment could not be completed.'
        );
      }

      this.demoPaymentSuccess =
        result.message || `Demo payment ${outcome} successfully.`;

      // Refresh booking status and payment records.
      await this.loadBookings();
      await this.loadPaymentHistory(bookingId);

    } catch (error: any) {
      console.error('Demo payment error:', error);

      this.demoPaymentError =
        error?.message || 'Unable to simulate payment.';
    } finally {
      this.demoPaymentLoading = false;
    }
  }

  isDemoPayment(payment: PaymentAttempt): boolean {
    return payment.provider === 'demo';
  }

  isDemoEvent(event: PaymentEvent): boolean {
    return event.event_data?.['is_demo'] === true;
  }

  // ==================================================
  // STATUS HELPERS
  // ==================================================

  getStatusLabel(status: string): string {
    return status
      .replace(/_/g, ' ')
      .replace(/\b\w/g, char => char.toUpperCase());
  }

  getStatusSeverity(
    status: string
  ): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {

    switch (status?.toLowerCase()) {

      case 'confirmed':
      case 'completed':
      case 'succeeded':
        return 'success';

      case 'pending':
      case 'pending_payment':
      case 'processing':
        return 'warning';

      case 'checked_in':
      case 'in_progress':
        return 'info';

      case 'cancelled':
      case 'expired':
      case 'no_show':
      case 'failed':
      case 'refunded':
        return 'danger';

      default:
        return 'secondary';
    }
  }

  // ==================================================
  // SUMMARY COUNTS
  // ==================================================

  get totalBookings(): number {
    return this.bookings.length;
  }

  get pendingBookings(): number {
    return this.bookings.filter(
      booking => booking.status === 'pending_payment'
    ).length;
  }

  get confirmedBookings(): number {
    return this.bookings.filter(
      booking => booking.status === 'confirmed'
    ).length;
  }

  get completedBookings(): number {
    return this.bookings.filter(
      booking => booking.status === 'completed'
    ).length;
  }

}
