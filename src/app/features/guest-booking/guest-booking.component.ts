
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DialogModule } from 'primeng/dialog';

import {
  AvailableBookingSlot,
  BookingBranch,
  BranchTreatment,
  GuestBookingService,
  GuestBookingCheckout,
  GuestPaymentResult,
  BookingTherapist
} from '../../core/services/guest-booking.service';
import { CalendarModule } from 'primeng/calendar';
import { FormsModule } from '@angular/forms';
import { DropdownModule } from 'primeng/dropdown';

@Component({
  selector: 'app-guest-booking',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    DialogModule,
    CalendarModule,
    FormsModule,
    DropdownModule,
  ],
  templateUrl: './guest-booking.component.html',
  styleUrl: './guest-booking.component.scss'
})
export class GuestBookingComponent {
  availableSlots: AvailableBookingSlot[] = [];

  selectedDate: Date = new Date();
  minimumDate: Date = new Date();

  selectedRoomId: string | null = null;
  selectedTimeStart: string | null = null;
  selectedSlot: AvailableBookingSlot | null = null;
  therapists: BookingTherapist[] = [];

  loadingSlots = false;
  scheduleError = '';

  bookingDialogVisible = false;
  currentStep = 1;

  branches: BookingBranch[] = [];
  treatments: BranchTreatment[] = [];

  selectedBranchId: string | null = null;
  selectedTreatmentId: string | null = null;

  loadingBranches = false;
  loadingTreatments = false;

  branchError = '';
  treatmentError = '';

  selectedTherapistId: string | null = null;

  // Customer details
  customerName = '';
  customerPhone = '';
  customerEmail = '';
  bookingNotes = '';
  bookingId: string | null = null;
  creatingBooking = false;
  bookingError = '';

  checkout: GuestBookingCheckout | null = null;
  paymentResult: GuestPaymentResult | null = null;

  processingPayment = false;
  paymentError = '';

  private availabilityRequestId = 0;

  private treatmentRequestId = 0;

  constructor(
    private guestBookingService: GuestBookingService
  ) { 
    this.loadTherapists();
  }

  openBookingDialog(): void {
    this.bookingDialogVisible = true;
    this.currentStep = 1;

    if (this.branches.length === 0 && !this.loadingBranches) {
      this.loadBranches();
    }
  }

  async loadTherapists(): Promise<void> {
    const { data, error } =
      await this.guestBookingService.getActiveTherapists();
  
    console.log('Therapist loading error:', error);
    console.log('Loaded therapists:', data);
    console.log(
      'Available therapist IDs:',
      this.availableSlots.flatMap(s => s.available_therapist_ids)
    );
  
    if (error) {
      console.error('Therapist loading error:', error);
      return;
    }
  
    this.therapists = data ?? [];
  }
  closeBookingDialog(): void {
    this.bookingDialogVisible = false;
  }

  async loadBranches(): Promise<void> {
    this.loadingBranches = true;
    this.branchError = '';

    const { data, error } =
      await this.guestBookingService.getActiveBranches();

    this.loadingBranches = false;

    if (error) {
      console.error('Branch loading error:', error);
      this.branchError = 'Unable to load clinics. Please try again.';
      return;
    }

    this.branches = data ?? [];

    if (this.branches.length === 0) {
      this.branchError = 'No active clinics are currently available.';
    }
  }

  async selectBranch(branch: BookingBranch): Promise<void> {
    this.selectedBranchId = branch.id;
    this.selectedTreatmentId = null;
    this.treatments = [];
    this.treatmentError = '';

    const requestId = ++this.treatmentRequestId;

    this.loadingTreatments = true;

    const { data, error } =
      await this.guestBookingService.getBranchTreatments(branch.id);

    if (requestId !== this.treatmentRequestId) {
      return;
    }

    this.loadingTreatments = false;

    if (error) {
      console.error('Treatment loading error:', error);
      this.treatmentError =
        'Unable to load treatments. Please try again.';
      return;
    }

    this.treatments = data ?? [];

    if (this.treatments.length === 0) {
      this.treatmentError =
        'No treatments are currently available at this clinic.';
    }
  }
  get canContinueDetails(): boolean {
    const nameValid = this.customerName.trim().length >= 2;
    const phoneDigits = this.customerPhone.replace(/\D/g, '');

    return nameValid &&
      phoneDigits.length >= 7 &&
      phoneDigits.length <= 15;
  }

