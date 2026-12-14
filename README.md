
# Restaurant Reservation & Management Platform

CS 554 – Advanced Web Programming
Stevens Institute of Technology

## Project Overview

A full-stack restaurant reservation and management platform designed to connect customers with restaurants and provide restaurant owners with tools to manage their business operations.

The platform is designed to support restaurant discovery, reservations, waitlists, reviews, notifications, and restaurant analytics.

## Technology Stack

### Frontend

- React
- TypeScript
- React Router
- Axios
- Vite
- CSS3

### Backend

- Node.js
- Express.js
- TypeScript
- MongoDB
- Elasticsearch 8.11.0
- Mongoose
- Redis
- JWT Authentication
- Express Validator
- Nodemailer

### Infrastructure

- Docker
- Docker Compose
- Mailpit (local email testing)

## Getting Started

### Prerequisites

- Docker Desktop
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/timahern/cs554-restaurant-platform.git
cd cs554-restaurant-platform
```

Start the application:

```bash
docker compose up -d --build
```

Once MongoDB and Elasticsearch are ready, seed the database and build the search index.

```bash
docker compose exec server npm run seed
docker compose exec server npm run seed:demo
docker compose exec server npm run reindex:restaurants
```

### Application URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:3001 |
| Backend API | http://localhost:3001/api |
| Mailpit | http://localhost:8025 |

## Development Test Accounts

All newly seeded test accounts use the password `password123`.

| Role | Name | Email |
|---|---|---|
| Customer | John Doe | customer@example.com |
| Customer | Jane Smith | customer2@example.com |
| Owner | Mario Rossi | owner@example.com |
| Owner | Sofia Chen | owner2@example.com |

These accounts are intended for local development and demonstration purposes only.

Existing accounts and passwords are preserved when the seed script is executed again.

## Implemented Features

### Authentication and User Management

- User registration and login
- Customer and restaurant owner roles
- JWT-based authentication
- Protected routes
- User profile management

### Restaurant Management

Restaurant owners can:

- Create and manage multiple restaurants.
- Update restaurant names, descriptions, cuisines, and price ranges.
- Manage restaurant addresses and contact information.
- Configure restaurant image URLs.
- Configure weekly business hours.
- Define multiple operating periods within a day.
- Configure closed days.
- Configure reservation duration and restaurant time zone.
- Activate restaurants after meeting activation requirements.
- Switch between restaurants using the restaurant selector.

New restaurants are inactive by default.

Only active restaurants are exposed through the public restaurant API.

### Table Management

Restaurant owners can:

- Create individual tables.
- Create multiple tables using bulk configurations.
- Edit table numbers and seating capacities, subject to booking restrictions.
- Activate and deactivate tables, subject to booking restrictions.
- Delete eligible tables.
- Search tables by table number.
- Filter tables by status and seating capacity.
- View active table counts and total seating capacity.
- View table capacity distributions.

Table numbers must be unique within each restaurant.

### Owner Dashboard

The owner dashboard provides:

- Restaurant selection
- Restaurant overview
- Restaurant creation
- Restaurant settings
- Table management
- Restaurant activation status
- Seating capacity statistics
- Table capacity distribution
- Background data refresh
- Loading and error states

Owners can also view reservations and analytics for the selected restaurant.

### User Experience and Accessibility

- Responsive dashboard layout
- Client-side and server-side input validation
- Unsaved restaurant form change detection
- Navigation and logout confirmation
- Protection against accidental page refresh or closure
- Reusable modal components
- Keyboard navigation within dialogs
- Focus trapping and restoration
- Escape-key dialog dismissal
- Submission-state protection
- Accessible form labels and dialog attributes

## Database Models

### Restaurant

| Field | Description |
|---|---|
| ownerId | Reference to the restaurant owner |
| name | Restaurant name |
| description | Restaurant description |
| cuisine | List of cuisine categories |
| priceRange | Price level from 1 to 4 |
| address | Street, city, state, ZIP code, and country |
| phone | Restaurant phone number |
| email | Optional restaurant email |
| images | List of image URLs |
| businessHours | Weekly operating schedule |
| reservationDuration | Reservation duration in minutes |
| slotInterval | Reservation slot interval |
| timezone | Restaurant time zone |
| isActive | Restaurant activation status |
| createdAt | Creation timestamp |
| updatedAt | Last update timestamp |

### Table

| Field | Description |
|---|---|
| restaurantId | Reference to the associated restaurant |
| tableNumber | Unique table identifier within a restaurant |
| capacity | Maximum seating capacity |
| isActive | Table availability status |
| createdAt | Creation timestamp |
| updatedAt | Last update timestamp |

### Database Relationships

- One owner can manage multiple restaurants.
- One restaurant can contain multiple tables.
- Each table belongs to exactly one restaurant.

A compound unique index on `restaurantId` and `tableNumber` prevents duplicate table numbers within the same restaurant.

## API Documentation

All endpoints are relative to `/api`.

### Restaurant Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | /restaurants | Public | Retrieve active restaurants |
| GET | /restaurants/:id | Public | Retrieve an active restaurant |
| GET | /restaurants/mine | Owner | Retrieve restaurants owned by the current user |
| GET | /restaurants/:id/manage | Owner | Retrieve restaurant management details |
| POST | /restaurants | Owner | Create a restaurant and its initial tables |
| PUT | /restaurants/:id | Owner | Update restaurant information |
| PATCH | /restaurants/:id/status | Owner | Update restaurant activation status, subject to restrictions |

### Table Endpoints

Base path: `/restaurants/:restaurantId/tables`

| Method | Endpoint | Description |
|---|---|---|
| GET | / | Retrieve restaurant tables |
| GET | /summary | Retrieve active table statistics |
| POST | / | Create an individual table |
| POST | /bulk | Create multiple tables |
| PUT | /:tableId | Update table information |
| PATCH | /:tableId/status | Update table status |
| DELETE | /:tableId | Delete an eligible table |

All table management endpoints require owner authentication and restaurant ownership verification.

### Example: Create a Table

```json
{
  "tableNumber": "VIP01",
  "capacity": 8
}
```

### Example: Bulk Create Tables

```json
{
  "configurations": [
    {
      "capacity": 2,
      "quantity": 4
    },
    {
      "capacity": 4,
      "quantity": 6
    },
    {
      "capacity": 6,
      "quantity": 2
    }
  ]
}
```

## Business Rules

### Restaurant Activation

A restaurant must satisfy the following conditions before activation:

- At least one active table.
- At least one operating day.
- Valid restaurant information and business hours.

### Business Hours

- Each restaurant has a seven-day weekly schedule.
- Closed days cannot contain operating periods.
- Open days must contain at least one operating period.
- Operating periods cannot overlap.
- Overnight operating periods are not currently supported.

### Reservation Configuration

- Reservation slots use a fixed 30-minute interval.
- Reservation duration must be between 30 and 240 minutes.
- Reservation duration must be a multiple of 30 minutes.
- Restaurant time zones must be valid.

### Table Configuration

- Seating capacity must be a positive integer.
- Table numbers must be unique within a restaurant.
- Table numbers are normalized to uppercase.
- Bulk creation supports up to 200 tables per request.
- Active table statistics exclude inactive tables.

## Security and Data Integrity

### Authentication and Authorization

Restaurant and table management endpoints require authenticated restaurant owners.

Ownership verification prevents owners from accessing or modifying restaurants belonging to other users.

Public restaurant endpoints exclude inactive restaurants and internal owner identifiers.

### Input Validation

Both frontend and backend validation are implemented to prevent invalid restaurant information, operating schedules, table configurations, and malformed identifiers.

Backend validation remains authoritative.

### Redis Concurrency Control

Restaurant-level Redis locks serialize supported restaurant and table management write operations.

The locking mechanism uses:

- Restaurant-specific lock keys
- Unique lock ownership tokens
- Lock expiration
- Acquisition timeout and retry handling
- Token-verified lock release

Database unique indexes provide additional protection against duplicate table numbers.

### Failure Handling

Restaurant creation and bulk table creation include compensating cleanup operations to remove newly created records when supported operations fail.

These operations are not equivalent to atomic MongoDB transactions.

## Seed Data

The seed script creates four development users and six fictional restaurants.

| Restaurant | Cuisine | Owner | Initial Status |
|---|---|---|---|
| Mario's Italian Bistro | Italian | Mario | Active |
| Hudson Steakhouse | American | Mario | Active |
| Morning Brew Cafe | Cafe | Mario | Inactive |
| Seoul Kitchen | Korean | Sofia | Active |
| Sakura Dining | Japanese | Sofia | Active |
| Golden Dragon | Chinese | Sofia | Active |

The seed data includes different seating capacities, reservation durations, operating hours, closed days, and split operating periods.

The seed script preserves existing users, restaurants, and tables. Repeated sequential execution skips existing users and restaurants identified by their seed lookup fields.

## Development and Testing

### Backend TypeScript Check

```bash
docker compose exec server npx tsc --noEmit
```

### Frontend TypeScript Check

```bash
docker compose exec client npx tsc --noEmit
```

### Production Build

```bash
docker compose exec server npm run build
docker compose exec client npm run build
```

### Manual Testing

Restaurant and table management testing covers:

- Restaurant creation and updates
- Restaurant activation
- Restaurant ownership verification
- Table creation and updates
- Bulk table creation
- Duplicate table number prevention
- Table status changes and deletion
- Input validation
- Concurrent table management requests
- Dashboard data synchronization
- Unsaved form change protection
- Modal keyboard accessibility
- Repeated seed execution

## Reservation & Availability

Customers can browse active restaurants, see open times for a date and party size, and book a table. Tables are assigned automatically, and the system prevents double-booking even when many people book the same slot at once.

### Customer features

- Restaurant list (`/restaurants`) and detail page with hours and a booking panel (`/restaurants/:id`)
- Live availability: pick a date and party size, view available reservation times, and join waitlists for fully booked slots.
- Book with optional special requests (allergies, celebrations, etc.)
- My Reservations (`/reservations`): upcoming and past/cancelled tabs
- Modify date, time, party size or special requests; if the new time is unavailable the original booking is kept
- Cancel an upcoming reservation

### Owner features (Dashboard → Reservations)

- Day view with previous/next/today navigation and status filter
- Daily summary: expected covers, confirmed, completed, no-shows, cancelled
- Guest contact details and special requests
- Move a reservation to another table (only tables that fit and are free)
- Mark completed or no-show once a reservation has started (with undo)
- Cancel with an optional reason shown to the guest
- Refreshes every 60 seconds

### How availability works

- Slots start every 30 minutes (the restaurant's `slotInterval`) within each operating period.
- A reservation lasts the restaurant's `reservationDuration` and **must finish by closing time**. For a 17:00–22:00 period with 90-minute seatings, the last slot is 20:30.
- Bookings open up to **60 days** ahead and must start at least **15 minutes** from now (`BOOKING_WINDOW_DAYS`, `MIN_LEAD_MINUTES` in `reservationService.ts`).
- All dates and times are in the **restaurant's time zone**. Each reservation stores its local `date`/`time` plus absolute `startTime`/`endTime` instants; overlap checks use the instants, so daylight-saving changes are handled. Times skipped by DST are not offered.
- A party is seated at a single table (tables are not combined). The largest active table sets the maximum party size.

### Table assignment

Best fit: the **smallest active table that seats the party** and is free for the whole reservation window (ties broken by table number). This keeps large tables free for large parties. When a reservation is modified, it keeps its current table if that table still fits and is free.

### Double-booking prevention

Two reservations on the same table conflict if `start₁ < end₂` and `start₂ < end₁`. Only `confirmed` reservations hold a table; cancelled, completed and no-show reservations release it.

Every booking, modification, cancellation, status change and table move runs inside the **same Redis restaurant lock that Part 2 uses** for table management (`withRestaurantLock`). The availability check and the insert therefore happen one at a time per restaurant, which is what prevents double-booking on a standalone MongoDB without transactions. Because the lock is shared, a table also cannot be deactivated or resized halfway through a booking.

A guest also cannot hold two overlapping confirmed reservations.

### Reservation statuses

| Status | Holds table | Set by |
|---|---|---|
| `confirmed` | Yes | Booking; owner "Undo" |
| `cancelled` | No | Guest (before start) or owner (any time) |
| `completed` | No | Owner, after the start time |
| `no_show` | No | Owner, after the start time |

### Reservation model

| Field | Description |
|---|---|
| restaurantId, tableId, userId | References |
| partySize | 1–50 |
| date, time | Local `YYYY-MM-DD` / `HH:mm` in the restaurant's time zone |
| startTime, endTime | Absolute instants used for overlap checks |
| durationMinutes | Duration at booking time (later changes to the restaurant default do not affect it) |
| status | `confirmed`, `cancelled`, `completed`, `no_show` |
| specialRequests | Up to 500 characters |
| cancelledAt, cancelledBy, cancellationReason | Set on cancellation |

Indexes cover table overlap checks, the owner day view, upcoming-reservation counts and the customer's list.

### Reservation endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | /restaurants/:restaurantId/availability?date=&partySize= | Public | Bookable times for a date and party size |
| POST | /reservations | Customer | Book (`restaurantId`, `date`, `time`, `partySize`, `specialRequests?`) |
| GET | /reservations/mine?scope=upcoming\|past\|all | Signed in | Current user's reservations |
| GET | /reservations/:id | Guest or restaurant owner | One reservation |
| PUT | /reservations/:id | Guest | Change `date`, `time`, `partySize`, `specialRequests` |
| PATCH | /reservations/:id/cancel | Guest or restaurant owner | Cancel (`reason?`) |
| GET | /restaurants/:restaurantId/reservations?date=&status= | Owner | Day view with summary (defaults to today) |
| PATCH | /reservations/:id/status | Owner | `completed`, `no_show`, or `confirmed` (undo) |
| PATCH | /reservations/:id/table | Owner | Move to another table (`tableId`) |

Conflicts (slot just taken, overlapping booking, table busy) return **409**; validation problems return **400**. Reservations belonging to someone else return 404.

Availability responses are cached in Redis for 60 seconds. Every reservation or table change bumps a per-restaurant version number, so a stale entry is never served after a change; bookings always re-check under the lock regardless of the cache.

### Integration with Restaurant & Table Management

The temporary restrictions in Part 2 are replaced with real checks (run inside the existing restaurant lock):

| Action | Rule |
|---|---|
| Reduce table capacity | Blocked if an upcoming reservation on that table has a larger party |
| Deactivate table | Blocked if the table has upcoming reservations, or it is the last active table of an active restaurant |
| Delete table | Blocked if the table has any reservation history (deactivate instead), or it is the last active table of an active restaurant |
| Deactivate restaurant | Blocked if there are upcoming reservations |
| Change business hours | Blocked if an upcoming reservation would fall outside the new hours |
| Change reservation duration | Allowed; applies to new bookings only |
| Change time zone | Blocked if there are upcoming reservations |

The matching client-side locks in the owner dashboard were removed; the server's message explains why an action is blocked.

### Events for waitlist & notifications (Part 4)

`server/src/services/reservationEvents.ts` emits `reservation:created`, `reservation:modified`, `reservation:cancelled` and `reservation:statusChanged` after each change is saved and the lock is released:

```ts
import { reservationEvents } from "../services/reservationEvents";

