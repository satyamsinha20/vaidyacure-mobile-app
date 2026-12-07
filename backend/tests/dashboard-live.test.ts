import http from 'http';
import type { AddressInfo } from 'net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { bearer, createAdmin, startApp, stopApp } from './helpers.js';

let app: Express;
let admin: { token: string };

beforeAll(async () => {
  app = await startApp();
  admin = await createAdmin(app);
});
afterAll(stopApp);

const remedy = (name: string, status: 'Draft' | 'Pending' | 'Verified', category = 'herbs') => ({
  name,
  category,
  status,
  description: `${name}: ${'A long description of the herb, how it is used and what it helps with. '.repeat(20)}`,
});

/** Waits until `check` passes: counters are written in the background */
const eventually = async (check: () => Promise<void>, timeoutMs = 4000) => {
  const started = Date.now();
  for (;;) {
    try {
      await check();
      return;
    } catch (error) {
      if (Date.now() - started > timeoutMs) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
};

describe('Remedies: the app gets only approved ones', () => {
  it('lists and opens only Verified remedies for the app; the admin panel (all=1) sees every status', async () => {
    const ids: Record<string, string> = {};
    for (const status of ['Draft', 'Pending', 'Verified'] as const) {
      const res = await request(app).post('/api/remedies').set(bearer(admin.token)).send(remedy(`Tulsi ${status}`, status));
      expect(res.status).toBe(201);
      ids[status] = res.body.data.id;
    }

    const appList = await request(app).get('/api/remedies?category=herbs');
    expect(appList.status).toBe(200);
    expect(appList.body.data.map((r: { status: string }) => r.status)).toEqual(['Verified']);
    const appAll = await request(app).get('/api/remedies');
    expect(appAll.body.data.every((r: { status: string }) => r.status === 'Verified')).toBe(true);

    const adminList = await request(app).get('/api/remedies?category=herbs&all=1&fresh=1').set(bearer(admin.token));
    expect(adminList.body.data.map((r: { status: string }) => r.status).sort()).toEqual(['Draft', 'Pending', 'Verified']);

    expect((await request(app).get(`/api/remedies/${ids.Draft}`)).status).toBe(404);
    expect((await request(app).get(`/api/remedies/${ids.Pending}`)).status).toBe(404);
    expect((await request(app).get(`/api/remedies/${ids.Verified}`)).status).toBe(200);
    expect((await request(app).get(`/api/remedies/${ids.Draft}?all=1`).set(bearer(admin.token))).status).toBe(200);
  });

  it('sends lists gzip-compressed when the phone asks for it', async () => {
    const res = await request(app).get('/api/remedies?category=herbs').set('Accept-Encoding', 'gzip');
    expect(res.status).toBe(200);
    expect(res.headers['content-encoding']).toBe('gzip');
  });
});

describe('Live updates', () => {
  it('tells an open app at once when the admin saves a remedy or a tip', async () => {
    const server = http.createServer(app).listen(0);
    const { port } = server.address() as AddressInfo;
    let received = '';
    const stream = await new Promise<http.IncomingMessage>((resolve, reject) => {
      http.get({ port, path: '/api/app/events', headers: { Accept: 'text/event-stream', 'Accept-Encoding': 'gzip' } }, resolve).on('error', reject);
    });
    try {
      expect(stream.statusCode).toBe(200);
      expect(stream.headers['content-type']).toContain('text/event-stream');
      // Never compressed, never buffered by nginx
      expect(stream.headers['content-encoding']).toBeUndefined();
      expect(stream.headers['x-accel-buffering']).toBe('no');
      stream.setEncoding('utf8');
      stream.on('data', (chunk: string) => (received += chunk));
      await eventually(async () => expect(received).toContain(': connected'));

      const created = await request(app).post('/api/remedies').set(bearer(admin.token)).send(remedy('Neem', 'Verified', 'Ayurveda'));
      expect(created.status).toBe(201);
      await eventually(async () => {
        expect(received).toContain('event: remedies');
        expect(received).toContain('"category":"ayurveda"');
        expect(received).toContain('event: home');
      });

      // A refused change (no admin session) announces nothing
      const before = received;
      expect((await request(app).post('/api/remedies').send(remedy('Hack', 'Verified'))).status).toBe(401);
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(received).toBe(before);
    } finally {
      stream.destroy();
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

describe('Dashboard', () => {
  it('is for the super admin only', async () => {
    const editor = await createAdmin(app, 'editor');
    expect((await request(app).get('/api/admin/dashboard')).status).toBe(401);
    expect((await request(app).get('/api/admin/dashboard').set(bearer(editor.token))).status).toBe(403);
  });

  it('shows real counts: app use per hour, active installs, consultations, searches, AI credits and pending remedies', async () => {
    const { addStat, istHour } = await import('../src/services/stats.js');
    // Two installs open the app; one of them twice in the same hour (counted once)
    for (const device of ['install-aaaaaaaaaaaa', 'install-bbbbbbbbbbbb', 'install-aaaaaaaaaaaa']) {
      await request(app).get('/api/app/home').set('X-Device-Id', device);
    }
    addStat('diagnoses');
    addStat('diagnoses');
    addStat('searches');
    addStat('ai', { value: 0.0125, tokens: 900 });

    await eventually(async () => {
      const res = await request(app).get('/api/admin/dashboard').set(bearer(admin.token));
      expect(res.status).toBe(200);
      const d = res.body.data;
      expect(d.cards.activeUsers.value).toBe(2);
      expect(d.cards.diagnoses.value).toBe(2);
      expect(d.cards.searches.value).toBe(1);
      // The Pending remedy from the first test
      expect(d.cards.pendingReviews.value).toBe(1);
      expect(d.aiCredits.allTime).toEqual({ calls: 1, credits: 0.0125, tokens: 900 });
      expect(d.aiCredits.days).toHaveLength(30);
      expect(d.aiCredits.days[29].calls).toBe(1);
      expect(d.appUsage.byHour).toHaveLength(24);
      expect(d.appUsage.byHour[istHour()].visits).toBe(2);
      expect(d.earnings).toHaveLength(12);
      expect(d.earnings[11]).toMatchObject({ wallet: 0, doctor: 0 });
      expect(d.trackingSince).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
});
