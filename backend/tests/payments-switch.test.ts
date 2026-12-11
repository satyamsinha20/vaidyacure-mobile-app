import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { bearer, createAdmin, loginPatient, nextUtr, startApp, stopApp } from './helpers.js';

/**
 * Settings > Payments: one admin switch closes the wallet, premium AI doctors and
 * real-doctor bookings, and the server then never sends the admin's UPI id.
 */
let app: Express;
let admin: { token: string };
let premiumDoctorId = '';
const PATIENT = { age: 30, gender: 'male', heightCm: 170, weightKg: 70, pregnancy: 'not_applicable' };

const setPayments = async (paymentsEnabled: boolean) => {
  const current = await request(app).get('/api/admin/market/settings').set(bearer(admin.token));
  expect(current.status).toBe(200);
  const res = await request(app)
    .put('/api/admin/market/settings')
    .set(bearer(admin.token))
    .send({ ...current.body.data.settings, upiId: 'vaidyacure@okaxis', paymentsEnabled });
  expect(res.status).toBe(200);
  expect(res.body.data.paymentsEnabled).toBe(paymentsEnabled);
};

beforeAll(async () => {
  app = await startApp();
  admin = await createAdmin(app);
  const { AiProvider } = await import('../src/models/AiProvider.js');
  const { AiDoctor } = await import('../src/models/AiDoctor.js');
  const { encryptSecret } = await import('../src/utils/secretBox.js');
  const provider = await AiProvider.create({ name: 'Fake', baseUrl: 'https://fake.invalid', apiKey: encryptSecret('fake-key'), keyHint: 'fake' });
  const doctor = await AiDoctor.create({ name: 'Dr premium', designation: 'Physician', tier: 'premium', provider: provider._id, modelId: 'fake/model' });
  premiumDoctorId = String(doctor._id);
}, 120_000);

afterAll(stopApp);

describe('payments switch', () => {
  it('is on by default: the app gets the UPI id and can add money', async () => {
    await setPayments(true);
    const info = await request(app).get('/api/market/info');
    expect(info.body.data.paymentsEnabled).toBe(true);
    expect(info.body.data.payTo.upiId).toBe('vaidyacure@okaxis');

    const patient = await loginPatient(app);
    const wallet = await request(app).get('/api/patient/wallet').set(bearer(patient.token));
    expect(wallet.body.data.paymentsEnabled).toBe(true);
    expect(wallet.body.data.payTo.upiId).toBe('vaidyacure@okaxis');
    expect((await request(app).post('/api/patient/wallet/topups').set(bearer(patient.token)).send({ amountInr: 100, utr: nextUtr() })).status).toBe(201);
  });

  it('off: nothing that takes money works, and the UPI id is never sent', async () => {
    await setPayments(false);
    const patient = await loginPatient(app);
    const auth = bearer(patient.token);

    const info = await request(app).get('/api/market/info');
    expect(info.body.data.paymentsEnabled).toBe(false);
    expect(info.body.data.payTo).toBeNull();

    const wallet = await request(app).get('/api/patient/wallet').set(auth);
    expect(wallet.status).toBe(200);
    expect(wallet.body.data.paymentsEnabled).toBe(false);
    expect(wallet.body.data.payTo).toBeNull();
    expect(JSON.stringify(wallet.body)).not.toContain('vaidyacure@okaxis');

    const closed = (res: request.Response) => {
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('payments_closed');
    };
    closed(await request(app).post('/api/patient/wallet/topups').set(auth).send({ amountInr: 100, utr: nextUtr() }));
    closed(await request(app).post('/api/patient/bookings').set(auth).send({}));
    closed(await request(app).post('/api/patient/bookings/VC-0000000000/payment').set(auth).send({}));

    const doctors = await request(app).get('/api/consult/doctors');
    expect(doctors.body.data.rules.paymentsEnabled).toBe(false);
    const premium = await request(app)
      .post('/api/consult/start')
      .set({ 'X-Device-Id': patient.deviceId, ...auth })
      .send({ doctorId: premiumDoctorId, patient: PATIENT, payWithWallet: true, requestId: 'req-closed-000000001' });
    closed(premium);

    // On again: works as before
    await setPayments(true);
    expect((await request(app).post('/api/patient/wallet/topups').set(auth).send({ amountInr: 100, utr: nextUtr() })).status).toBe(201);
  });
});
