export function deliveryOptions(subtotal, city = '') {
  const local = /^(ha noi|(?:tp\.?\s*|thanh pho )?(?:ho chi minh|hcm))$/i.test(
    city
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .trim(),
  );
  return [
    {
      id: 'standard',
      label: 'Giao tiêu chuẩn',
      price: subtotal >= 300000 ? 0 : 30000,
      eta: local ? '2–3 ngày làm việc' : '3–5 ngày làm việc',
    },
    ...(local
      ? [{ id: 'express', label: 'Giao ưu tiên', price: 49000, eta: '1–2 ngày làm việc' }]
      : []),
  ];
}

export function listCoupons(db) {
  return db
    .prepare(
      `
    SELECT c.*, (SELECT COUNT(*) FROM order_terms t JOIN orders o ON o.id=t.order_id
        WHERE t.coupon_code=c.code AND o.status <> 'cancelled') AS used
    FROM coupons c ORDER BY c.code
  `,
    )
    .all();
}

export function publicCoupons(db, now = new Date().toISOString()) {
  return listCoupons(db)
    .filter(
      (coupon) =>
        ['HONVIET10', 'GIAOSACH'].includes(coupon.code) &&
        coupon.active &&
        coupon.used < coupon.usage_limit &&
        coupon.starts_at <= now &&
        (!coupon.ends_at || coupon.ends_at > now),
    )
    .map(({ code, kind, value, minimum }) => ({ code, kind, value, minimum }));
}

export function priceSummary(db, { subtotal, couponCode, city, deliveryMethod }, now) {
  const deliveries = deliveryOptions(subtotal, city);
  const delivery = deliveries.find((option) => option.id === (deliveryMethod || 'standard'));
  if (!delivery)
    throw Object.assign(new Error('Phương thức giao hàng không khả dụng tại địa chỉ này.'), {
      status: 400,
    });
  let discount = 0;
  let shipping = delivery.price;
  let applied = null;
  if (couponCode) {
    const coupon = listCoupons(db).find((row) => row.code === couponCode);
    const invalid = (message) => {
      throw Object.assign(new Error(message), { status: 409 });
    };
    if (!coupon?.active || coupon.starts_at > now || (coupon.ends_at && coupon.ends_at <= now))
      invalid('Mã giảm giá không hợp lệ hoặc đã hết hiệu lực.');
    if (coupon.used >= coupon.usage_limit) invalid('Mã giảm giá đã hết lượt sử dụng.');
    if (subtotal < coupon.minimum)
      invalid(
        'Đơn cần tối thiểu ' +
          coupon.minimum.toLocaleString('vi-VN') +
          ' ₫ tiền sách để áp dụng mã.',
      );
    if (coupon.kind === 'shipping') {
      if (!shipping) invalid('Phương thức giao hàng đã miễn phí.');
      shipping = 0;
    } else {
      discount = Math.min(
        subtotal,
        coupon.kind === 'percent' ? Math.floor((subtotal * coupon.value) / 100) : coupon.value,
      );
    }
    applied = coupon.code;
  }
  return {
    subtotal,
    shipping,
    discount,
    total: subtotal - discount + shipping,
    delivery,
    deliveries,
    couponCode: applied,
  };
}
