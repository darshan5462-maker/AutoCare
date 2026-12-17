# AutoCare — Vehicle Service & Maintenance Management System

> **Smart Vehicle Care. Simplified Maintenance.**

AutoCare is a full-stack **MERN (MongoDB, Express.js, React, Node.js)** SaaS platform designed for modern automotive service centres and NoSQL DBMS demonstrations. It connects vehicle owners and workshop staff through a unified workflow covering vehicle registration, capacity-aware appointment booking, job card lifecycle management, atomic spare parts inventory control, GST invoicing with PDF generation, multi-payment tracking, automated date/odometer maintenance reminders, and live MongoDB Aggregation analytics.

---

## 1. Project Introduction

Automotive workshops often rely on disconnected spreadsheets, paper job cards, and manual billing, causing delays in repair visibility, stock mismatches, and missed preventive maintenance schedules. **AutoCare** digitizes the entire service bay lifecycle with dual portals:

- **Staff Workshop Suite**: Complete operational control over customers, vehicles, appointments, job cards, embedded tasks & parts, inventory movements, GST invoices, payments/refunds, maintenance alerts, audit logs, business reports, and an interactive **NoSQL DBMS Demonstration** console.
- **Customer Owner Portal**: Self-service vehicle garage, online appointment booking, live 7-stage service tracking, itemized service history, downloadable PDF tax invoices, and proactive maintenance alerts.

---

## 2. Problem Statement

Traditional vehicle service centres face:
1. Lack of real-time visibility into repair progress and technician task assignments.
2. Inventory discrepancies when spare parts are issued or returned without atomic stock locking.
3. Manual calculation errors in labour, spare parts, discounts, and GST billing.
4. No automated mechanism to detect upcoming or overdue servicing based on **both calendar dates and odometer readings**.
5. Difficulty demonstrating real-world NoSQL document modeling (embedded subdocuments vs. normalized references) and server-side analytical aggregations.

---

## 3. Proposed Solution

AutoCare solves these challenges using a **hybrid MongoDB data model**:
- **Referenced Collections** (`users`, `vehicles`, `appointments`, `spareparts`, `inventorytransactions`, `payments`, `notifications`, `maintenanceReminders`, `auditLogs`) for independently queried, high-cardinality entities.
- **Embedded Subdocuments** inside `serviceRecords` (`tasks[]`, `partsUsed[]`, and `invoice{}`) for atomic single-document reads, immutable historical billing snapshots, and array operator demonstrations (`$push`, `$pull`, positional `$`, `arrayFilters`).
- **ACID MongoDB Transactions** for multi-document mutations (converting appointments to job cards, issuing/returning spare parts with inventory transaction logs, recording payments and refunds).
- **Scheduled & Event-Driven Reminders** via `node-cron` + immediate odometer update hooks using MongoDB `$or`, `$lte`, and `$expr`.

---

## 4. Main Features

- **JWT Authentication & RBAC**: Role-based middleware (`staff`, `customer`), ownership enforcement on customer routes, bcrypt password hashing, session expiration handling, and a **Demo Role Switcher** that authenticates via the real backend.
- **Staff Dashboard**: 8 live KPI cards, 6 Recharts visualizations powered by MongoDB aggregations, and 6 live activity feeds.
- **Customer & Vehicle Management**: Full CRUD, dependency-safe deletion, registration number uniqueness, non-decreasing odometer validation, Multer image uploads, and maintenance threshold tracking.
- **Capacity-Aware Appointments**: Configurable per-slot and daily bay limits, customer rescheduling/cancellation, staff approval/rejection, and atomic one-time conversion into job cards.
- **Central Job Card Workspace**: 7-stage visual progress stepper, nested task CRUD (`$push`, `$`, `$pull`), nested spare parts CRUD with negative-stock prevention and stock restoration.
- **Spare Parts & Inventory**: Valuation metrics, low-stock alerts, stock-in/out/adjustment/return ledger.
- **GST Tax Invoices & Payments**: Server-side calculation (`Labour + Parts + Additional - Discount + GST`), PDFKit PDF downloads, print view, partial/full payments, duplicate transaction reference prevention, and audited refunds.
- **Maintenance Reminder Engine**: Date threshold (`<= 15 days`), odometer threshold (`nextServiceDueOdometer - currentOdometer <= 500`), overdue classification, and automatic next-cycle scheduling on service completion.
- **NoSQL DBMS Demonstration Console**: Live execution view of 8 aggregation pipelines, advanced queries, and embedded document operators for technical evaluation/viva.