reservationEvents.on("reservation:cancelled", ({ reservation, cancelledBy }) => {
  // e.g. promote the next waitlisted party, send an email
});
```

`getAvailability`, `findAvailableTable` and `createReservation` are exported from `reservationService.ts` for promoting waitlisted parties.

### Testing

Unit tests (time zones, DST, slot generation, and the booking lock against Redis):

```bash
docker compose exec server npm test
```

End-to-end API test against the running stack. It registers throwaway customers, fires simultaneous bookings at one slot to confirm exactly one booking per available table, exercises modify/cancel and the Part 2 integration rules, then cancels everything it created:

```bash
docker compose exec server npm run seed
docker compose exec server npm run test:e2e
```

### Limitations

- Tables are not combined for large parties.
- No buffer time between seatings.
- Owners cannot yet create bookings for walk-ins or phone calls.
- Under very heavy simultaneous load on a single restaurant, a request can wait more than 5 seconds for the lock and receive a 409 "try again".

## Search, Reviews, and Analytics

### Customer features

- Search active restaurants by keyword, city, cuisine, price range and minimum rating. Sort by relevance, rating or price (low to high).
- After a completed reservation, a customer can post one review per restaurant with a 1–5 star rating and a 1–500 character comment.
- Only the author can edit or delete a review. Undoing a completed visit keeps the review, but posting again after deletion requires a completed visit.
- Rating changes appear on the next search without reindexing. A minimum rating excludes restaurants with no reviews.

### Owner features (Dashboard → Analytics)

Owners can view daily counts by reservation status for their own restaurants, including inactive ones. Reports use the local dining date and cover the last 7 days by default, the last 30 days or a custom range of 1–90 days.

| Metric | Calculation |
|---|---|
| Expected covers | Guests on confirmed and completed reservations |
| Completed covers | Guests on completed reservations |
| Cancellation rate | Cancelled / total reservations |
| No-show rate | No-shows / (completed + no-shows) |
| All-time rating | Average and count of all current reviews, regardless of date range |

Rates use totals for the selected period. A dash indicates a zero denominator.

### API endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | /restaurants/search | Public | Search with `q`, `city`, `cuisine`, `priceRange`, `minRating`, `sort`, `page` and `limit` |
| GET | /restaurants/:restaurantId/reviews | Public | Paginated reviews and overall rating |
| POST | /restaurants/:restaurantId/reviews | Customer | Add a review after a completed visit |
| PUT | /restaurants/:restaurantId/reviews/:reviewId | Author | Update rating and comment |
| DELETE | /restaurants/:restaurantId/reviews/:reviewId | Author | Delete a review |
| GET | /restaurants/:restaurantId/analytics?from=&to= | Owner | Daily and period totals, plus all-time rating |

### Seed data and testing

`seed:demo` adds **Harbor Grill** to Mario's account with five reservations and no reviews. Both seeded customers have completed visits. The script prints the three report dates and reuses the same sample on later runs.

Run the end-to-end test after [installation](#installation). It creates and cleans up its own users, restaurants, reservations and reviews.

```bash
docker compose exec server npm run test:e2e:search-reviews
```

### Limitations

- Restaurant updates can take a moment to appear in Elasticsearch. If search is unavailable, use **Browse all**. After recovery, run `docker compose exec server npm run reindex:restaurants` to sync missed changes.
- Search checks ratings for all matches before pagination, so broad searches use more memory.



## Waitlist and Notifications

The waitlist system allows customers to request fully booked
reservation slots and automatically receive reservations when
suitable tables become available.

### Customer Features

- Join a waitlist directly from a restaurant's booking page.
- View fully booked slots separately from available reservation slots.
- Confirm consent to automatic reservation creation.
- View personal waitlist entries through My Waitlist (`/waitlist`).
- Leave an active waitlist.
- Track waiting, processing, promoted, cancelled, and expired statuses.
- Receive in-app and email notifications for waitlist events.
- View unread notification counts through the navigation bar.
- Mark individual notifications or all notifications as read.
- Access automatically created reservations through My Reservations.

### Owner Features

The owner waitlist dashboard (`/dashboard/waitlist`) provides:

- Waitlist entries for the selected restaurant.
- Guest names and contact information.
- Requested reservation dates, times, and party sizes.
- Waitlist creation timestamps and current statuses.
- Summary counts by waitlist status.
- Date and status filtering.
- Manual data refresh.
- Integration with the existing restaurant selector.

Restaurant owners can only access waitlist entries belonging
to restaurants they own.

### Waitlist Model

| Field | Description |
|---|---|
| userId | Reference to the customer |
| restaurantId | Reference to the restaurant |
| date | Requested reservation date (YYYY-MM-DD) |
| time | Requested reservation time (HH:mm) |
| partySize | Number of guests |
| status | Current waitlist status |
| reservationId | Reference to the automatically created reservation |
| promotedAt | Time of successful promotion |
| createdAt | Time the customer joined the waitlist |
| updatedAt | Last update timestamp |

### Waitlist Statuses

| Status | Description |
|---|---|
| waiting | Customer is waiting for a suitable table |
| processing | Entry has been claimed for automatic promotion |
| promoted | A confirmed reservation has been created |
| cancelled | Customer has voluntarily left the waitlist |
| expired | Requested time is no longer eligible for booking |

### Automatic Promotion

The waitlist promotion service listens for reservation
cancellation, modification, and status-change events.

When availability may have changed:

1. Retrieve waiting entries in chronological order.
2. Check expiration using the restaurant's local time zone.
3. Check current table availability and party size.
4. Atomically claim an eligible entry by setting its status
   to processing.
5. Create a reservation through the existing reservation service.
6. Update the waitlist entry to promoted and store the
   reservation reference.
7. Generate in-app and email notifications.

The promotion service uses restaurant-specific Redis locks
and the existing reservation engine to coordinate concurrent
operations and prevent duplicate table bookings.

Eligible customers are processed in first-in, first-out order.
Customers whose party sizes cannot currently be accommodated
remain on the waitlist.

### Background Sweep

A background service runs every 60 seconds to:

- Expire waiting requests that no longer meet the minimum
  reservation lead time.
- Promote eligible customers when suitable tables become available.
- Recover waiting requests when reservation lifecycle events
  are missed.

The sweep runs when the server starts and prevents overlapping
sweep executions within the same server process.

### Notifications

Notifications are stored in MongoDB and associated with
individual customers and waitlist entries.

Supported notification types:

| Type | Trigger |
|---|---|
| waitlist_joined | Customer joins a waitlist |
| waitlist_promoted | Automatic reservation is confirmed |
| waitlist_cancelled | Customer leaves a waitlist |
| waitlist_expired | Waitlist request expires |

The customer notification panel refreshes every 15 seconds,
when navigating between pages, and when opening the panel.

A compound unique index on waitlistId and notification type
prevents duplicate notifications for the same event.

### Email Integration

Email notifications use Nodemailer with SMTP configuration.

Docker Compose includes Mailpit for local development and
email testing. Emails can be inspected without sending
messages to external email addresses.

Mailpit interface: http://localhost:8025

| Environment Variable | Description |
|---|---|
| SMTP_HOST | SMTP server hostname |
| SMTP_PORT | SMTP server port |
| SMTP_SECURE | Whether to use an implicit TLS connection |
| SMTP_FROM | Sender email address |
| SMTP_USER | Optional SMTP username |
| SMTP_PASS | Optional SMTP password |

Email delivery is optional. The waitlist and in-app
notification features remain available when SMTP is not
configured.

### Waitlist API Endpoints

All endpoints are relative to `/api`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | /waitlist | Customer | Join a fully booked reservation slot |
| GET | /waitlist/mine | Customer | Retrieve personal waitlist entries |
| DELETE | /waitlist/:id | Customer | Cancel a personal waiting entry |
| GET | /waitlist/restaurant/:restaurantId | Owner | Retrieve waitlist entries for an owned restaurant |

The owner endpoint supports optional `date` and `status`
query parameters.

### Notification API Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | /notifications | Authenticated | Retrieve personal notifications and unread count |
| GET | /notifications/unread-count | Authenticated | Retrieve unread notification count |
| PATCH | /notifications/:id/read | Authenticated | Mark a personal notification as read |
| PATCH | /notifications/read-all | Authenticated | Mark all personal notifications as read |

### Example: Join a Waitlist

```json
{
  "restaurantId": "<restaurant-id>",
  "date": "2026-12-23",
  "time": "18:00",
  "partySize": 6
}
```

The requested slot must be valid and fully booked.

### Security and Data Integrity

- Waitlist management requires JWT authentication.
- Customer operations are restricted to personal waitlist entries.
- Owner operations require restaurant ownership verification.
- Notification access and updates are restricted to the
  authenticated user's records.
- Duplicate active waitlist entries for the same customer,
  restaurant, date, and time are prevented.
- Customers cannot join a waitlist for an available slot.
- Customers cannot join a waitlist that overlaps an existing
  confirmed reservation.
- Redis locks coordinate concurrent waitlist operations.
- Atomic status updates prevent multiple workers from claiming
  the same waiting entry.

### Testing

Manual functional and integration testing covers:

- Waitlist creation, retrieval, and cancellation.
- Duplicate waitlist prevention.
- Automatic promotion following reservation cancellation.
- FIFO promotion for customers requesting identical slots.
- Concurrent duplicate waitlist submissions.
- Prevention of duplicate reservations and notifications
  in the tested promotion scenarios.
- Automatic expiration.
- Background promotion without reservation events.
- Customer and owner authorization.
- Cross-customer data isolation.
- In-app notification read and unread functionality.
- Email delivery through Mailpit.
- Customer and owner frontend functionality.

Existing backend unit tests and reservation, search, review,
and analytics end-to-end tests were also run successfully.

### Limitations

- Automatic promotion and reservation creation are not part
  of a single MongoDB transaction.
- Unexpected server termination during promotion may leave
  an entry in the processing state.
- The background sweep recovers waiting entries but does not
  automatically reconcile interrupted processing entries.
- Email delivery is best-effort and does not currently
  implement persistent delivery retries.
- Notification updates use polling instead of WebSockets.
- Direct reservation requests may compete with waitlist
  promotions for newly available tables.
- Waitlist retrieval is limited to 200 entries per request.
- Notification retrieval is limited to the latest 100 entries.
- Owner dashboard summary counts represent loaded entries
  rather than unrestricted database totals.
- Owners can monitor waitlist requests but cannot manually
  promote customers.

## Known Limitations and Integration Requirements

The reservation integration points previously listed here (restaurant deactivation, booking-setting changes, table capacity changes, table deactivation and deletion, and shared concurrency control) are now handled by the Reservation & Availability module. See [Integration with Restaurant & Table Management](#integration-with-restaurant--table-management).

Redis locks currently use a fixed expiration period without automatic renewal.

Unsaved change protection covers common navigation actions but does not intercept every browser history or programmatic navigation event.

The seed script does not support concurrent execution or automatic repair of incomplete existing restaurant records.

Reservation management, waitlist management, notifications, reviews, search, and analytics are separate project modules.

## Team Contributions

### Part 1 – Authentication and User Management

- Authentication
- User registration and login
- User roles and profiles
- Initial application infrastructure

### Part 2 – Restaurant and Table Management

Contributor: Jou-Chun Lai

- Restaurant and table database models
- Restaurant and table REST APIs$$
- Restaurant ownership verification
- Frontend and backend input validation
- Redis-based concurrency control
- Compensating cleanup and error handling
- Owner dashboard architecture
- Restaurant creation and settings
- Business hours configuration
- Restaurant activation
- Table management and bulk creation
- Restaurant selection and dashboard statistics
- Background data synchronization
- Unsaved form change protection
- Reusable accessible modal components
- Non-destructive restaurant and table seed data
- Manual functional and integration testing

### Part 3 – Reservation and Availability

Contributor: Dev Shah

- Reservation model, availability engine and time-zone handling
- Best-fit automatic table assignment
- Double-booking prevention using the shared restaurant lock
- Booking, modification and cancellation APIs and UI
- Owner reservation dashboard (day view, table moves, completed/no-show)
- Reservation conflict checks for restaurant and table management
- Reservation lifecycle events for waitlist and notifications
- Unit and end-to-end tests


### Part 4 – Waitlist and Notifications

Contributor: Abdul-Rahim Shahad

- Waitlist and notification database models
- Waitlist management REST APIs
- Backend input validation and authorization
- Duplicate active waitlist prevention
- Automatic FIFO waitlist promotion
- Reservation lifecycle event integration
- Redis-based concurrency control
- Atomic waitlist status transitions
- Background expiration and promotion recovery
- In-app notification generation
- Notification read and unread management
- Nodemailer SMTP integration
- Mailpit development email service
- Customer waitlist management page
- Fully booked slot waitlist integration
- Notification bell and dropdown panel
- Restaurant owner waitlist dashboard
- Date and status filtering
- Functional, authorization, concurrency, and integration testing
- Technical documentation


### Part 5 – Search, Reviews, and Analytics

- Elasticsearch restaurant indexing, search, filters and recovery
- Customer reviews, booking eligibility and shared rating summaries
- Owner reports by local dining date and all-time rating
- Repeatable demonstration data, unit tests and end-to-end API tests
