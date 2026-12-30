import { rows } from "./db.mjs";

export function reportPeriod({ tahun, bulan } = {}, now = new Date()) {
  const currentYear = Number(now.toLocaleString("id-ID", { year: "numeric", timeZone: "Asia/Jakarta" }));
  const currentMonth = Number(now.toLocaleString("id-ID", { month: "numeric", timeZone: "Asia/Jakarta" }));
  const year = typeof tahun === "string" && /^\d{4}$/.test(tahun) && +tahun >= 1970 && +tahun <= currentYear
    ? Number(tahun) : currentYear;
  const month = typeof bulan === "string" && /^(0?[0-9]|1[0-2])$/.test(bulan) ? Number(bulan) : currentMonth;
  return { year, month, currentYear };
}

export async function monthlyReport({ year, month }) {
  // Database sessions use UTC. Midnight WIB is 17:00 UTC on the previous day.
  const start = new Date(Date.UTC(year, month ? month - 1 : 0, 1, -7));
  const end = new Date(Date.UTC(year, month || 12, 1, -7));
  const [requests, payments, refunds] = await Promise.all([
    rows(`SELECT MONTH(created_at + INTERVAL 7 HOUR) AS period,
                 COUNT(*) AS requests,
                 SUM(IF(status = 'SIAP_DIKIRIM_SELESAI', 1, 0)) AS completed,
                 SUM(IF(status NOT IN ('SIAP_DIKIRIM_SELESAI', 'DITOLAK', 'DIBATALKAN'), 1, 0)) AS inProgress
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
    const reqRow = requests.find(row => row.period === period);
    const payRow = payments.find(row => row.period === period);
    const gross = Number(payRow?.income || 0);
    const refunded = Number(refunds.find(row => row.period === period)?.refunded || 0);
    return {
      period,
      requests: Number(reqRow?.requests || 0),
      completed: Number(reqRow?.completed || 0),
      inProgress: Number(reqRow?.inProgress || 0),
      payments: Number(payRow?.payments || 0),
      dp: Number(payRow?.dp || 0),
      balance: Number(payRow?.balance || 0),
      gross,
      refunded,
      income: (Math.round(gross * 100) - Math.round(refunded * 100)) / 100,
    };
  });
}