---

## 5. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router DOM v6, Axios, Lucide React, Recharts, Framer Motion, React Hook Form, Zod, React Hot Toast, Day.js |
| **Backend** | Node.js, Express.js, Mongoose ODM, JSON Web Tokens (JWT), bcryptjs, Zod, Node-Cron, Helmet, Express Rate Limit, CORS, Multer, PDFKit |
| **Database** | MongoDB 8.x / MongoDB Atlas (Aggregation Pipelines, Compound & Partial Unique Indexes, ACID Replica-Set Transactions) |
| **Testing** | Jest, Supertest (running against a real ephemeral MongoDB replica set) |

---

## 6. System Architecture

```
+-----------------------+         HTTPS / JSON (JWT)        +-----------------------------+
|  React + Vite Client  |  <----------------------------->  |   Express.js REST API       |
|  - Staff Suite        |                                   |   - Helmet / RateLimit      |
|  - Customer Portal    |                                   |   - Auth & Ownership Guard  |
|  - Recharts & PDF     |                                   |   - Zod Validation          |
+-----------------------+                                   |   - PDFKit & Node-Cron      |
                                                            +--------------+--------------+
                                                                           |
                                                              Mongoose ODM | ACID Transactions
                                                                           v
                                                            +-----------------------------+
                                                            |   MongoDB / Atlas Cluster   |
                                                            |   10 Core Collections       |
                                                            |   + Atomic Sequence Counter |
                                                            +-----------------------------+
```

---

## 7. Folder Structure

```text
AutoCare/
├── package.json                  # Monorepo root scripts (dev, seed, test, build)
├── render.yaml                   # Render backend deployment blueprint
├── client/                       # React + Vite frontend
│   ├── vercel.json               # Vercel SPA rewrite configuration
│   ├── .env.example
│   └── src/
│       ├── components/           # Reusable UI primitives, ServiceStepper, ErrorState
│       ├── context/              # AuthContext, ThemeContext
│       ├── dashboards/           # StaffDashboard, CustomerDashboard
│       ├── layouts/              # DashboardLayout (sidebar, topbar, search, notifications)
│       ├── pages/
│       │   ├── auth/             # LoginPage (with Demo Switcher), RegisterPage
│       │   ├── common/           # ProfilePage
│       │   ├── customer/         # BookService, CustomerAppointments, Services, History
│       │   └── staff/            # Customers, Vehicles, Appointments, JobCards, Inventory,
│       │                         # Invoices, Payments, Maintenance, Reports, NoSqlDemo, AuditLogs
│       ├── routes/               # ProtectedRoute
│       ├── services/             # Axios instance + interceptors
│       └── utils/                # Formatters, status badge mappings
└── server/                       # Express + Mongoose backend
    ├── config/                   # env.js, db.js (connect + runInTransaction)
    ├── controllers/              # Route handlers per domain
    ├── jobs/                     # reminderJob.js (node-cron)
    ├── middleware/               # auth.js, validate.js, errorHandler.js, upload.js
    ├── models/                   # 10 Mongoose schemas + Counter
    ├── routes/                   # Modular Express routers
    ├── seeders/                  # seedData.js
    ├── services/                 # maintenanceService, pdfService, auditService, notificationService
    ├── tests/                    # setup.js (replica-set mongod), autocare.test.js
    ├── utils/                    # ApiError, asyncHandler, sanitize, sequence, calculations
    ├── validators/               # Zod request validation schemas
    ├── app.js
    ├── server.js
    └── seed.js
```

---

## 8. MongoDB Collection Design

