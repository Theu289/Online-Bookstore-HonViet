import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { createApp } from '../server/app.js';
import { hash } from '../server/auth.js';
import { openDatabase } from '../server/db.js';

async function storefront(t) {
  const db = openDatabase(':memory:');
  const timestamp = new Date().toISOString();
  const cookies = {};
  for (const id of ['owner', 'reader', 'other']) {
    db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?)').run(
      id,
      id,
      `${id}@test.example`,
      'unused',
      id === 'owner' ? 'admin' : 'customer',
      timestamp,
    );
    const token = randomUUID();
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(token), id, Date.now() + 60_000);
    cookies[id] = `book_session=${token}`;
  }
  db.prepare('INSERT INTO books VALUES (?,?,?,?,?,?,?,?,?,?)').run(
    'book',
    'Một cuốn sách',
    'Văn học',
    100000,
    120000,
    20,
    1,
    0,
    JSON.stringify({ image: '/covers/book.webp' }),
    timestamp,
  );
  const listener = createApp(db).listen(0, '127.0.0.1');
  await once(listener, 'listening');
  t.after(async () => {
    listener.closeAllConnections();
    await new Promise((resolve) => listener.close(resolve));
    db.close();
  });
  const call = async (path, { as, method = 'GET', body, headers } = {}) => {
    const response = await fetch(`http://127.0.0.1:${listener.address().port}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(as ? { Cookie: cookies[as] } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: response.status,
      data: await response.json(),
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    };
  };
  return { db, call, cookies };
}

test('catalog filters work for books added in admin without imported facet metadata', async (t) => {
  const { call } = await storefront(t);
  const result = await call('/books?facets=true&available=true');
  assert.equal(result.status, 200);
  assert.equal(result.data.items[0].id, 'book');
  assert.ok(Array.isArray(result.data.facets.genre));
});

function purchased(db) {
  const now = new Date().toISOString();
  db.prepare('INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
    'purchase',
    'reader',
    'hash',
    'key',
    'request',
    '{}',
    JSON.stringify([{ bookId: 'book', title: 'Book', price: 100000, quantity: 1 }]),
    100000,
    0,
    100000,
    'completed',
    '',
    now,
    now,
  );
}

test('reviews reject sensitive language and unscannable photos without entering a moderation queue', async (t) => {
  const { call, db } = await storefront(t);
  purchased(db);
  const path = '/books/book/reviews';
  const flagged = await call(path, {
    as: 'reader',
    method: 'PUT',
    body: { rating: 3, body: 'Bạn là đồ ngu.' },
  });
  assert.equal(flagged.status, 422);
  assert.equal(db.prepare('SELECT count(*) n FROM book_reviews').get().n, 0);
  assert.equal((await call(path)).data.count, 0);
  assert.equal((await call('/admin/reviews', { as: 'reader' })).status, 403);
  const image = await sharp({ create: { width: 10, height: 10, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
  const sent = await call(path, {
    as: 'reader',
    method: 'PUT',
    body: {
      rating: 5,
      body: 'Cảm ơn nhà sách.',
      photo: 'data:image/png;base64,' + image.toString('base64'),
    },
  });
  assert.equal(sent.status, 422);
  const clean = await call(path, {
    as: 'reader',
    method: 'PUT',
    body: { rating: 1, body: 'Sách giao chậm, tôi không hài lòng.' },
  });
  assert.equal(clean.data.mine.status, 'published');
  assert.equal((await call('/admin/reviews?status=pending', { as: 'owner' })).data.total, 0);
  const queue = await call('/admin/reviews?status=published', { as: 'owner' });
  const review = queue.data.items[0];
  assert.equal(review.hasPhoto, 0);
  const change = (revision, status) =>
    call('/admin/reviews/book/reader', {
      as: 'owner',
      method: 'PATCH',
      body: { revision, status },
    });
  assert.equal((await change('stale-revision', 'published')).status, 409);
  assert.equal((await change(review.revision, 'published')).status, 200);
  const shown = await call(path);
  assert.equal(shown.data.count, 1);
  assert.equal(shown.data.items[0].photo, null);
  const updated = await call('/admin/reviews?status=published', { as: 'owner' });
  assert.equal((await change(updated.data.items[0].revision, 'hidden')).status, 200);
  assert.equal((await call(path)).data.count, 0);
});

test('three text violations warn the reader; deleting a review requires permission, reason and current revision', async (t) => {
  const { call, db } = await storefront(t);
  purchased(db);
  for (let attempt = 1; attempt <= 4; attempt++) {
    const result = await call('/books/book/reviews', {
      as: 'reader',
      method: 'PUT',
      body: { rating: 1, body: attempt === 3 ? 'vcl' : 'Bạn là đồ ngu.' },
    });
    assert.equal(result.status, 422);
    assert.equal(result.data.violationCount, attempt);
    assert.equal(result.data.warning, attempt >= 3);
  }
  let notices = (await call('/account/notifications', { as: 'reader' })).data;
  assert.equal(notices.items.length, 1);
  assert.equal(notices.items[0].kind, 'review.warning');
  assert.equal(notices.unread, 1);
  assert.equal((await call('/account/notifications')).status, 401);
  assert.equal((await call('/account/notifications', { as: 'other' })).data.items.length, 0);
  await call('/account/notifications/read', {
    as: 'other',
    method: 'POST',
    body: { ids: [notices.items[0].id] },
  });
  assert.equal((await call('/account/notifications', { as: 'reader' })).data.unread, 1);
  assert.equal(
    (
      await call('/books/book/reviews', {
        as: 'reader',
        method: 'PUT',
        body: { rating: 1, body: 'Sách giao chậm, chưa hài lòng.' },
      })
    ).status,
    200,
  );
  const review = (await call('/admin/reviews', { as: 'owner' })).data.items[0];
  const body = { revision: review.revision, reason: 'Nội dung bị đăng sai sản phẩm.' };
  assert.equal(
    (await call('/admin/reviews/book/reader', { as: 'reader', method: 'DELETE', body })).status,
    403,
  );
  assert.equal(
    (
      await call('/admin/reviews/book/reader', {
        as: 'owner',
        method: 'DELETE',
        body: { ...body, revision: 'stale' },
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await call('/admin/reviews/book/reader', {
        as: 'owner',
        method: 'DELETE',
        body: { ...body, reason: '' },
      })
    ).status,
    400,
  );
  assert.equal(
    (await call('/admin/reviews/book/reader', { as: 'owner', method: 'DELETE', body })).status,
    200,
  );
  assert.equal((await call('/books/book/reviews')).data.count, 0);
  assert.equal(db.prepare('SELECT count(*) n FROM review_moderation').get().n, 0);
  assert.equal(
    (await call('/admin/reviews/book/reader', { as: 'owner', method: 'DELETE', body })).status,
    404,
  );
  notices = (await call('/account/notifications', { as: 'reader' })).data;
  assert.equal(notices.items.length, 2);
  assert.match(notices.items[0].body, /Nội dung bị đăng sai sản phẩm/);
  assert.equal(notices.items[0].kind, 'review.deleted');
  await call('/account/notifications/read', {
    as: 'reader',
    method: 'POST',
    body: { ids: notices.items.map((item) => item.id) },
  });
  assert.equal((await call('/account/notifications', { as: 'reader' })).data.unread, 0);
});

test('readers own one real review per active book, with guest read and safe public fields', async (t) => {
  const { call, db } = await storefront(t);
  const path = '/books/book/reviews';
  const body = { rating: 5, body: 'Rất đáng đọc.' };
  assert.equal((await call(path, { method: 'PUT', body })).status, 401);
  assert.equal((await call(path, { method: 'PUT', as: 'owner', body })).status, 403);
  assert.equal((await call(path, { method: 'PUT', as: 'reader', body })).status, 403);
  purchased(db);
  db.prepare("UPDATE orders SET status='pending'").run();
  assert.equal((await call(path, { method: 'PUT', as: 'reader', body })).status, 403);
  db.prepare("UPDATE orders SET status='completed'").run();
  assert.equal((await call(path, { method: 'PUT', as: 'other', body })).status, 403);
  assert.equal(
    (await call(path, { method: 'PUT', as: 'reader', body: { ...body, rating: 6 } })).status,
    400,
  );
  assert.equal((await call(path, { method: 'PUT', as: 'reader', body })).data.mine.rating, 5);
  const edited = await call(path, { method: 'PUT', as: 'reader', body: { ...body, rating: 3 } });
  assert.equal(edited.data.count, 1);
  assert.equal(edited.data.average, 3);
  assert.deepEqual(edited.data.distribution, { 3: 1 });
  assert.equal(
    (await call(path, { method: 'PUT', as: 'reader', body: { ...body, body: 'd.o n.g.u' } }))
      .status,
    422,
  );
  assert.equal((await call(path)).data.average, 3);
  const publicReview = (await call(path)).data;
  assert.equal(publicReview.mine, null);
  assert.equal(publicReview.items[0].name, 'reader');
  assert.equal(publicReview.items[0].email, undefined);
  assert.equal((await call(path, { method: 'DELETE', as: 'other' })).data.count, 1);
  assert.equal((await call(path, { method: 'DELETE', as: 'reader' })).data.count, 0);
});

test('safe photos publish immediately and unsafe or unavailable image checks leave the previous review intact', async (t) => {
  const { call, db } = await storefront(t);
  purchased(db);
  const originalKey = process.env.REVIEW_MODERATION_API_KEY;
  process.env.REVIEW_MODERATION_API_KEY = 'test-key';
  t.after(() => {
    if (originalKey === undefined) delete process.env.REVIEW_MODERATION_API_KEY;
    else process.env.REVIEW_MODERATION_API_KEY = originalKey;
  });
  const realFetch = globalThis.fetch;
  let mode = 'safe';
  t.mock.method(globalThis, 'fetch', (url, options) => {
    if (url !== 'https://api.openai.com/v1/moderations') return realFetch(url, options);
    return Promise.resolve(
      mode === 'unavailable'
        ? new Response('', { status: 503 })
        : Response.json({
            results: [{ flagged: mode === 'unsafe', categories: { sexual: mode === 'unsafe' } }],
          }),
    );
  });
  const bytes = await sharp({ create: { width: 10, height: 10, channels: 3, background: 'blue' } })
    .png()
    .toBuffer();
  const body = {
    rating: 5,
    body: 'Sách đẹp, đóng gói cẩn thận.',
    photo: 'data:image/png;base64,' + bytes.toString('base64'),
  };
  const path = '/books/book/reviews';
  const published = await call(path, { as: 'reader', method: 'PUT', body });
  assert.equal(published.status, 200);
  assert.equal(published.data.mine.status, 'published');
  assert.match(published.data.items[0].photo, /review-photo/);
  for (const next of ['unsafe', 'unavailable']) {
    mode = next;
    assert.equal(
      (await call(path, { as: 'reader', method: 'PUT', body: { ...body, rating: 2 } })).status,
      422,
    );
    assert.equal((await call(path)).data.average, 5);
  }
  assert.equal(
    db.prepare("SELECT count(*) n FROM review_moderation WHERE status='pending'").get().n,
    0,
  );
});

test('audit pagination keeps a stable order and applies day and role filters before paging', async (t) => {
  const { db, call } = await storefront(t);
  const insert = db.prepare(
    'INSERT INTO audit_logs (id,actor,action,entity_id,details,created_at,actor_role) VALUES (?,?,?,?,?,?,?)',
  );
  for (let i = 0; i < 34; i++)
    insert.run(
      `log-${i}`,
      'owner',
      'book.updated',
      'book',
      '{}',
      '2026-12-07T17:30:00.000Z',
      i < 32 ? 'owner' : 'staff',
    );
  insert.run(
    'previous-day',
    'owner',
    'book.updated',
    'book',
    '{}',
    '2026-12-07T16:30:00.000Z',
    'owner',
  );
  const get = (page) =>
    call(`/admin/audit?day=2026-12-08&role=owner&pageSize=15&page=${page}`, { as: 'owner' });
  const first = await get(1),
    second = await get(2),
    third = await get(3);
  assert.equal(first.status, 200);
  assert.equal(first.data.length, 16); // One lookahead row indicates another page.
  assert.equal(second.data.length, 16);
  assert.equal(third.data.length, 2);
  const visible = [...first.data.slice(0, 15), ...second.data.slice(0, 15), ...third.data];
  assert.deepEqual(
    visible.map((row) => row.id),
    Array.from({ length: 32 }, (_, i) => `log-${31 - i}`),
  );
  assert.equal((await call('/admin/audit?pageSize=0&page=1', { as: 'owner' })).status, 400);
  assert.equal((await call('/admin/audit?pageSize=999&page=1', { as: 'owner' })).status, 400);
});

test('staff privileges apply to API reads, path variants, grants and revoked sessions', async (t) => {
  const { db, call, cookies } = await storefront(t);
  const password = 'TestStaff!2026';
  const request = {
    name: 'Nhân viên kho',
    email: 'staff@book.example',
    password,
    permissions: ['inventory', 'overview'],
  };
  const response = await call('/admin/staff', { method: 'POST', as: 'owner', body: request });
  assert.equal(response.status, 201);
  const login = await call('/auth/login', {
    method: 'POST',
    body: { email: request.email, password },
  });
  assert.equal(login.status, 200);
  assert.equal(login.data.adminOwner, false);
  cookies.staff = login.cookie;
  assert.equal((await call('/admin/books', { as: 'staff' })).status, 200);
  assert.equal(
    (
      await call('/admin/books/book/STOCK', {
        as: 'staff',
        method: 'POST',
        body: { delta: 1, reason: 'Kiểm kê' },
      })
    ).status,
    200,
  );
  assert.equal((await call('/admin/orders', { as: 'staff' })).status, 403);
  assert.equal((await call('/admin/staff', { as: 'staff' })).status, 403);
  assert.equal((await call('/admin/payment-transactions', { as: 'staff' })).status, 403);
  db.prepare("UPDATE audit_logs SET created_at = ? WHERE action = 'inventory.adjusted'").run(
    '2026-12-01T17:00:00.000Z',
  );
  const day = await call('/admin/audit?day=2026-12-02&role=staff&page=1', { as: 'owner' });
  assert.equal(day.status, 200);
  assert.equal(day.data.length, 1);
  assert.equal(day.data[0].actor_role, 'staff');
  assert.equal(day.data[0].actor_name, request.name);
  assert.deepEqual(
    (await call('/admin/audit?day=2026-12-01&role=staff', { as: 'owner' })).data,
    [],
  );
  assert.deepEqual(
    (await call('/admin/audit?day=2026-12-02&role=owner', { as: 'owner' })).data,
    [],
  );
  assert.equal((await call('/admin/audit?role=staff', { as: 'staff' })).status, 403);
  const update = (body) =>
    call(`/admin/staff/${response.data.id}`, { as: 'owner', method: 'PATCH', body });
  assert.equal((await update({ active: true, permissions: ['payments'] })).status, 400);
  assert.equal((await update({ active: true, permissions: ['catalog'] })).status, 200);
  assert.equal(
    (
      await call('/admin/books/book/STOCK', {
        as: 'staff',
        method: 'POST',
        body: { delta: 1, reason: 'Kiểm kê' },
      })
    ).status,
    403,
  );
  assert.equal((await update({ active: false, permissions: ['catalog'] })).status, 200);
  assert.equal((await call('/admin/books', { as: 'staff' })).status, 401);
  assert.equal(
    (await call('/auth/login', { method: 'POST', body: { email: request.email, password } }))
      .status,
    401,
  );
});

test('SePay only confirms an authenticated exact transfer once, including late cancelled orders', async (t) => {
  const { call } = await storefront(t);
  const previousSecret = process.env.SEPAY_WEBHOOK_API_KEY;
  const secret = randomUUID();
  process.env.SEPAY_WEBHOOK_API_KEY = secret;
  t.after(() => {
    if (previousSecret === undefined) delete process.env.SEPAY_WEBHOOK_API_KEY;
    else process.env.SEPAY_WEBHOOK_API_KEY = previousSecret;
  });
  const config = { bank: '970436', account: '1234567890', holder: 'TEST SHOP' };
  assert.equal(
    (await call('/admin/payment-config', { as: 'owner', method: 'PUT', body: config })).status,
    200,
  );
  const place = async () => {
    const result = await call('/orders', {
      as: 'reader',
      method: 'POST',
      headers: { 'Idempotency-Key': randomUUID() },
      body: {
        paymentMethod: 'qr',
        customer: {
          name: 'Test reader',
          phone: '0901234567',
          address: '123 Test street',
          city: 'Hà Nội',
        },
        items: [{ bookId: 'book', quantity: 1 }],
      },
    });
    assert.equal(result.status, 201);
    return result.data.order;
  };
  const order = await place();
  const transfer = {
    id: 1001,
    gateway: 'Vietcombank',
    accountNumber: config.account,
    content: `FT1000 chuyen khoan ${order.payment.reference}`,
    transferType: 'in',
    transferAmount: order.total,
  };
  const webhook = (body, authorization = `Apikey ${secret}`) =>
    call('/payments/sepay/webhook', {
      method: 'POST',
      headers: { Authorization: authorization },
      body,
    });
  const get = async (id) => (await call(`/orders/${id}`, { as: 'reader' })).data;
  assert.equal((await webhook(transfer, 'Apikey wrong')).status, 401);
  assert.equal(
    (await webhook({ ...transfer, id: 1002, transferAmount: order.total - 1 })).status,
    200,
  );
  assert.equal((await webhook({ ...transfer, id: 1003, accountNumber: '0000000000' })).status, 200);
  assert.equal((await webhook({ ...transfer, id: 1004, gateway: 'MBBank' })).status, 200);
  assert.equal((await get(order.id)).payment.status, 'pending');
  assert.deepEqual((await webhook(transfer)).data, { success: true });
  await webhook(transfer);
  await webhook({ ...transfer, id: 1005 });
  const paid = await get(order.id);
  assert.equal(paid.payment.status, 'paid');
  assert.equal(paid.timeline.filter((event) => event.type === 'payment_received').length, 1);
  const cancelled = await place();
  await call(`/admin/orders/${cancelled.id}/status`, {
    as: 'owner',
    method: 'PATCH',
    body: { status: 'cancelled', reason: 'Không thể giao đơn theo lịch đã chọn.' },
  });
  await webhook({ ...transfer, id: 1006, content: `Transfer ${cancelled.payment.reference}` });
  const late = await get(cancelled.id);
  assert.equal(late.status, 'cancelled');
  assert.equal(late.payment.status, 'refund_required');
  assert.equal(late.timeline.at(-1).type, 'refund_required');
  const events = (await call('/admin/payment-transactions', { as: 'owner' })).data;
  assert.equal(events.filter((event) => event.id === '1001').length, 1);
  assert.equal(events.find((event) => event.id === '1005').outcome, 'extra_transfer');
});
