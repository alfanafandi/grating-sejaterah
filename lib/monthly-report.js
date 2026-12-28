import { rows } from "./db.mjs";

export function reportPeriod({ tahun, bulan }, now = new Date()) {
  const currentYear = Number(now.toLocaleString("id-ID", { year: "numeric", timeZone: "Asia/Jakarta" }));
  const year = typeof tahun === "string" && /^\d{4}$/.test(tahun) && +tahun >= 1970 && +tahun <= currentYear
    ? Number(tahun) : currentYear;
  const month = typeof bulan === "string" && /^(0?[1-9]|1[0-2])$/.test(bulan) ? Number(bulan) : 0;
  return { year, month, currentYear };
}

export async function monthlyReport({ year, month }) {
  // Database sessions use UTC. Midnight WIB is 17:00 UTC on the previous day.
  const start = new Date(Date.UTC(year, month ? month - 1 : 0, 1, -7));
  const end = new Date(Date.UTC(year, month || 12, 1, -7));
  const [requests, payments, refunds] = await Promise.all([
    rows(`SELECT MONTH(created_at + INTERVAL 7 HOUR) AS period, COUNT(*) AS requests
          FROM inquiries WHERE created_at >= ? AND created_at < ?
          GROUP BY period`, [start, end]),
    rows(`SELECT MONTH(verified_at + INTERVAL 7 HOUR) AS period, COUNT(*) AS payments,
                 SUM(IF(payment_stage = 'DP', amount, 0)) AS dp,
                 SUM(IF(payment_stage = 'PELUNASAN', amount, 0)) AS balance,
                 SUM(amount) AS income
          FROM inquiry_payments WHERE verified_at >= ? AND verified_at < ?
          GROUP BY period`, [start, end]),
    rows(`SELECT MONTH(verified_at + INTERVAL 7 HOUR) AS period, SUM(amount) AS refunded
          FROM inquiry_refunds WHERE verified_at >= ? AND verified_at < ?
          GROUP BY period`, [start, end]),
  ]);

  return Array.from({ length: month ? 1 : 12 }, (_, index) => {
    const period = month || index + 1;
    const gross = Number(payments.find(row => row.period === period)?.income || 0);
    const refunded = Number(refunds.find(row => row.period === period)?.refunded || 0);
    return {
      period, requests: 0, payments: 0, dp: 0, balance: 0,
      ...requests.find(row => row.period === period),
      ...payments.find(row => row.period === period),
      gross, refunded, income: (Math.round(gross * 100) - Math.round(refunded * 100)) / 100,
    };
  });
}