1. **`users`**: Stores both `staff` and `customer` accounts (`role` discriminator, unique `email`, bcrypt `passwordHash` excluded by default).
2. **`vehicles`**: Stores vehicle specifications, unique `registrationNumber`, `currentOdometer`, `nextServiceDueDate`, `nextServiceDueOdometer`, `insuranceExpiryDate`, referencing `users` via `customerId`.
3. **`appointments`**: Stores booking slots (`appointmentNumber`, `preferredDate`, `preferredTime`, `status`, `convertedJobCardId`), referencing `customerId`, `vehicleId`, and `assignedStaff`.
4. **`serviceRecords`**: Central job card collection (`jobCardNumber`, `serviceStatus`, embedded `tasks[]`, embedded `partsUsed[]`, embedded `invoice{}`). Uses a partial unique index on `appointmentId` so one appointment can never spawn two job cards.
5. **`spareparts`**: Inventory catalog (`partCode` unique, `purchasePrice`, `sellingPrice`, `availableQuantity`, `minimumStockLevel`).
6. **`inventorytransactions`**: Immutable ledger of `Stock In`, `Stock Out`, `Adjustment`, and `Return` events linked to `sparePartId` and `serviceRecordId`.
7. **`payments`**: Transaction records (`paymentId`, `invoiceNumber`, `amount`, `paymentMethod`, `transactionReference` partial unique index, `type: Payment | Refund`).
8. **`notifications`**: User-scoped in-app alerts with `(userId, dedupeKey)` partial unique index to prevent duplicate reminders.
9. **`maintenanceReminders`**: Tracks `Due by Date`, `Due by Odometer`, `Overdue by Date`, `Overdue by Odometer`, and `Insurance Expiry` alerts with active deduplication index.
10. **`auditLogs`**: Immutable security and operational audit trail.
11. **`counters`**: Atomic `$inc` sequence generator for `APT-YYYY-XXXX`, `JC-YYYY-XXXX`, `INV-YYYY-XXXX`, and `PAY-YYYY-XXXX`.

---

## 9. Entity Relationships

- **One-to-Many (Referenced)**:
  - `User (Customer)` `1 : N` `Vehicle` (`vehicles.customerId`)
  - `User (Customer)` `1 : N` `Appointment` (`appointments.customerId`)
  - `Vehicle` `1 : N` `ServiceRecord` (`serviceRecords.vehicleId`)
  - `ServiceRecord` `1 : N` `Payment` (`payments.serviceRecordId`)
  - `SparePart` `1 : N` `InventoryTransaction` (`inventorytransactions.sparePartId`)
- **One-to-One (Referenced with Partial Unique Index)**:
  - `Appointment` `1 : 1` `ServiceRecord` (`serviceRecords.appointmentId`)
- **One-to-Many / One-to-One (Embedded)**:
  - `ServiceRecord` embeds `tasks[]`, `partsUsed[]`, and `invoice{}`.

---

## 10. Embedded Document Explanation (DBMS Viva Notes)

In MongoDB, choosing **embedding vs. referencing** balances read locality against document growth:
- **Why `tasks[]` and `partsUsed[]` are embedded in `serviceRecords`**: A job card typically has 2–15 tasks and 1–15 parts. Embedding allows the entire job card, repair checklist, and bill breakdown to be fetched in a single read without `$lookup` joins, and preserves historical unit prices at the time of service even if the spare part catalog price changes later.
- **Why `invoice{}` is embedded in `serviceRecords`**: A job card has at most one final tax invoice snapshot, so embedding guarantees atomic consistency between task/part edits and invoice totals.
- **Why `payments` is a separate collection**: An invoice can receive multiple partial installments and refunds over time; storing payments separately keeps `serviceRecords` bounded and simplifies financial reconciliation queries.

---

## 11. CRUD Demonstration

- **Insert**: `User.create(...)`, `Vehicle.create(...)`, `ServiceRecord.create(...)`
- **Find & Filter**: `Vehicle.find({ registrationNumber })`, `ServiceRecord.find({ serviceStatus, checkInDate: { $gte, $lte } })`
- **Update (Nested Arrays)**:
  - `$push`: `ServiceRecord.findByIdAndUpdate(id, { $push: { tasks: newTask } })`
  - Positional `$`: `ServiceRecord.findOneAndUpdate({ _id: id, 'tasks._id': taskId }, { $set: { 'tasks.$.taskStatus': 'Done' } })`
  - `arrayFilters`: `ServiceRecord.updateOne({ _id: id }, { $set: { 'partsUsed.$[elem].quantity': qty } }, { arrayFilters: [{ 'elem._id': partId }] })`
