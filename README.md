
# Lumina Clinics — README

## Project Overview

Lumina Clinics is a multi-branch clinic booking and administration system. It provides a public booking website for clients and an administrative portal for managing clinic operations.

### Main Features

- Public online booking system.
- Branch and treatment selection.
- Dynamic appointment availability.
- Therapist selection where applicable.
- Customer information and booking review.
- Admin dashboard.
- Branch management.
- Treatment management.
- Room management.
- Therapist management and working schedules.
- Client and membership management.
- Booking management.
- Database-driven scheduling and conflict prevention.
- Pending checkout with a 10-minute payment window.
- Simulated payment processing.

### Technology Stack

| Component | Technology |
|---|---|
| Frontend | Angular 17.3.12 |
| UI Framework | PrimeNG 17.18.15 |
| Icons | PrimeIcons |
| Backend | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Database Security | Row Level Security (RLS) |
| Frontend Database Client | Supabase JavaScript Client |

---

# 1. Run It

## Prerequisites

Install the following:

- Node.js
- npm
- Angular CLI compatible with Angular 17
- Access to the Lumina Clinics Supabase project

## Step 1: Install Dependencies

Open a terminal in the project root directory.

```bash
npm install
```

## Step 2: Configure Supabase

Open the environment configuration under:

```text
src/environments/
```

Configure the Supabase project URL and anon/public key.

The application connects to Supabase through:

```text
src/app/core/services/supabase.service.ts
```

The application uses the Supabase anon/public key.

**Security:** Never expose the Supabase service-role key in frontend code.

## Step 3: Database Setup

The database setup scripts were executed in the following order:

| Script | Purpose |
|---|---|
| 001 | Database schema and relationships |
| 002 | Database functions and triggers |
| 003 | Row Level Security policies |
| 004 | Initial seed data |
| 005 | Booking availability engine |

These scripts have already been executed in the existing Supabase project.

For a fresh database, review and execute the scripts in order through the Supabase SQL Editor.

Do not execute the setup scripts repeatedly against an existing production database without reviewing their contents.

## Step 4: Start Angular

Run:

```bash
npx ng serve
```

Open the local URL printed in the terminal.

Normally:

```text
http://localhost:4200/
```

## Step 5: Build for Production

Run:

```bash
npx ng build
```

---

# 2. Rules

The booking system uses database-driven availability validation.

The frontend displays available slots, but important scheduling rules are enforced by the Supabase database functions and booking logic.

## 2.1 Treatment Duration

Treatments support the following durations:

- 30 minutes
- 60 minutes
- 90 minutes

The duration is determined by the treatment configuration.

The availability engine uses the configured duration when calculating appointment end times and checking resource conflicts.

**Enforcement area:**
- Treatments configuration.
- Database booking availability engine.

## 2.2 Booking Start Times

Appointments can start only on the hour or half-hour.

Valid examples:

```text
09:00
09:30
10:00
10:30
11:00
```

Invalid examples:

```text
09:15
09:20
10:45
```

**Enforcement area:**
- Database availability function.
- Booking validation logic.

## 2.3 Branch Opening Hours

A booking must fall within the selected branch's opening hours.

The system checks:

- Selected branch.
- Selected weekday.
- Branch opening time.
- Branch closing time.
- Branch closed status.

A slot must not extend beyond the branch closing time.

**Enforcement area:**
- Branch opening-hours configuration.
- Database availability engine.

## 2.4 Therapist Working Schedule

A therapist must be working at the selected branch during the requested appointment.

The system checks:

- Therapist assignment.
- Branch assignment.
- Weekday.
- Working start time.
- Working end time.
- Therapist availability.

A therapist who is not scheduled cannot be offered for that appointment.

**Enforcement area:**
- Therapist management.
- Therapist working-hours data.
- Database availability engine.

## 2.5 Therapist Treatment Eligibility

A therapist must be qualified or configured to perform the selected treatment.

The system must not offer an unavailable or ineligible therapist.

**Enforcement area:**
- Therapist and treatment configuration.
- Database availability engine.

## 2.6 Room Capacity

Each treatment room can serve only one client at a time.

The system checks existing bookings before allocating a room.

Two overlapping appointments cannot use the same room.

**Enforcement area:**
- Room configuration.
- Database booking conflict validation.

## 2.7 Room Cleanup Time

Rooms require cleanup time between appointments.

For example:

If a treatment finishes at 10:00 and the required cleanup time is 15 minutes, the room cannot be allocated to another appointment before 10:15.

