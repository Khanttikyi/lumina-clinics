
import { Injectable } from '@angular/core';
import { PostgrestError } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

export interface BookingBranch {
  id: string;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  timezone: string;
  is_active: boolean;
}
export interface BookingTherapist {
    id: string;
    full_name: string;
  }

export interface BranchTreatment {
  id: string;
  name: string;
  code: string;
  description: string | null;
  duration_minutes: number;
  price: number;
}

interface BranchTreatmentQueryRow {
  price: number;
  treatment: {
    id: string;
    name: string;
    code: string;
    description: string | null;
    duration_minutes: number;
    is_active: boolean;
  };
}

export interface AvailableBookingSlot {
  slot_start: string;
  slot_end: string;
  room_id: string;
  room_name: string;
  available_therapist_ids: string[];
}

export interface AvailabilityRequest {
  branchId: string;
  treatmentId: string;
  date: string;
  clientId?: string | null;
  therapistId?: string | null;
}
export interface GuestBookingCheckout {
    success: boolean;
    booking_id: string;
    booking_number: string;
    deposit_amount: number;
    currency: string;
    payment_expires_at: string;
    checkout_token: string;
  }
  
  export interface GuestPaymentResult {
    success: boolean;
    is_demo: boolean;
    booking_id: string;
    booking_number: string;
    payment_id: string;
    payment_reference: string;
    payment_status: string;
    booking_status: string;
    amount: number;
    currency: string;
    message: string;
  }

@Injectable({
  providedIn: 'root'
})
export class GuestBookingService {

  constructor(private supabaseService: SupabaseService) {}

  // Load active clinic branches
  async getActiveBranches(): Promise<{
    data: BookingBranch[] | null;
    error: PostgrestError | null;
  }> {
    const { data, error } = await this.supabaseService.client
      .from('branches')
      .select(`
        id,
        name,
        code,
        address,
        phone,
        timezone,
        is_active
      `)
      .eq('is_active', true)
      .order('name', { ascending: true });

    return {
      data: data as BookingBranch[] | null,
      error
    };
  }

  // Load treatments available at a selected branch
  async getBranchTreatments(branchId: string): Promise<{
    data: BranchTreatment[] | null;
    error: PostgrestError | null;
  }> {
    const { data, error } = await this.supabaseService.client
      .from('branch_treatments')
      .select(`
        price,
        treatment:treatments!inner (
          id,
          name,
          code,
          description,
          duration_minutes,
          is_active
        )
      `)
      .eq('branch_id', branchId)
      .eq('is_active', true)
      .eq('treatment.is_active', true);

    if (error) {
      return {
        data: null,
        error
      };
    }

    const treatments = (data as unknown as BranchTreatmentQueryRow[]).map(
      row => ({
        id: row.treatment.id,
        name: row.treatment.name,
        code: row.treatment.code,
        description: row.treatment.description,
        duration_minutes: row.treatment.duration_minutes,
        price: Number(row.price)
      })
    );

    treatments.sort((a, b) => a.name.localeCompare(b.name));

    return {
      data: treatments,
      error: null
    };
  }

  // Existing booking availability function
  async getAvailableSlots(
    request: AvailabilityRequest
  ): Promise<{
    data: AvailableBookingSlot[] | null;
    error: PostgrestError | null;
  }> {
    const { data, error } = await this.supabaseService.client.rpc(
      'get_available_booking_slots',
      {
        p_branch_id: request.branchId,
        p_treatment_id: request.treatmentId,
        p_date: request.date,
        p_client_id: request.clientId ?? null,
        p_therapist_id: request.therapistId ?? null
      }
    );

    return {
      data: data as AvailableBookingSlot[] | null,
      error
    };
  }
  async createGuestBooking(request: {
    clientName: string;
    clientPhone: string;
    branchId: string;
    treatmentId: string;
    roomId: string;
    startAt: string;
    clientEmail: string | null;
    therapistId: string;
    notes: string | null;
  }): Promise<{
    data: GuestBookingCheckout | null;
    error: PostgrestError | null;
  }> {
    const { data, error } = await this.supabaseService.client.rpc(
      'create_guest_booking_checkout',
      {
        p_client_name: request.clientName,
        p_client_phone: request.clientPhone,
        p_branch_id: request.branchId,
        p_treatment_id: request.treatmentId,
        p_room_id: request.roomId,
        p_start_at: request.startAt,
        p_client_email: request.clientEmail,
        p_therapist_id: request.therapistId,
        p_notes: request.notes
      }
    );
  
    return {
      data: data as GuestBookingCheckout | null,
      error
    };
  }
  async processGuestDemoPayment(
    checkoutToken: string,
    outcome: 'succeeded' | 'failed' | 'cancelled'
  ): Promise<{
    data: GuestPaymentResult | null;
    error: PostgrestError | null;
  }> {
    const { data, error } = await this.supabaseService.client.rpc(
      'guest_process_demo_payment',
      {
        p_checkout_token: checkoutToken,
        p_outcome: outcome
      }
    );
  
    return {
      data: data as GuestPaymentResult | null,
      error
    };
  }
  async getActiveTherapists(): Promise<{
    data: BookingTherapist[] | null;
    error: PostgrestError | null;
  }> {
    const { data, error } = await this.supabaseService.client
      .rpc('get_public_active_therapists');
  
    return {
      data: data as BookingTherapist[] | null,
      error
    };
  }
}
