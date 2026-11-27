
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
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { InputTextareaModule } from 'primeng/inputtextarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputSwitchModule } from 'primeng/inputswitch';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TooltipModule } from 'primeng/tooltip';

interface Branch {
  id: string;
  name: string;
  is_active: boolean;
}

interface Room {
  id: string;
  branch_id: string;
  room_name: string;
  room_code: string | null;
  description: string | null;
  cleanup_minutes: number;
  is_active: boolean;
  created_at?: string;
}

interface BranchRoomGroup {
  branch: Branch;
  rooms: Room[];
}

@Component({
  selector: 'app-rooms',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TableModule,
    DialogModule,
    DropdownModule,
    InputTextModule,
    TooltipModule,
    InputTextareaModule,
    InputNumberModule,
    InputSwitchModule,
    ButtonModule,
    TagModule,
    ToastModule
  ],
  providers: [MessageService],
  templateUrl: './rooms.component.html',
  styleUrl: './rooms.component.scss'
})
export class RoomsComponent implements OnInit {

  rooms: Room[] = [];
  filteredRooms: Room[] = [];
  branches: Branch[] = [];
  groupedRooms: BranchRoomGroup[] = [];

  roomForm!: FormGroup;

  loading = false;
  saving = false;
  deleting = false;

  dialogVisible = false;
  deleteDialogVisible = false;

  editingRoom: Room | null = null;
  roomToDelete: Room | null = null;

  searchTerm = '';
  branchFilter: string | null = null;
  statusFilter: boolean | null = null;
  
  branchOptions: any[] = [];
  statusOptions = [
    { label: 'All Status', value: null },
    { label: 'Active', value: true },
    { label: 'Inactive', value: false }
  ];

  constructor(
    private fb: FormBuilder,
    private supabaseService: SupabaseService,
    private messageService: MessageService
  ) {
    this.initializeForm();
  }

  ngOnInit(): void {
    this.loadData();
  }

  private initializeForm(): void {
    this.roomForm = this.fb.group({
      branch_id: [null, Validators.required],
      room_name: ['', [
        Validators.required,
        Validators.maxLength(100)
      ]],
      room_code: ['', Validators.maxLength(30)],
      description: ['', Validators.maxLength(500)],
      cleanup_minutes: [15, [
        Validators.required,
        Validators.min(0),
        Validators.max(1440)
      ]],
      is_active: [true]
    });
  }

  async loadData(): Promise<void> {
    this.loading = true;

    try {
      const [branchResult, roomResult] = await Promise.all([
        this.supabaseService.client
          .from('branches')
          .select('id, name, is_active')
          .order('name'),

        this.supabaseService.client
          .from('rooms')
          .select('*')
          .order('room_name')
      ]);

      if (branchResult.error) throw branchResult.error;
      if (roomResult.error) throw roomResult.error;

      this.branches = (branchResult.data || []) as Branch[];
      this.rooms = (roomResult.data || []) as Room[];

      this.branchOptions = [
        { label: 'All Branches', value: null },
        ...this.branches.map(branch => ({
          label: branch.name,
          value: branch.id
        }))
      ];

      this.applyFilters();

    } catch (error: any) {
      this.showMessage(
        'error',
        'Loading Failed',
        error?.message || 'Unable to load rooms.'
      );
    } finally {
      this.loading = false;
    }
  }

  applyFilters(): void {
    const search = this.searchTerm.trim().toLowerCase();

    this.filteredRooms = this.rooms.filter(room => {
      const branch = this.getBranch(room.branch_id);

      const matchesSearch =
        !search ||
        room.room_name.toLowerCase().includes(search) ||
        (room.room_code || '').toLowerCase().includes(search) ||
        (room.description || '').toLowerCase().includes(search) ||
        (branch?.name || '').toLowerCase().includes(search);

      const matchesBranch =
        !this.branchFilter ||
        room.branch_id === this.branchFilter;

      const matchesStatus =
        this.statusFilter === null ||
        room.is_active === this.statusFilter;

      return matchesSearch && matchesBranch && matchesStatus;
    });

    this.groupedRooms = this.branches
      .map(branch => ({
        branch,
        rooms: this.filteredRooms.filter(
          room => room.branch_id === branch.id
        )
      }))
      .filter(group => group.rooms.length > 0);
  }

  getBranch(branchId: string): Branch | undefined {
    return this.branches.find(branch => branch.id === branchId);
  }

