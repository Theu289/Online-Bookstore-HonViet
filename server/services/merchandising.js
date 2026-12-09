import { toBook } from '../db.js';

export function flashSales(db) {
  return db
    .prepare(
      `
    WITH usage AS (
      SELECT json_extract(line.value, '$.flashSaleId') AS sale_id,
             SUM(json_extract(line.value, '$.quantity')) AS units,
             SUM(CASE WHEN orders.status = 'completed' THEN json_extract(line.value, '$.quantity') ELSE 0 END) AS sold
      FROM orders, json_each(orders.items) AS line
      WHERE orders.status <> 'cancelled' AND json_extract(line.value, '$.flashSaleId') IS NOT NULL
      GROUP BY sale_id
    )
    SELECT sale.*, books.title, books.price AS base_price, books.stock, (books.active = 1) AS book_active,
           COALESCE(usage.units, 0) AS used, COALESCE(usage.sold, 0) AS sold
    FROM flash_sales AS sale JOIN books ON books.id = sale.book_id
    LEFT JOIN usage ON usage.sale_id = sale.id
    ORDER BY sale.starts_at DESC, sale.id
  `,
    )
    .all();
}

export function activeSales(db, now = new Date().toISOString()) {
  const active = flashSales(db).filter(
    (sale) =>
      sale.active &&
      sale.book_active === 1 &&
      sale.stock > 0 &&
      sale.price < sale.base_price &&
      sale.starts_at <= now &&
      sale.ends_at > now &&
      sale.used < sale.quota,
  );
  return new Map(active.map((sale) => [sale.book_id, sale]));
}

export function productViews(db) {
  const offers = activeSales(db);
  const sold = new Map(
    db
      .prepare(
        `
    SELECT json_extract(line.value, '$.bookId') AS id,
      SUM(json_extract(line.value, '$.quantity')) AS count,
      SUM(CASE WHEN orders.id LIKE 'DEMO-%' THEN json_extract(line.value, '$.quantity') ELSE 0 END) AS demo
    FROM orders, json_each(orders.items) AS line
    WHERE orders.status = 'completed' GROUP BY json_extract(line.value, '$.bookId')
  `,
      )
      .all()
      .map((row) => [row.id, row]),
  );
  return (row) => {
    const book = toBook(row);
    const offer = offers.get(row.id);
    const sales = sold.get(row.id);
    return {
      ...book,
      basePrice: book.price,
      price: offer?.price ?? book.price,
      sold: sales?.count ?? 0,
      demoSold: sales?.demo ?? 0,
      flashSale: offer
        ? {
            id: offer.id,
            endsAt: offer.ends_at,
            quota: offer.quota,
            used: offer.used,
            sold: offer.sold,
            remaining: Math.min(offer.quota - offer.used, book.stock),
          }
        : null,
    };
  };
}
