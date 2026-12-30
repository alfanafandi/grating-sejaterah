import { requireAdmin } from "@/lib/auth";
import { CustomSelect } from "@/components/custom-select";
import { MonthlyReportCharts } from "@/components/monthly-report-charts";
import { money } from "@/lib/format";
import { monthlyReport, reportPeriod } from "@/lib/monthly-report";
import styles from "./report.module.css";

const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2020, i, 1).toLocaleString("id-ID", { month: "long" })
);
const columns = ["Bulan", "Permintaan", "Pembayaran", "DP", "Pelunasan", "Bruto", "Dikembalikan", "Neto"];

export default async function MonthlyReportPage({ searchParams }) {
  await requireAdmin();
  const { year, month, currentYear } = reportPeriod(await searchParams);
  const data = await monthlyReport({ year, month });
  const period = month ? months[month - 1] + " " + year : String(year);
  const totalRequests = data.reduce((sum, row) => sum + row.requests, 0);
  const totalCompleted = data.reduce((sum, row) => sum + row.completed, 0);
  const totalInProgress = data.reduce((sum, row) => sum + row.inProgress, 0);
  const totalPayments = data.reduce((sum, row) => sum + row.payments, 0);
  const income = data.reduce((sum, row) => sum + Math.round(Number(row.income) * 100), 0) / 100;

  return <>
    <div className="admin-heading">
      <h1>Rekap bulanan</h1>
      <form key={period} className={styles.filters} method="get">
        <CustomSelect label="Bulan" name="bulan" defaultValue={month} className="report-month-select" options={[["0", "Semua bulan"], ...months.map((name, i) => [String(i + 1), name])]} />
        <label>Tahun
          <input name="tahun" type="number" min="1970" max={currentYear} required defaultValue={year} />
        </label>
        <button className="button primary">Terapkan</button>
      </form>
    </div>
    <div className={"metrics " + styles.summary}>
      <div className="metric"><div><span>Total pendapatan terverifikasi ({period})</span><strong>{money(income)}</strong></div></div>
      <div className="metric"><div><span>Total pesanan</span><strong>{totalRequests}</strong></div></div>
      <div className="metric"><div><span>Pesanan selesai</span><strong>{totalCompleted}</strong></div></div>
      <div className="metric"><div><span>Pesanan berjalan</span><strong>{totalInProgress}</strong></div></div>
    </div>
    <MonthlyReportCharts data={data} period={period} />
    <section className={"panel " + styles.report}>
      <h2>Rincian {period}</h2>
      <p>Permintaan dihitung saat masuk. DP dan pelunasan dihitung terpisah sesuai tanggal verifikasi (WIB). Neto mengurangi penerimaan bruto dengan pengembalian yang dicatat pada periode ini.</p>
      {!totalRequests && !totalPayments && !data.some(row => row.refunded)
        ? <p>Belum ada permintaan atau pembayaran pada periode ini.</p>
        : <div className="table-wrap">
          <table className="data-table" aria-label={"Rekap " + period}>
            <thead><tr>{columns.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{data.map(row => <tr key={row.period}>
              {[months[row.period - 1], row.requests, row.payments, money(row.dp), money(row.balance), money(row.gross), money(row.refunded), money(row.income)].map((value, i) =>
                <td key={columns[i]}><span className="cell-label" aria-hidden="true">{columns[i]}</span>{value}</td>
              )}
            </tr>)}</tbody>
          </table>
        </div>}
    </section>
  </>;
}