  selectTreatment(treatment: BranchTreatment): void {
    this.selectedTreatmentId = treatment.id;
  }
  nextStep(): void {
    if (this.currentStep === 1 && this.selectedBranchId) {
      this.currentStep = 2;
      return;
    }

    if (this.currentStep === 2 && this.selectedTreatmentId) {
      this.currentStep = 3;
      this.loadAvailableSlots();
      return;
    }

    if (this.currentStep === 3 && this.canContinueSchedule) {
      this.currentStep = 4;
      return;
    }

    if (this.currentStep === 4 && this.canContinueDetails) {
      this.currentStep = 5;
    }
  }

  previousStep(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  get selectedBranch(): BookingBranch | undefined {
    return this.branches.find(
      branch => branch.id === this.selectedBranchId
    );
  }

  get selectedTreatment(): BranchTreatment | undefined {
    return this.treatments.find(
      treatment => treatment.id === this.selectedTreatmentId
    );
  }
  get todayInBranchTimezone(): string {
    const timezone = this.selectedBranch?.timezone || 'Asia/Yangon';

    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());

    const values: Record<string, string> = {};

    parts.forEach(part => {
      values[part.type] = part.value;
    });

    return `${values['year']}-${values['month']}-${values['day']}`;
  }

  onScheduleDateChange(): void {
    if (!this.selectedDate) return;

    this.selectedSlot = null;
    this.availableSlots = [];

    this.loadAvailableSlots();
  }

  async loadAvailableSlots(): Promise<void> {
    if (!this.selectedBranchId || !this.selectedTreatmentId || !this.selectedDate) {
      return;
    }

    this.loadingSlots = true;
    this.scheduleError = '';
    this.availableSlots = [];
    this.selectedRoomId = null;
    this.selectedTimeStart = null;
    this.selectedSlot = null;

    const { data, error } =
      await this.guestBookingService.getAvailableSlots({
        branchId: this.selectedBranchId,
        treatmentId: this.selectedTreatmentId,
        date: this.formatDateForRequest(this.selectedDate)
      });

    this.loadingSlots = false;

    if (error) {
      console.error('Availability error:', error);
      this.scheduleError = 'Unable to load available appointments. Please try again.';
      return;
    }

    this.availableSlots = (data ?? []).filter(
      slot => slot.available_therapist_ids?.length > 0
    );

    if (this.availableSlots.length === 0) {
      this.scheduleError = 'No available appointments for this date. Please choose another date.';
    }
  }

  selectSlot(slot: AvailableBookingSlot): void {
    this.selectedSlot = slot;

    const therapists = slot.available_therapist_ids ?? [];

    this.selectedTherapistId =
      therapists.length === 1 ? therapists[0] : null;
  }

  selectTherapist(therapistId: string): void {
    this.selectedTherapistId = therapistId;
  }