- **Delete**:
  - `$pull`: `ServiceRecord.findOneAndUpdate({ _id: id }, { $pull: { tasks: { _id: taskId } } })`
  - Referential integrity check before `User.deleteOne()` / `Vehicle.deleteOne()` / `SparePart.deleteOne()`.

---

## 12. MongoDB Query Examples

```javascript
// 1. Upcoming or overdue maintenance using $or, $lte, and $expr arithmetic
Vehicle.find({
  $or: [
    { nextServiceDueDate: { $ne: null, $lte: fifteenDaysFromNow } },
    { $expr: { $lte: [{ $subtract: ['$nextServiceDueOdometer', '$currentOdometer'] }, 500] } },
    { insuranceExpiryDate: { $ne: null, $lte: fifteenDaysFromNow } },
  ],
});

// 2. Low-stock inventory check comparing two document fields
SparePart.find({ $expr: { $lte: ['$availableQuantity', '$minimumStockLevel'] } });

// 3. Atomic stock deduction preventing negative stock under concurrent requests
SparePart.findOneAndUpdate(
  { _id: sparePartId, availableQuantity: { $gte: qty } },
  { $inc: { availableQuantity: -qty } },
  { new: true, session }
);
```

---

## 13. Aggregation Pipeline Examples

```javascript
// Most Used Spare Parts ($unwind + $group + $lookup)
ServiceRecord.aggregate([
  { $unwind: '$partsUsed' },
  {
    $group: {
      _id: '$partsUsed.partCode',
      partName: { $first: '$partsUsed.partName' },
      totalQuantity: { $sum: '$partsUsed.quantity' },
      totalRevenue: { $sum: '$partsUsed.totalPrice' },
    },
  },
  { $sort: { totalQuantity: -1 } },
  { $limit: 10 },
]);

// Monthly Revenue Trends ($match + $dateToString + $group)
ServiceRecord.aggregate([
  { $match: { 'invoice.isGenerated': true } },
  {
    $group: {
      _id: { $dateToString: { format: '%Y-%m', date: '$invoice.invoiceDate' } },
      billedRevenue: { $sum: '$invoice.grandTotal' },
      collectedRevenue: { $sum: '$invoice.amountPaid' },
    },
  },
  { $sort: { _id: 1 } },
]);
```

---

## 14. API Documentation

Base URL: `http://localhost:5000/api`

- **Health**: `GET /health`
- **Auth**: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/profile`, `PUT /auth/password`, `GET /auth/staff-list`
- **Customers**: `GET /customers`, `POST /customers`, `GET /customers/:id`, `PUT /customers/:id`, `DELETE /customers/:id`
- **Vehicles**: `GET /vehicles`, `POST /vehicles`, `GET /vehicles/:id`, `PUT /vehicles/:id`, `PATCH /vehicles/:id/odometer`, `DELETE /vehicles/:id`
- **Appointments**: `GET /appointments`, `POST /appointments`, `GET /appointments/:id`, `PUT /appointments/:id`, `PATCH /appointments/:id/status`, `POST /appointments/:id/convert`
- **Service Records**: `GET /service-records`, `POST /service-records`, `GET /service-records/:id`, `PUT /service-records/:id`, `PATCH /service-records/:id/status`, `POST /service-records/:id/tasks`, `PUT /service-records/:id/tasks/:taskId`, `DELETE /service-records/:id/tasks/:taskId`, `POST /service-records/:id/parts`, `PUT /service-records/:id/parts/:partId`, `DELETE /service-records/:id/parts/:partId`
- **Inventory**: `GET /spareparts`, `GET /spareparts/transactions`, `POST /spareparts`, `PUT /spareparts/:id`, `PATCH /spareparts/:id/stock`, `DELETE /spareparts/:id`
- **Invoices**: `GET /invoices`, `POST /invoices`, `GET /invoices/:id`, `PUT /invoices/:id`, `GET /invoices/:id/pdf`
- **Payments**: `GET /payments`, `POST /payments`, `GET /payments/:id`, `POST /payments/:id/refund`
- **Maintenance**: `GET /maintenance`, `GET /maintenance/upcoming`, `GET /maintenance/overdue`, `POST /maintenance/scan`, `PATCH /maintenance/:id/complete`
- **Reports**: `GET /reports/overview`, `GET /reports/monthly-revenue`, `GET /reports/service-volume`, `GET /reports/top-parts`, `GET /reports/job-status`, `GET /reports/payment-status`, `GET /reports/mechanic-performance`, `GET /reports/inventory`, `GET /reports/nosql-demo`
- **System**: `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, `GET /audit-logs`, `GET /search`, `GET /customer/dashboard`

