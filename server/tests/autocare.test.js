const request = require('supertest');
const dayjs = require('dayjs');
const app = require('../app');
const { startTestMongo, stopTestMongo } = require('./setup');
const { seedDatabase } = require('../seeders/seedData');
const { isTransactionsSupported } = require('../config/db');
const SparePart = require('../models/SparePart');
const Notification = require('../models/Notification');

let staffToken = '';
let customerToken = '';
let secondCustomerToken = '';
let seededData = null;

beforeAll(async () => {
  await startTestMongo();
  seededData = await seedDatabase({ silent: true });

  const staffLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'staff@autocare.in', password: 'Staff@123' });
  staffToken = staffLogin.body.token;

  const custLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'rahul@autocare.in', password: 'Customer@123' });
  customerToken = custLogin.body.token;

  const cust2Login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'priya@autocare.in', password: 'Customer@123' });
  secondCustomerToken = cust2Login.body.token;
});

afterAll(async () => {
  await stopTestMongo();
});

describe('AutoCare Backend Integration Suite', () => {
  describe('0. Health & Replica Set Transaction Support', () => {
    test('GET /api/health returns connected status and transactions are active', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.database).toBe('connected');
      expect(isTransactionsSupported()).toBe(true);
    });
  });

  describe('1. Authentication & Authorization', () => {
    test('Valid login returns JWT token and user without passwordHash', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'staff@autocare.in', password: 'Staff@123' });
      expect(res.status).toBe(200);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user.role).toBe('staff');
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    test('Invalid login returns 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'staff@autocare.in', password: 'WrongPassword' });
      expect(res.status).toBe(401);
    });

    test('Unauthenticated access to protected route returns 401', async () => {
      const res = await request(app).get('/api/customers');
      expect(res.status).toBe(401);
    });

    test('Customer cannot access staff-only endpoints (403)', async () => {
      const res = await request(app)
        .get('/api/customers')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(res.status).toBe(403);

      const repRes = await request(app)
        .get('/api/reports/overview')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(repRes.status).toBe(403);
    });
  });

  describe('2. Customer Management CRUD & Dependency Checks', () => {
    let createdCustomerId;

    test('Staff can create, read, update, and delete a customer without dependencies', async () => {
      const createRes = await request(app)
        .post('/api/customers')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          name: 'Karan Malhotra',
          email: 'karan.test@autocare.in',
          phone: '+91 98111 22334',
          city: 'Mumbai',
          state: 'Maharashtra',
        });
      expect(createRes.status).toBe(201);
      createdCustomerId = createRes.body.data._id;

      // Duplicate email rejected
      const dupRes = await request(app)
        .post('/api/customers')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          name: 'Karan Duplicate',
          email: 'karan.test@autocare.in',
          phone: '+91 98111 22335',
        });
      expect(dupRes.status).toBe(409);

      // Read
      const readRes = await request(app)
        .get(`/api/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(readRes.status).toBe(200);
      expect(readRes.body.data.customer.name).toBe('Karan Malhotra');

      // Update
      const updateRes = await request(app)
        .put(`/api/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ city: 'Pune' });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.city).toBe('Pune');

      // Delete
      const delRes = await request(app)
        .delete(`/api/customers/${createdCustomerId}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(delRes.status).toBe(200);
    });

    test('Cannot delete customer with existing vehicles/services (409)', async () => {
      const rahul = seededData.users[2];
      const delRes = await request(app)
        .delete(`/api/customers/${rahul._id}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(delRes.status).toBe(409);
    });
  });

  describe('3. Vehicle Management, Uniqueness, Odometer & Ownership', () => {
    let customerVehicleId;

    test('Customer can register own vehicle and duplicate registration fails', async () => {
      const res = await request(app)
        .post('/api/vehicles')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          registrationNumber: 'MH12ZZ9999',
          make: 'Tata',
          model: 'Altroz XZ',
          manufacturingYear: 2024,
          vehicleType: 'Hatchback',
          fuelType: 'Petrol',
          currentOdometer: 5000,
          nextServiceDueOdometer: 10000,
        });
      expect(res.status).toBe(201);
      customerVehicleId = res.body.data._id;

      const dupRes = await request(app)
        .post('/api/vehicles')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          registrationNumber: 'MH12ZZ9999',
          make: 'Tata',
          model: 'Altroz',
          manufacturingYear: 2024,
          currentOdometer: 100,
        });
      expect(dupRes.status).toBe(409);
    });

    test('Odometer cannot decrease (400)', async () => {
      const res = await request(app)
        .patch(`/api/vehicles/${customerVehicleId}/odometer`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ currentOdometer: 4500 });
      expect(res.status).toBe(400);
    });

    test('Another customer cannot access or update this vehicle (403)', async () => {
      const res = await request(app)
        .get(`/api/vehicles/${customerVehicleId}`)
        .set('Authorization', `Bearer ${secondCustomerToken}`);
      expect(res.status).toBe(403);
    });

    test('Updating odometer near threshold triggers odometer-based maintenance reminder without duplicates', async () => {
      const res1 = await request(app)
        .patch(`/api/vehicles/${customerVehicleId}/odometer`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ currentOdometer: 9650 }); // 350 km left <= 500
      expect(res1.status).toBe(200);
      expect(res1.body.triggeredReminders.some((r) => r.reminderType === 'Due by Odometer')).toBe(true);

      const notifCountBefore = await Notification.countDocuments({
        vehicleId: customerVehicleId,
        type: 'Upcoming Maintenance',
      });

      // Second update within same threshold should not create duplicate active reminder or notification
      await request(app)
        .patch(`/api/vehicles/${customerVehicleId}/odometer`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ currentOdometer: 9700 });

      const notifCountAfter = await Notification.countDocuments({
        vehicleId: customerVehicleId,
        type: 'Upcoming Maintenance',
      });
      expect(notifCountAfter).toBe(notifCountBefore);
    });
  });

  describe('4. Appointments Lifecycle & Duplicate Conversion Prevention', () => {
    let aptId;
    let rejectAptId;

    test('Customer books appointment, staff approves, converts once, duplicate conversion blocked', async () => {
      const vSwift = seededData.vehicles[0];
      const bookDate = dayjs().add(5, 'day').format('YYYY-MM-DD');

      const bookRes = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          vehicleId: vSwift._id,
          preferredDate: bookDate,
          preferredTime: '10:00 AM',
          serviceCategory: 'General Service',
          currentOdometer: 29690,
          complaintDescription: 'Routine 30k km maintenance check',
        });
      expect(bookRes.status).toBe(201);
      aptId = bookRes.body.data._id;

      // Approve
      const approveRes = await request(app)
        .patch(`/api/appointments/${aptId}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'Approved' });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.status).toBe('Approved');

      // Convert to Job Card
      const convertRes = await request(app)
        .post(`/api/appointments/${aptId}/convert`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ mechanicName: 'Manoj Shinde' });
      expect(convertRes.status).toBe(201);
      expect(convertRes.body.data.jobCardNumber).toMatch(/^JC-/);

      // Duplicate conversion must fail with 409
      const dupConvertRes = await request(app)
        .post(`/api/appointments/${aptId}/convert`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ mechanicName: 'Manoj Shinde' });
      expect(dupConvertRes.status).toBe(409);
    });

    test('Staff can reject a pending appointment', async () => {
      const vSwift = seededData.vehicles[0];
      const bookRes = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          vehicleId: vSwift._id,
          preferredDate: dayjs().add(6, 'day').format('YYYY-MM-DD'),
          preferredTime: '02:00 PM',
          serviceCategory: 'AC Repair',
          currentOdometer: 29695,
          complaintDescription: 'AC blower sound check',
        });
      expect(bookRes.status).toBe(201);
      rejectAptId = bookRes.body.data._id;

      const rejRes = await request(app)
        .patch(`/api/appointments/${rejectAptId}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'Rejected', rejectionReason: 'HVAC bay under maintenance' });
      expect(rejRes.status).toBe(200);
      expect(rejRes.body.data.status).toBe('Rejected');
    });
  });

  describe('5. Job Cards, Nested Tasks/Parts, Inventory Concurrency, Invoices & Payments', () => {
    let jobCardId;
    let taskId;
    let embeddedPartId;
    let testPart;
    let initialStock;

    test('Create job card, perform nested task CRUD ($push, $, $pull) and status transition', async () => {
      const vCreta = seededData.vehicles[2];
      const createRes = await request(app)
        .post('/api/service-records')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          customerId: vCreta.customerId,
          vehicleId: vCreta._id,
          serviceCategory: 'Brake Service',
          mechanicName: 'Ramesh Pawar',
          odometerAtService: 50450,
          complaintDescription: 'Brake inspection and pad replacement',
        });
      expect(createRes.status).toBe(201);
      jobCardId = createRes.body.data._id;

      // Add nested task ($push)
      const addTaskRes = await request(app)
        .post(`/api/service-records/${jobCardId}/tasks`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          taskName: 'Brake Caliper Servicing',
          technicianName: 'Ramesh Pawar',
          labourCost: 1000,
          taskStatus: 'Pending',
        });
      expect(addTaskRes.status).toBe(201);
      expect(addTaskRes.body.data.tasks.length).toBe(1);
      taskId = addTaskRes.body.data.tasks[0]._id;

      // Update nested task (positional $)
      const updTaskRes = await request(app)
        .put(`/api/service-records/${jobCardId}/tasks/${taskId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ taskStatus: 'Done', labourCost: 1200 });
      expect(updTaskRes.status).toBe(200);
      expect(updTaskRes.body.data.tasks[0].taskStatus).toBe('Done');
      expect(updTaskRes.body.data.tasks[0].labourCost).toBe(1200);

      // Add second task and delete via $pull
      const addTask2 = await request(app)
        .post(`/api/service-records/${jobCardId}/tasks`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ taskName: 'Temp Check', labourCost: 200 });
      const tempTaskId = addTask2.body.data.tasks[1]._id;

      const delTaskRes = await request(app)
        .delete(`/api/service-records/${jobCardId}/tasks/${tempTaskId}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(delTaskRes.status).toBe(200);
      expect(delTaskRes.body.data.tasks.length).toBe(1);
    });

    test('Inventory stock deduction, restoration, negative stock prevention, and concurrent safety', async () => {
      // Pick a part with low stock: Amaron Battery (qty = 2)
      testPart = await SparePart.findOne({ partCode: 'ELC-BAT-AM45' });
      initialStock = testPart.availableQuantity; // 2

      // Attempt requesting more than available -> 409
      const overRes = await request(app)
        .post(`/api/service-records/${jobCardId}/parts`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ sparePartId: testPart._id, quantity: initialStock + 5 });
      expect(overRes.status).toBe(409);

      // Concurrent requests when stock is 2: send two parallel requests each asking for 2
      const [c1, c2] = await Promise.all([
        request(app)
          .post(`/api/service-records/${jobCardId}/parts`)
          .set('Authorization', `Bearer ${staffToken}`)
          .send({ sparePartId: testPart._id, quantity: initialStock }),
        request(app)
          .post(`/api/service-records/${jobCardId}/parts`)
          .set('Authorization', `Bearer ${staffToken}`)
          .send({ sparePartId: testPart._id, quantity: initialStock }),
      ]);

      const statuses = [c1.status, c2.status].sort();
      expect(statuses).toEqual([201, 409]);

      const afterDeduct = await SparePart.findById(testPart._id);
      expect(afterDeduct.availableQuantity).toBe(0);

      const srRes = await request(app)
        .get(`/api/service-records/${jobCardId}`)
        .set('Authorization', `Bearer ${staffToken}`);
      embeddedPartId = srRes.body.data.record.partsUsed[0]._id;

      // Adjust part quantity from 2 down to 1 -> restores 1 unit
      const adjRes = await request(app)
        .put(`/api/service-records/${jobCardId}/parts/${embeddedPartId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ quantity: 1 });
      expect(adjRes.status).toBe(200);
      const afterAdj = await SparePart.findById(testPart._id);
      expect(afterAdj.availableQuantity).toBe(1);

      // Remove part -> restores remaining 1 unit, and re-add 1 unit for invoicing test
      const remRes = await request(app)
        .delete(`/api/service-records/${jobCardId}/parts/${embeddedPartId}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(remRes.status).toBe(200);
      const afterRem = await SparePart.findById(testPart._id);
      expect(afterRem.availableQuantity).toBe(initialStock);

      // Re-issue 1 unit for billing
      await request(app)
        .post(`/api/service-records/${jobCardId}/parts`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ sparePartId: testPart._id, quantity: 1 });
    });

    test('Invoice generation computes exact Labour + Parts + Additional - Discount + 18% GST and streams PDF', async () => {
      // Labour = 1200, Parts = 1 * 5250 = 5250, Additional = 150, Discount = 200
      // Subtotal = 6600, Taxable = 6400, GST 18% = 1152, Grand Total = 7552
      const invRes = await request(app)
        .post('/api/invoices')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          serviceRecordId: jobCardId,
          additionalCharges: 150,
          discount: 200,
          gstRate: 18,
        });
      expect(invRes.status).toBe(201);
      const inv = invRes.body.data.invoice;
      expect(inv.labourTotal).toBe(1200);
      expect(inv.partsTotal).toBe(5250);
      expect(inv.taxableAmount).toBe(6400);
      expect(inv.gstAmount).toBe(1152);
      expect(inv.grandTotal).toBe(7552);
      expect(inv.balanceAmount).toBe(7552);
      expect(inv.paymentStatus).toBe('Unpaid');

      // PDF generation check
      const pdfRes = await request(app)
        .get(`/api/invoices/${jobCardId}/pdf`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');
    });

    test('Payments: Partial payment, duplicate ref check, full payment, and refund validation', async () => {
      // 1. Partial payment of 3000
      const p1 = await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          serviceRecordId: jobCardId,
          amount: 3000,
          paymentMethod: 'UPI',
          transactionReference: 'TEST-DUP-REF-001',
        });
      expect(p1.status).toBe(201);
      expect(p1.body.invoice.paymentStatus).toBe('Partial');
      expect(p1.body.invoice.balanceAmount).toBe(4552);
      const firstPaymentId = p1.body.data._id;

      // 2. Duplicate transaction reference rejected (409)
      const pDup = await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          serviceRecordId: jobCardId,
          amount: 1000,
          paymentMethod: 'UPI',
          transactionReference: 'TEST-DUP-REF-001',
        });
      expect(pDup.status).toBe(409);

      // 3. Overpayment rejected (400)
      const pOver = await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          serviceRecordId: jobCardId,
          amount: 5000,
          paymentMethod: 'Cash',
        });
      expect(pOver.status).toBe(400);

      // 4. Remaining balance 4552 -> Paid
      const p2 = await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          serviceRecordId: jobCardId,
          amount: 4552,
          paymentMethod: 'Card',
          transactionReference: 'TEST-CARD-002',
        });
      expect(p2.status).toBe(201);
      expect(p2.body.invoice.paymentStatus).toBe('Paid');
      expect(p2.body.invoice.balanceAmount).toBe(0);

      // 5. Refund first payment (3000) -> balance returns to 3000, status Partial
      const ref1 = await request(app)
        .post(`/api/payments/${firstPaymentId}/refund`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ reason: 'Customer paid twice in error' });
      expect(ref1.status).toBe(201);
      expect(ref1.body.invoice.balanceAmount).toBe(3000);
      expect(ref1.body.invoice.paymentStatus).toBe('Partial');

      // 6. Double refund blocked (400/409)
      const ref2 = await request(app)
        .post(`/api/payments/${firstPaymentId}/refund`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ reason: 'Retry' });
      expect([400, 409]).toContain(ref2.status);
    });
  });

  describe('6. Maintenance Reminders & MongoDB Aggregation Reports', () => {
    test('Upcoming and overdue maintenance endpoints return date & odometer alerts', async () => {
      const upRes = await request(app)
        .get('/api/maintenance/upcoming')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(upRes.status).toBe(200);
      expect(upRes.body.data.length).toBeGreaterThan(0);

      const ovRes = await request(app)
        .get('/api/maintenance/overdue')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(ovRes.status).toBe(200);
      expect(ovRes.body.data.length).toBeGreaterThan(0);
    });

    test('Reports and NoSQL demo endpoints execute live MongoDB aggregations', async () => {
      const [ov, rev, parts, nosql] = await Promise.all([
        request(app).get('/api/reports/overview').set('Authorization', `Bearer ${staffToken}`),
        request(app).get('/api/reports/monthly-revenue').set('Authorization', `Bearer ${staffToken}`),
        request(app).get('/api/reports/top-parts').set('Authorization', `Bearer ${staffToken}`),
        request(app).get('/api/reports/nosql-demo').set('Authorization', `Bearer ${staffToken}`),
      ]);

      expect(ov.status).toBe(200);
      expect(ov.body.data.kpis.totalRevenue).toBeGreaterThan(0);
      expect(rev.status).toBe(200);
      expect(rev.body.data.monthly.length).toBeGreaterThan(0);
      expect(parts.status).toBe(200);
      expect(parts.body.data.length).toBeGreaterThan(0);
      expect(nosql.status).toBe(200);
      expect(nosql.body.data.aggregations.length).toBe(8);
    });
  });
});
