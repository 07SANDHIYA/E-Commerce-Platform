import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from './app.js';

describe('API validation and health', () => {
  it('reports service status without exposing configuration', async () => {
    const response = await request(app).get('/api/health').expect(200);
    expect(response.body).toMatchObject({ status: 'ok', service: 'commerce-api' });
    expect(response.body).not.toHaveProperty('env');
  });

  it('rejects an invalid product page before querying MongoDB', async () => {
    const response = await request(app).get('/api/products?page=0').expect(400);
    expect(response.body.error.code).toBe('INVALID_QUERY');
  });

  it('rejects malformed product IDs before querying MongoDB', async () => {
    const response = await request(app).get('/api/products/not-an-id').expect(400);
    expect(response.body.error.code).toBe('INVALID_ID');
  });

  it('validates registration fields before accessing the database', async () => {
    const response = await request(app).post('/api/auth/register').send({ name: 'A', email: 'bad', password: 'short' }).expect(400);
    expect(response.body.error.code).toBe('INVALID_NAME');
  });

  it('requires authentication for profile access', async () => {
    const response = await request(app).get('/api/auth/me').expect(401);
    expect(response.body.error.code).toBe('AUTH_REQUIRED');
  });

  it('requires authentication for saved addresses, carts, and order history', async () => {
    await request(app).get('/api/addresses').expect(401);
    await request(app).get('/api/cart').expect(401);
    await request(app).get('/api/orders').expect(401);
  });
});
