import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { bearer, loginPatient, startApp, stopApp } from './helpers.js';

let app: Express;

beforeAll(async () => {
  app = await startApp();
}, 120_000);

afterAll(async () => {
  await stopApp();
});

describe('a patient deletes their own account', () => {
  it('removes the email, name, UPI id, logins and onboarding details; the same email later starts a new account', async () => {
    const { Patient } = await import('../src/models/Patient.js');
    const { User } = await import('../src/models/User.js');
    const patient = await loginPatient(app);
    await request(app).put('/api/patient/me').set(bearer(patient.token)).send({ name: 'Asha', upiId: 'asha@okaxis' }).expect(200);
    await User.create({ name: 'Asha', email: patient.email, age: 30, gender: 'female', ipAddress: '1.2.3.4' });

    // Not possible without logging in
    expect((await request(app).delete('/api/patient/me')).status).toBe(401);

    const res = await request(app).delete('/api/patient/me').set(bearer(patient.token));
    expect(res.status).toBe(200);

    // The login no longer works and no personal details are left
    expect((await request(app).get('/api/patient/me').set(bearer(patient.token))).status).toBe(401);
    const left = await Patient.findById(patient.id).lean();
    expect(left?.email).not.toBe(patient.email);
    expect(left?.name).toBe('');
    expect(left?.upiId).toBe('');
    expect(left?.isBlocked).toBe(true);
    expect(await User.countDocuments({ email: patient.email })).toBe(0);

    // Logging in again with the same email gives a new, empty account
    const again = await loginPatient(app, patient.email);
    expect(again.id).not.toBe(patient.id);
    const me = await request(app).get('/api/patient/me').set(bearer(again.token));
    expect(me.body.data.name).toBe('');
  });

  it('is refused while an appointment is not finished', async () => {
    const { Booking } = await import('../src/models/Booking.js');
    const { Types } = await import('mongoose');
    const patient = await loginPatient(app);
    // A confirmed booking (stored directly: only its owner and status matter here)
    await Booking.collection.insertOne({ patient: new Types.ObjectId(patient.id), status: 'confirmed' });

    const res = await request(app).delete('/api/patient/me').set(bearer(patient.token));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('unfinished_booking');
    // Still logged in, nothing deleted
    expect((await request(app).get('/api/patient/me').set(bearer(patient.token))).status).toBe(200);
  });
});
