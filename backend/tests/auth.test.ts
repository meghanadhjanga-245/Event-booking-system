import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { auth, createTestContext, DEFAULT_PASSWORD, type TestContext } from './helpers.js';

let ctx: TestContext;

beforeAll(() => {
  ctx = createTestContext();
});

afterAll(() => {
  ctx.cleanup();
});

const validUser = (email: string) => ({
  name: 'Ada Lovelace',
  email,
  password: DEFAULT_PASSWORD,
});

const register = (body: Record<string, unknown>) =>
  request(ctx.app).post('/api/auth/register').send(body);

describe('POST /api/auth/register', () => {
  it('registers a new user and returns a JWT', async () => {
    const res = await register(validUser('ada@example.com'));

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'user',
    });
    expect(res.body.user.id).toEqual(expect.any(String));
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejects a duplicate email with 409', async () => {
    await register(validUser('grace@example.com'));

    const res = await register(validUser('grace@example.com'));

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already registered/i);
  });

  it('treats emails as case-insensitive when checking duplicates', async () => {
    await register(validUser('linus@example.com'));

    const res = await register(validUser('LINUS@example.com'));

    expect(res.status).toBe(409);
  });

  it('rejects an invalid email with 400', async () => {
    const res = await register({ ...validUser('not-an-email'), email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/validation/i);
  });

  it('rejects a password that is too short with 400', async () => {
    const res = await register({ ...validUser('short@example.com'), password: '123' });

    expect(res.status).toBe(400);
  });

  it('rejects a request without a name with 400', async () => {
    const res = await register({ email: 'noname@example.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(400);
  });

  it('does not let a client assign the admin role to itself', async () => {
    const res = await register({ ...validUser('sneaky@example.com'), role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
  });
});

describe('POST /api/auth/login', () => {
  it('returns a token for valid credentials', async () => {
    await register(validUser('login@example.com'));

    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('login@example.com');
  });

  it('rejects a wrong password with 401', async () => {
    await register(validUser('wrongpass@example.com'));

    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'wrongpass@example.com', password: 'nope-nope-nope' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/invalid email or password/i);
  });

  it('rejects an unknown email with 401', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const registered = await request(ctx.app)
      .post('/api/auth/register')
      .send(validUser('me@example.com'));

    const res = await request(ctx.app).get('/api/auth/me').set(...auth(registered.body.token));

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'me@example.com', role: 'user' });
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(ctx.app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/token/i);
  });

  it('rejects a malformed token with 401', async () => {
    const res = await request(ctx.app).get('/api/auth/me').set(...auth('not.a.real.token'));

    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/session', () => {
  it('returns the current user for a valid token', async () => {
    const registered = await register(validUser('session@example.com'));

    const res = await request(ctx.app).get('/api/auth/session').set(...auth(registered.body.token));

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'session@example.com', role: 'user' });
  });

  it('answers 200 with a null user for a malformed token', async () => {
    const res = await request(ctx.app).get('/api/auth/session').set(...auth('not.a.real.token'));

    expect(res.status).toBe(200);
    expect(res.body.user).toBeNull();
  });

  it('answers 200 with a null user when no token is sent', async () => {
    const res = await request(ctx.app).get('/api/auth/session');

    expect(res.status).toBe(200);
    expect(res.body.user).toBeNull();
  });
});