  get totalRooms(): number {
    return this.rooms.length;
  }

  get activeRooms(): number {
    return this.rooms.filter(room => room.is_active).length;
  }

  get inactiveRooms(): number {
    return this.rooms.filter(room => !room.is_active).length;
  }

  get totalBranches(): number {
    return this.branches.length;
  }

  openCreateDialog(): void {
    this.editingRoom = null;

    this.roomForm.reset({
      branch_id: null,
      room_name: '',
      room_code: '',
      description: '',
      cleanup_minutes: 15,
      is_active: true
    });

    this.dialogVisible = true;
  }

  openEditDialog(room: Room): void {
    this.editingRoom = room;

    this.roomForm.reset({
      branch_id: room.branch_id,
      room_name: room.room_name,
      room_code: room.room_code || '',
      description: room.description || '',
      cleanup_minutes: room.cleanup_minutes,
      is_active: room.is_active
    });

    this.dialogVisible = true;
  }

  async saveRoom(): Promise<void> {
    if (this.roomForm.invalid || this.saving) {
      this.roomForm.markAllAsTouched();
      return;
    }

    this.saving = true;

    const wasEditing = !!this.editingRoom;
    const value = this.roomForm.getRawValue();

    const payload = {
      branch_id: value.branch_id,
      room_name: String(value.room_name).trim(),
      room_code: String(value.room_code || '').trim().toUpperCase() || null,
      description: String(value.description || '').trim() || null,
      cleanup_minutes: Number(value.cleanup_minutes),
      is_active: Boolean(value.is_active)
    };

    try {
      let error: any = null;

      if (this.editingRoom) {
        const result = await this.supabaseService.client
          .from('rooms')
          .update(payload)
          .eq('id', this.editingRoom.id);

        error = result.error;
      } else {
        const result = await this.supabaseService.client
          .from('rooms')
          .insert(payload);

        error = result.error;
      }

      if (error) throw error;

      this.dialogVisible = false;
      this.editingRoom = null;

      this.showMessage(
        'success',
        wasEditing ? 'Room Updated' : 'Room Created',
        wasEditing
          ? 'Room information has been updated.'
          : 'New room has been created.'
      );

      await this.loadData();

    } catch (error: any) {
      this.showMessage(
        'error',
        'Save Failed',
        error?.message || 'Unable to save room.'
      );
    } finally {
      this.saving = false;
    }
  }

  async toggleStatus(room: Room): Promise<void> {
    const newStatus = !room.is_active;

    try {
      const { error } = await this.supabaseService.client
        .from('rooms')
        .update({ is_active: newStatus })
        .eq('id', room.id);

      if (error) throw error;

      this.showMessage(
        'success',
        'Status Updated',
        newStatus ? 'Room activated.' : 'Room deactivated.'
      );

      await this.loadData();

    } catch (error: any) {
      this.showMessage(
        'error',
        'Update Failed',
        error?.message || 'Unable to update room status.'
      );
    }
  }

  confirmDelete(room: Room): void {
    this.roomToDelete = room;
    this.deleteDialogVisible = true;
  }

  async deleteRoom(): Promise<void> {
    if (!this.roomToDelete || this.deleting) return;

    this.deleting = true;

    try {
      const { error } = await this.supabaseService.client
        .from('rooms')
        .delete()
        .eq('id', this.roomToDelete.id);

      if (error) throw error;

      this.deleteDialogVisible = false;
      this.roomToDelete = null;

      this.showMessage(
        'success',
        'Room Deleted',
        'Room has been deleted successfully.'
      );

      await this.loadData();

    } catch (error: any) {
      this.showMessage(
        'error',
        'Delete Failed',
        error?.message ||
        'This room may be linked to existing bookings.'
      );
    } finally {
      this.deleting = false;
    }
  }

  closeRoomDialog(): void {
    if (this.saving) return;

    this.dialogVisible = false;
    this.editingRoom = null;
  }

  closeDeleteDialog(): void {
    if (this.deleting) return;

    this.deleteDialogVisible = false;
    this.roomToDelete = null;
  }

  showMessage(
    severity: 'success' | 'error' | 'info' | 'warn',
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

  get roomNameControl() {
    return this.roomForm.get('room_name');
  }

  get branchControl() {
    return this.roomForm.get('branch_id');
  }

  get cleanupControl() {
    return this.roomForm.get('cleanup_minutes');
  }
}