**Enforcement area:**
- Room/treatment scheduling configuration.
- Database availability engine.

## 2.8 Therapist Buffer Time

Therapists may require buffer time between appointments.

The availability engine considers the configured therapist buffer when checking whether another appointment can be scheduled.

**Enforcement area:**
- Therapist scheduling configuration.
- Database availability engine.

## 2.9 Pending Booking Expiration

A guest booking initially enters a pending-payment state.

The payment window is 10 minutes.

If payment is not completed before expiration:

- The pending booking expires.
- The expired booking should no longer block appointment availability.
- The customer must make a new booking if they still want the appointment.

The system uses a database trigger and expiry function.

**Important database objects:**

- `trigger_booking_expiration`
- `expire_pending_bookings()`
- `get_available_booking_slots()`

A scheduled `pg_cron` job runs the expiry process every minute.

## 2.10 Deposit Policy

The business deposit policy is:

| Client Type | Deposit |
|---|---:|
| Regular client | 30% |
| Active member | 0% |

Active members should not be required to pay a deposit.

**Implementation note:** The active-member 0% deposit rule requires a code correction and verification. Do not assume the current application has already implemented this correctly.

## 2.11 Demo Payment

The current checkout uses simulated payment processing.

The system supports:

- Successful demo payment.
- Failed demo payment.
- Pending booking expiration.
- Booking confirmation after successful demo payment.

No real money is transferred.

**Important database functions:**

```text
create_guest_booking_checkout(...)
guest_process_demo_payment(p_checkout_token, p_outcome)
admin_simulate_demo_payment()
```

---

# 3. Tests That Can Fail

The following scenarios are important tests for verifying the booking engine.

A test should fail whenever the actual result does not match the expected result.

## Test 1: Normal Availability

**Scenario:**

A customer selects:

- Branch: Lumina Central
- Treatment: Basic Facial
- Date: Wednesday, December 9, 2026
- Time: 10:00
- Therapist: Aye Aye Win
- Room: Treatment Room 01

The therapist is scheduled, the branch is open and the room is available.

**Expected result:**

The system returns the valid appointment slot.

**Failure condition:**

The valid appointment is missing or an invalid slot is returned.

**Development status:** Tested successfully during development.

## Test 2: Therapist Not Scheduled

**Scenario:**

A customer searches for an appointment on Monday, December 7, 2026.

Aye Aye Win is not scheduled to work on Monday.

**Expected result:**

Aye Aye Win must not appear as an available therapist for that appointment.

Other therapists may still be available if their schedules and other booking conditions permit.

**Failure condition:**

Aye Aye Win appears as an available therapist despite not being scheduled.

**Development status:** The scenario was checked during development.

## Test 3: Branch Closed

**Scenario:**

A customer searches for a booking outside the branch's opening hours.

**Expected result:**

The system must not return the requested appointment slot.

**Failure condition:**

A slot outside branch operating hours is offered.

## Test 4: Therapist Conflict

**Scenario:**

A therapist already has an appointment during the requested period.

A customer attempts to book another appointment with the same therapist.

**Expected result:**

The conflicting appointment must not be available.

**Failure condition:**

The system allows overlapping appointments for the same therapist.

## Test 5: Room Conflict

**Scenario:**

A room is already allocated to another customer during the requested appointment period.

A second customer attempts to book the same room.

**Expected result:**

The system must prevent the overlapping room allocation.

**Failure condition:**

Two customers receive overlapping bookings in the same room.

**Development status:** Requires final verification.

## Test 6: Cleanup Buffer

**Scenario:**

A room requires 15 minutes of cleanup after a treatment.

The next requested appointment starts immediately after the previous treatment.

**Expected result:**

The next appointment must not be offered until the cleanup period has finished.

**Failure condition:**

The system offers the room before cleanup is complete.

## Test 7: Therapist Buffer

**Scenario:**

A therapist requires a buffer between appointments.

A customer requests another appointment before the buffer has finished.

**Expected result:**

The conflicting appointment must not be available.

**Failure condition:**

The system allows the therapist to be scheduled before the required buffer ends.

## Test 8: Treatment Eligibility

**Scenario:**

A therapist is not configured to perform a selected treatment.

**Expected result:**

The therapist must not be offered for that treatment.

**Failure condition:**

The system offers an ineligible therapist.

## Test 9: Pending Booking Expiration

**Scenario:**

A customer creates a pending booking but does not complete payment within 10 minutes.

**Expected result:**

The booking expires and no longer blocks availability.

**Failure condition:**

