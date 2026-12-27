import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../server/index.js';
import { migrate } from '../server/db.js';
import { scoreBall, overLabel, currentRunRate } from '../server/scoring.js';

beforeAll(async () => { await migrate(); });

describe('scoring engine', () => {
  it('adds only legal deliveries to overs', () => {
    const innings = { runs: 0, wickets: 0, extras: 0, legal_deliveries: 5 };
    const wide = scoreBall(innings, { runs_total: 1, is_legal: 0, is_wicket: 0, extras: 1 });
    expect(wide.legalDeliveries).toBe(5);
    const legal = scoreBall({ ...innings, legal_deliveries: wide.legalDeliveries }, { runs_total: 4, is_legal: 1, is_wicket: 0, extras: 0 });
    expect(legal.runs).toBe(4);
    expect(overLabel(6)).toBe('1.0');
    expect(currentRunRate(12, 6)).toBe('12.00');
  });
  it('counts wickets', () => {
    const result = scoreBall({ runs: 10, wickets: 1, extras: 0, legal_deliveries: 7 },
      { runs_total: 0, is_legal: 1, is_wicket: 1, extras: 0 });
    expect(result.runs).toBe(10);
    expect(result.wickets).toBe(2);
  });
});

describe('API contract', () => {
  it('returns health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
  it('signup rejects duplicate email', async () => {
    const payload = { name: 'Test Fan', email: `fan${Date.now()}@example.com`, password: 'Cricket123!' };
    const first = await request(app).post('/api/auth/signup').send(payload);
    expect(first.status).toBe(201);
    const duplicate = await request(app).post('/api/auth/signup').send(payload);
    expect(duplicate.status).toBe(409);
  });
  it('rejects invalid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email:'nobody@example.com', password:'wrong' });
    expect(res.status).toBe(401);
  });
  it('protects match routes', async () => {
    const res = await request(app).get('/api/matches');
    expect(res.status).toBe(401);
  });
});