---

## 15. Installation Instructions

```bash
# 1. Install root, server, and client dependencies
npm run install:all
```

---

## 16. Environment Setup

Copy `.env.example` to `.env` in both `server/` and `client/`:

**`server/.env`**:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/autocare?replicaSet=rs0
JWT_SECRET=replace_with_secure_secret
CLIENT_URL=http://localhost:5173
GST_RATE=18
WORKSHOP_SLOT_CAPACITY=3
WORKSHOP_DAILY_CAPACITY=12
```

**`client/.env`**:
```env
VITE_API_URL=http://localhost:5000/api
```

### Local MongoDB Replica Set Setup (For ACID Transactions)
MongoDB multi-document transactions require a replica set (included out-of-the-box on MongoDB Atlas). To run locally with replica set enabled:
```bash
mongod --dbpath C:\data\db --replSet rs0 --bind_ip 127.0.0.1
# In a second terminal:
mongosh --eval "rs.initiate()"
```
*(If connected to a standalone local `mongod` without `--replSet`, AutoCare automatically detects standalone mode and falls back cleanly without crashing.)*

---

## 17. Seed Instructions

```bash
npm run seed
```
This resets and populates 2 staff accounts, 4 customer accounts, 6 vehicles, 22 spare parts (including low-stock items), 12 appointments, 10 job cards with nested tasks & parts, 7 invoices, partial & full payments, maintenance reminders, notifications, and audit logs.

---

## 18. Demo Login Credentials

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Staff (Manager)** | Vikram Deshmukh | `staff@autocare.in` | `Staff@123` |
| **Staff (Advisor)** | Suresh Nair | `advisor@autocare.in` | `Staff@123` |
| **Customer** | Rahul Sharma | `rahul@autocare.in` | `Customer@123` |
| **Customer** | Priya Patel | `priya@autocare.in` | `Customer@123` |

*(You can also click the **Login as Staff** or **Login as Customer** demo cards on the `/login` screen.)*

---

## 19. Testing Instructions

```bash
# Run full Jest + Supertest integration suite (launches ephemeral MongoDB replica set)
npm test

# Build frontend production bundle
npm run build

# Run both backend API & frontend dev server concurrently
npm run dev
```

---

## 20. Deployment Instructions

### Database (MongoDB Atlas)
1. Create an M0/Shared or Dedicated cluster in MongoDB Atlas (supports transactions natively).
2. Whitelist backend outbound IPs (or `0.0.0.0/0` for Render) and copy the `mongodb+srv://...` connection string.

### Backend (Render)
1. Create a Web Service pointing to `server/` (or use `render.yaml`).
2. Build Command: `npm install` | Start Command: `npm start`
3. Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), `NODE_ENV=production`, `GST_RATE=18`.
4. Verify `GET https://<your-render-app>.onrender.com/api/health`.

### Frontend (Vercel)
1. Import the repository into Vercel and set Root Directory to `client`.
2. Build Command: `npm run build` | Output Directory: `dist` (`client/vercel.json` handles SPA rewrites).
3. Set Environment Variable `VITE_API_URL=https://<your-render-app>.onrender.com/api`.
