
import { Routes } from '@angular/router';

import { AdminLayoutComponent } from './layouts/admin-layout/admin-layout.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { LoginComponent } from './features/auth/login/login.component';
import { adminGuard } from './core/guards/admin.guard';
import { BookingsComponent } from './features/bookings/bookings.component';
import { BranchesComponent } from './features/branches/branches.component';
import { TreatmentsComponent } from './features/treatments/treatments.component';
import { RoomsComponent } from './features/rooms/rooms.component';
import { TherapistsComponent } from './features/therapists/therapists.component';
import { ClientsComponent } from './features/clients/clients.component';
import { MembershipsComponent } from './features/memberships/memberships.component';
import { GuestLayoutComponent } from './layouts/guest-layout/guest-layout.component';
import { GuestBookingComponent } from './features/guest-booking/guest-booking.component';

export const routes: Routes = [
    {
        path: '',
        component: GuestLayoutComponent,
        children: [
            {
                path: '',
                redirectTo: 'home',
                pathMatch: 'full'
            },
            {
                path: 'home',
                component: GuestBookingComponent
            }
        ]
    },
    {
        path: 'login',
        component: LoginComponent
    },
    {
        path: 'admin',
        component: AdminLayoutComponent,
        canActivate: [adminGuard],
        children: [
            {
                path: '',
                redirectTo: 'dashboard',
                pathMatch: 'full'
            },
            {
                path: 'dashboard',
                component: DashboardComponent
            },
            {
                path: 'bookings',
                component: BookingsComponent
            },
            {
                path: 'branches',
                component: BranchesComponent
            },
            {
                path: 'treatments',
                component: TreatmentsComponent
            },
            {
                path: 'rooms',
                component: RoomsComponent
            },
            {
                path: 'therapists',
                component: TherapistsComponent
            },
            {
                path: 'clients',
                component: ClientsComponent
            },
            {
                path:'memberships',
                component: MembershipsComponent
            }
        ]
    },
    {
        path: '**',
        redirectTo: 'dashboard'
    }
];