The expired pending booking continues blocking the appointment slot.

## Test 10: Successful Demo Payment

**Scenario:**

A customer completes a valid demo checkout before the payment deadline.

**Expected result:**

- Payment attempt is recorded.
- Booking status changes to confirmed.
- Customer receives the booking confirmation result.

**Failure condition:**

The booking remains pending after a successful payment result or becomes confirmed without a valid payment result.

## Test 11: Failed Demo Payment

**Scenario:**

A customer receives a failed demo-payment result.

**Expected result:**

The booking must not be marked confirmed.

**Failure condition:**

The booking becomes confirmed after a failed payment result.

## Test 12: Active Member Deposit

**Scenario:**

An active member creates a booking.

**Expected result:**

The required deposit is 0%.

**Failure condition:**

The system calculates a deposit for an active member.

**Development status:** Requires code correction and verification.

---

# 4. Not Done

The current system focuses on online booking and clinic administration.

The following features are not included in the current implementation or require further work.

| Feature | Status | Reason / Recommended Next Step |
|---|---|---|
| Live payment gateway | Not integrated | Current payment is simulated. Integrate a payment provider and implement secure payment verification. |
| SMS notifications | Not implemented | Add an SMS provider for booking confirmations and reminders. |
| Email notifications | Not implemented | Add transactional email for confirmations, cancellations and reminders. |
| Active-member 0% deposit correction | Requires code update | Correct deposit calculation and test active-member bookings. |
| Full automated regression suite | Needs further work | Add repeatable automated tests for all critical booking rules. |
| Payment reconciliation | Not implemented | Add transaction reconciliation when a real payment gateway is integrated. |
| Refund processing | Not implemented | Implement refund workflows with the selected payment provider. |
| Native mobile application | Not included | The current client experience is web-based. |
| Inventory management | Not included | Outside the current booking system scope. |
| Payroll management | Not included | Outside the current booking system scope. |
| Accounting integration | Not included | Can be considered as a separate integration. |
| Full electronic medical records | Not included | Requires separate requirements, access controls and privacy considerations. |

### Recommended Next Steps

1. Correct and verify the active-member 0% deposit calculation.
2. Complete testing for room conflicts and scheduling buffers.
3. Expand automated booking-rule tests.
4. Integrate a real payment gateway.
5. Implement email and SMS notifications.
6. Perform production security and deployment checks.

### Important Production Limitation

The current demo-payment workflow must not be treated as a live payment system.

A real payment provider, secure transaction verification and payment reconciliation must be implemented before accepting real customer payments.

---

# 5. AI

AI tools were used as development assistance throughout the Lumina Clinics project.

### AI-Assisted Development

AI assistance was used for:

- Planning the system architecture.
- Discussing the database schema and relationships.
- Drafting and reviewing Supabase SQL scripts.
- Developing PostgreSQL functions and triggers.
- Reviewing Row Level Security policies.
- Building Angular components and services.
- Creating PrimeNG user interfaces.
- Debugging Angular and Supabase errors.
- Reviewing booking availability logic.
- Designing booking test scenarios.
- Preparing technical documentation and handover materials.

### Developer Responsibility

AI was used as an assistant during development, not as a replacement for implementation or verification.

The developer reviewed, adapted and tested the generated suggestions against the actual project.

The developer remains responsible for:

- Final source code.
- Database changes.
- Security configuration.
- Booking-rule correctness.
- Testing and deployment.
- Production readiness.

---

# Handover Checklist

- [ ] Confirm Node.js and npm are installed.
- [ ] Configure the correct Supabase project URL.
- [ ] Configure the Supabase anon/public key.
- [ ] Confirm database scripts 001–005 have been applied.
- [ ] Run `npm install`.
- [ ] Run `npx ng serve`.
- [ ] Verify the public booking website.
- [ ] Verify admin dashboard access.
- [ ] Verify branch and treatment management.
- [ ] Verify therapist schedules.
- [ ] Verify booking availability.
- [ ] Verify room conflict prevention.
- [ ] Verify cleanup and therapist buffers.
- [ ] Verify the 10-minute pending-booking expiry.
- [ ] Correct and verify the active-member 0% deposit rule.
- [ ] Confirm demo payment is not represented as live payment.
- [ ] Keep Supabase service-role credentials out of frontend code.
- [ ] Complete production security checks before deployment.

---

**Project:** Lumina Clinics Online Booking and Administration System

**Frontend:** Angular 17

**Backend:** Supabase

**Database:** PostgreSQL

**UI Framework:** PrimeNG
