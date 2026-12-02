/**
 * Basic API test suite for Nyeri Community Reporter.
 *
 * Run: npm test
 *
 * Tests are self-contained — each test creates its own records and cleans up.
 */

const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/db');

jest.setTimeout(30000);

let testUserToken;
let testUserEmail;
let testUserId;

afterAll(async () => {
  // Cleanup — delete test data
  try {
    if (testUserId) {
      await prisma.issueUpvote.deleteMany({ where: { userId: testUserId } });
      await prisma.issue.deleteMany({ where: { userId: testUserId } });
      await prisma.user.deleteMany({ where: { id: testUserId } });
    }
    await prisma.$disconnect();
  } catch (e) {
    console.error('Cleanup failed:', e);
  }
});

describe('Health', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('Auth', () => {
  test('Register rejects invalid email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'Test User', email: 'not-an-email', password: '123456' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('Register rejects short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'Test User', email: 'test@example.com', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/password/i);
  });

  test('Register creates user and returns token', async () => {
    testUserEmail = `test-${Date.now()}@test.com`;
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Test User',
        email: testUserEmail,
        password: 'SecurePass123',
        ward: 'Nyeri Town',
      });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe(testUserEmail);
    testUserToken = res.body.token;
    testUserId = res.body.user.id;
  });

  test('Login with wrong password fails', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testUserEmail, password: 'WrongPassword' });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid/i);
  });

  test('Login with correct credentials succeeds', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testUserEmail, password: 'SecurePass123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });
});

describe('Issues', () => {
  let createdIssueId;

  test('Create issue rejects missing fields', async () => {
    const res = await request(app)
      .post('/api/issues')
      .set('Authorization', `Bearer ${testUserToken}`)
      .field('title', '')
      .field('description', '')
      .field('lat', '')
      .field('lng', '');
    expect(res.status).toBe(400);
  });

  test('Create issue succeeds with valid data', async () => {
    const res = await request(app)
      .post('/api/issues')
      .set('Authorization', `Bearer ${testUserToken}`)
      .field('title', 'Test pothole')
      .field('description', 'A dangerous pothole in test area')
      .field('categoryId', '1')
      .field('lat', '-0.4167')
      .field('lng', '36.9500')
      .field('addressText', 'Test location');
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Test pothole');
    expect(res.body.urgencyScore).toBeGreaterThan(0);
    createdIssueId = res.body.id;
  });

  test('Get my issues returns the created issue', async () => {
    const res = await request(app)
      .get('/api/issues/my')
      .set('Authorization', `Bearer ${testUserToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.some(i => i.id === createdIssueId)).toBe(true);
  });

  test('Upvote toggles on and off', async () => {
    // First click — add
    let res = await request(app)
      .post(`/api/issues/${createdIssueId}/upvote`)
      .set('Authorization', `Bearer ${testUserToken}`);
    expect(res.status).toBe(200);
    expect(res.body.action).toBe('added');
    expect(res.body.upvotes).toBe(1);

    // Second click — remove
    res = await request(app)
      .post(`/api/issues/${createdIssueId}/upvote`)
      .set('Authorization', `Bearer ${testUserToken}`);
    expect(res.status).toBe(200);
    expect(res.body.action).toBe('removed');
    expect(res.body.upvotes).toBe(0);
  });
});

describe('Urgency Service', () => {
  const { computeUrgency } = require('../src/services/urgencyService');

  test('Base weight only', () => {
    const score = computeUrgency({ baseWeight: 5 });
    expect(score).toBe(5);
  });

  test('Emergency adds 10', () => {
    const score = computeUrgency({ baseWeight: 5, mlUrgencyHint: 'immediate danger or emergency' });
    expect(score).toBe(15);
  });

  test('Upvotes add 2 each', () => {
    const score = computeUrgency({ baseWeight: 5, upvotes: 3 });
    expect(score).toBe(11);
  });

  test('Score caps at 100', () => {
    const score = computeUrgency({
      baseWeight: 9,
      upvotes: 50,
      mlUrgencyHint: 'immediate danger or emergency',
    });
    expect(score).toBe(100);
  });
});