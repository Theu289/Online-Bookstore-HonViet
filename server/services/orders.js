import { randomBytes } from 'node:crypto';
import { transaction, movement, audit, toOrder } from '../db.js';
import { hash } from '../auth.js';
import { activeSales } from './merchandising.js';
import { priceSummary } from './checkout.js';
import { paymentConfig } from './payments.js';
import { compactOrderToken } from './order-access.js';
import { notifyAccount } from './notifications.js';
export const transitions = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: [],
  cancelled: [],
};
const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};

function orderItems(db, input, now) {
  const grouped = new Map();
  for (const item of input.items)
    grouped.set(item.bookId, (grouped.get(item.bookId) || 0) + item.quantity);
  const items = [];
  let subtotal = 0;
  const sales = activeSales(db, now);
  const quotedPrices = new Map(input.items.map((item) => [item.bookId, item.expectedPrice]));
  for (const [bookId, quantity] of grouped) {
    if (quantity > 20) fail('Mỗi đầu sách tối đa 20 cuốn mỗi đơn.');
    const book = db.prepare('SELECT * FROM books WHERE id=? AND active=1').get(bookId);
    if (!book) fail('Một đầu sách không còn được bán.', 409);
    if (book.stock < quantity) fail(`“${book.title}” chỉ còn ${book.stock} cuốn.`, 409);
    const data = JSON.parse(book.data);
    const sale = sales.get(bookId);
    if (sale && quantity > sale.quota - sale.used)
      fail(
        `Flash sale của “${book.title}” chỉ còn ${sale.quota - sale.used} suất. Hãy giảm số lượng.`,
        409,
      );
    const price = sale?.price ?? book.price;
    const expectedPrice = quotedPrices.get(bookId);
    if (expectedPrice !== undefined && expectedPrice !== price)
      fail(`Giá của “${book.title}” vừa thay đổi. Hãy kiểm tra lại trước khi đặt hàng.`, 409);
    items.push({
      bookId,
      title: book.title,
      category: book.category,
      image: data.displayImage || data.image,
      price,
      quantity,
      ...(sale && { flashSaleId: sale.id }),
    });
    subtotal += price * quantity;
  }
  return { items, subtotal };
}

export function quoteOrder(db, input, now = new Date().toISOString()) {
  const { items, subtotal } = orderItems(db, input, now);
  const summary = priceSummary(
    db,
    {
      subtotal,
      couponCode: input.couponCode,
      deliveryMethod: input.deliveryMethod,
      city: input.customer?.city || input.city,
    },
    now,
  );
  return { ...summary, items };
}

export function placeOrder(db, input, key, userId) {
  const requestHash = hash(JSON.stringify({ ...input, userId: userId || null }));
  return transaction(db, () => {
    const previous = db.prepare('SELECT * FROM orders WHERE idempotency_key=?').get(key);
    if (previous) {
      if (previous.request_hash !== requestHash) fail('Mã yêu cầu đã được dùng cho đơn khác.', 409);
      return { order: toOrder(previous, db), accessToken: compactOrderToken(key), repeated: true };
    }
    const now = new Date().toISOString();
    const bank = paymentConfig(db);
    if (input.paymentMethod === 'qr' && !bank.enabled)
      fail('Thanh toán QR chưa được cấu hình tài khoản nhận tiền.', 409);
    const { items, subtotal, shipping, discount, total, delivery, couponCode } = quoteOrder(
      db,
      input,
      now,
    );
    if (input.expectedTotal !== undefined && input.expectedTotal !== total)
      fail('Tổng thanh toán đã đổi. Vui lòng kiểm tra báo giá mới trước khi đặt.', 409);
    const id = `HV-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const accessToken = compactOrderToken(key);
    db.prepare('INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      id,
      userId || null,
      hash(accessToken),
      key,
      requestHash,
      JSON.stringify(input.customer),
      JSON.stringify(items),
      subtotal,
      shipping,
      total,
      'pending',
      input.note,
      now,
      now,
    );
    db.prepare('INSERT INTO order_terms VALUES (?,?,?,?)').run(
      id,
      couponCode,
      discount,
      JSON.stringify(delivery),
    );
    db.prepare(
      `INSERT INTO order_payments (order_id,method,status,reference,bank,account,holder)
      VALUES (?,?,'pending',?,?,?,?)`,
    ).run(
      id,
      input.paymentMethod || 'cod',
      id.replaceAll('-', ''),
      input.paymentMethod === 'qr' ? bank.bank : null,
      input.paymentMethod === 'qr' ? bank.account : null,
      input.paymentMethod === 'qr' ? bank.holder : null,
    );
    for (const item of items) {
      db.prepare('UPDATE books SET stock=stock-?,updated_at=? WHERE id=?').run(
        item.quantity,
        now,
        item.bookId,
      );
      movement(db, item.bookId, -item.quantity, `Đặt hàng ${id}`, userId || 'guest');
    }
    audit(db, userId || 'guest', 'order.created', id, { total, couponCode });
    return {
      order: toOrder(db.prepare('SELECT * FROM orders WHERE id=?').get(id), db),
      accessToken,
      repeated: false,
    };
  });
}
export function changeOrderStatus(db, id, status, actor, cancellation) {
  return transaction(db, () => {
    const order = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    if (!order) fail('Không tìm thấy đơn hàng.', 404);
    if (!transitions[order.status]?.includes(status))
      fail('Chuyển trạng thái không hợp lệ. Vui lòng tải lại đơn hàng.', 409);
    const payment = db.prepare('SELECT * FROM order_payments WHERE order_id=?').get(id);
    if (
      ['shipping', 'completed'].includes(status) &&
      payment?.method === 'qr' &&
      payment.status !== 'paid'
    )
      fail('Cần đối soát và xác nhận đã nhận tiền QR trước khi giao hàng.', 409);
    if (status === 'completed' && payment?.method === 'cod')
      db.prepare(
        "UPDATE order_payments SET status='paid',paid_at=?,confirmed_by=? WHERE order_id=?",
      ).run(new Date().toISOString(), actor, id);
    if (status === 'cancelled' && payment?.status === 'paid')
      db.prepare("UPDATE order_payments SET status='refund_required' WHERE order_id=?").run(id);
    if (status === 'cancelled')
      for (const item of JSON.parse(order.items)) {
        db.prepare('UPDATE books SET stock=stock+?,updated_at=? WHERE id=?').run(
          item.quantity,
          new Date().toISOString(),
          item.bookId,
        );
        movement(db, item.bookId, item.quantity, `Hoàn kho đơn hủy ${id}`, actor);
      }
    db.prepare('UPDATE orders SET status=?,updated_at=? WHERE id=?').run(
      status,
      new Date().toISOString(),
      id,
    );
    audit(db, actor, 'order.status', id, {
      from: order.status,
      to: status,
      ...(status === 'cancelled' && cancellation ? { cancellation } : {}),
    });
    if (status === 'cancelled')
      notifyAccount(db, order.user_id, {
        kind: 'order.cancelled',
        title: 'Đơn hàng của bạn đã bị hủy',
        body: cancellation?.reason
          ? `Lý do: ${cancellation.reason}`
          : 'Đơn hàng đã được hủy. Mở chi tiết để xem thông tin xử lý.',
        href: `/don-hang/${encodeURIComponent(id)}`,
        eventKey: `order.cancelled:${id}`,
      });
    return toOrder(db.prepare('SELECT * FROM orders WHERE id=?').get(id), db);
  });
}