  formatSlotTime(value: string): string {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: this.selectedBranch?.timezone || 'Asia/Yangon'
    }).format(new Date(value));
  }


  get roomOptions() {
    const rooms = new Map<string, string>();

    this.availableSlots.forEach(slot => {
      rooms.set(slot.room_id, slot.room_name);
    });

    return Array.from(rooms.entries()).map(([id, name]) => ({
      label: name,
      value: id
    }));
  }

  get timeOptions() {
    return this.availableSlots
      .filter(slot => slot.room_id === this.selectedRoomId)
      .map(slot => ({
        label: this.formatSlotTime(slot.slot_start),
        value: slot.slot_start
      }));
  }

  onRoomChange(): void {
    this.selectedTimeStart = null;
    this.selectedSlot = null;
    this.selectedTherapistId = null;
  }
  onTimeChange(): void {
    this.selectedSlot =
      this.availableSlots.find(slot =>
        slot.room_id === this.selectedRoomId &&
        slot.slot_start === this.selectedTimeStart
      ) ?? null;

    const therapists = this.selectedSlot?.available_therapist_ids ?? [];

    this.selectedTherapistId =
      therapists.length === 1 ? therapists[0] : null;
  }
  async createBooking(): Promise<void> {
    if (
      !this.selectedBranchId ||
      !this.selectedTreatmentId ||
      !this.selectedSlot ||
      !this.selectedTherapistId ||
      !this.canContinueSchedule ||
      !this.canContinueDetails ||
      this.creatingBooking
    ) return;
  
    this.creatingBooking = true;
    this.bookingError = '';
  
    const { data, error } =
      await this.guestBookingService.createGuestBooking({
        clientName: this.customerName.trim(),
        clientPhone: this.customerPhone.trim(),
        branchId: this.selectedBranchId,
        treatmentId: this.selectedTreatmentId,
        roomId: this.selectedSlot.room_id,
        startAt: this.selectedSlot.slot_start,
        clientEmail: this.customerEmail.trim() || null,
        therapistId: this.selectedTherapistId,
        notes: this.bookingNotes.trim() || null
      });
  
    this.creatingBooking = false;
  
    if (error || !data?.success) {
      console.error('Booking creation error:', error);
      this.bookingError = error?.message ||
        'Unable to create your booking. Please try again.';
      return;
    }
  
    this.checkout = data;
    this.bookingId = data.booking_id;
    this.paymentResult = null;
    this.paymentError = '';
    this.currentStep = 6;
  }

  async processDemoPayment(
    outcome: 'succeeded' | 'failed' | 'cancelled'
  ): Promise<void> {
    if (!this.checkout?.checkout_token || this.processingPayment) return;
  
    this.processingPayment = true;
    this.paymentError = '';
  
    const { data, error } =
      await this.guestBookingService.processGuestDemoPayment(
        this.checkout.checkout_token,
        outcome
      );
  
    this.processingPayment = false;
  
    if (error || !data?.success) {
      console.error('Payment error:', error);
      this.paymentError = error?.message ||
        'Unable to process payment. Please try again.';
      return;
    }
  
    this.paymentResult = data;
  }
  finishBooking(): void {
    // Close dialog
    this.bookingDialogVisible = false;
  
    // Reset wizard
    this.currentStep = 1;
  
    // Reset selections
    this.selectedBranchId = null;
    this.selectedTreatmentId = null;
    this.selectedTherapistId = null;
    this.selectedRoomId = null;
    this.selectedTimeStart = null;
    this.selectedSlot = null;
  
    // Reset schedule
    this.selectedDate = new Date();
    this.availableSlots = [];
  
    // Reset customer details
    this.customerName = '';
    this.customerPhone = '';
    this.customerEmail = '';
    this.bookingNotes = '';
  
    // Reset booking and payment state
    this.bookingId = null;
    this.checkout = null;
    this.paymentResult = null;
  
    this.bookingError = '';
    this.paymentError = '';
    this.scheduleError = '';
  
    // Reset treatment list
    this.treatments = [];
  }
  get therapistOptions() {
    const ids = this.selectedSlot?.available_therapist_ids ?? [];
  
    return ids.map(id => {
      const therapist = this.therapists.find(t => t.id === id);
  
      return {
        label: therapist?.full_name ?? 'Unknown Therapist',
        value: id
      };
    });
  }

  private formatDateForRequest(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  get canContinueSchedule(): boolean {
    return !!this.selectedSlot &&
      !!this.selectedTherapistId &&
      this.selectedSlot.available_therapist_ids.includes(
        this.selectedTherapistId
      );
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 0
    }).format(price);
  }

  retryBranches(): void {
    this.loadBranches();
  }

  retryTreatments(): void {
    if (this.selectedBranch) {
      this.selectBranch(this.selectedBranch);
    }
  }
}
