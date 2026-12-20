import { requireAdmin } from "@/lib/auth";
import { money } from "@/lib/format";
import { monthlyReport, reportPeriod } from "@/lib/monthly-report";
import styles from "./report.module.css";

const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2020, i, 1).toLocaleString("id-ID", { month: "long" })
);
const columns = ["Bulan", "Permintaan", "Pembayaran", "DP", "Pelunasan", "Pemasukan"];

export default async function MonthlyReportPage({ searchParams }) {
  await requireAdmin();
  const { year, month, currentYear } = reportPeriod(await searchParams);
  const data = await monthlyReport({ year, month });
  const period = month ? months[month - 1] + " " + year : String(year);
  const totalRequests = data.reduce((sum, row) => sum + row.requests, 0);
  const totalPayments = data.reduce((sum, row) => sum + row.payments, 0);
  const income = data.reduce((sum, row) => sum + Math.round(Number(row.income) * 100), 0) / 100;

  return <>
    <div className="admin-heading">
      <h1>Rekap bulanan</h1>
      <form key={period} className={styles.filters} method="get">
        <label>Bulan
          <select name="bulan" defaultValue={month}>
            <option value="0">Semua bulan</option>
            {months.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
          </select>
        </label>
        <label>Tahun
          <input name="tahun" type="number" min="1970" max={currentYear} required defaultValue={year} />
        </label>
        <button className="button primary">Terapkan</button>
      </form>
    </div>
    <div className={"metrics " + styles.summary}>
      <div className="metric"><div><span>Pemasukan {period}</span><strong>{money(income)}</strong></div></div>
      <div className="metric"><div><span>Permintaan masuk</span><strong>{totalRequests}</strong></div></div>
      <div className="metric"><div><span>Pembayaran terverifikasi</span><strong>{totalPayments}</strong></div></div>
    </div>
    <section className={"panel " + styles.report}>
      <h2>Rincian {period}</h2>
      <p>Permintaan dihitung saat masuk. DP dan pelunasan dihitung terpisah sesuai tanggal verifikasi (WIB).</p>
      {!totalRequests && !totalPayments
        ? <p>Belum ada permintaan atau pembayaran pada periode ini.</p>
        : <div className="table-wrap">
          <table className="data-table" aria-label={"Rekap " + period}>
            <thead><tr>{columns.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{data.map(row => <tr key={row.period}>
              {[months[row.period - 1], row.requests, row.payments, money(row.dp), money(row.balance), money(row.income)].map((value, i) =>
                <td key={columns[i]}><span className="cell-label" aria-hidden="true">{columns[i]}</span>{value}</td>
              )}
            </tr>)}</tbody>
          </table>
        </div>}
    </section>
  </>;
}
