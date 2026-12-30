import { money } from "@/lib/format";

const shortMonths = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function BarChartCard({ title, subtitle, series, data, formatValue }) {
  const maxValue = Math.max(
    1,
    ...data.flatMap((row) => series.map((s) => Number(row[s.key] || 0))),
  );
  const hasAny = data.some((row) => series.some((s) => Number(row[s.key] || 0) > 0));

  return <section className="panel chart-card" aria-label={title}>
    <div className="chart-head">
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <ul className="chart-legend" aria-label="Legenda grafik">
        {series.map((s) => (
          <li key={s.key}>
            <span className="chart-swatch" style={{ background: s.color }} aria-hidden="true" />
            <span>{s.label}</span>
          </li>
        ))}
      </ul>
    </div>

    {!hasAny ? (
      <p className="empty">Belum ada data pada periode yang dipilih.</p>
    ) : (
      <div className="chart-scroll">
        <div className="chart-bars" style={{ "--cols": data.length }}>
          {data.map((row) => (
            <div key={row.period} className="chart-group">
              <div className="chart-group-bars">
                {series.map((s) => {
                  const val = Number(row[s.key] || 0);
                  const pct = val > 0 ? Math.max(4, Math.round((val / maxValue) * 100)) : 0;
                  return (
                    <div
                      key={s.key}
                      className="chart-bar"
                      style={{ height: `${pct}%`, background: s.color }}
                      title={`${shortMonths[row.period - 1]} — ${s.label}: ${formatValue(val)}`}
                    />
                  );
                })}
              </div>
              <span className="chart-xlabel">{shortMonths[row.period - 1]}</span>
            </div>
          ))}
        </div>
      </div>
    )}
  </section>;
}

export function MonthlyReportCharts({ data, period }) {
  const orderSeries = [
    { key: "requests", label: "Pesanan Masuk", color: "#202522" },
    { key: "completed", label: "Pesanan Selesai", color: "#2f7a47" },
    { key: "inProgress", label: "Masih Berjalan", color: "#c41212" },
  ];
  const revenueSeries = [
    { key: "dp", label: "DP Terverifikasi", color: "#d97706" },
    { key: "balance", label: "Pelunasan Terverifikasi", color: "#2f7a47" },
    { key: "gross", label: "Total Uang Masuk", color: "#c41212" },
  ];

  return <div className="report-charts-grid">
    <BarChartCard
      title={`Grafik Pesanan (${period})`}
      subtitle="Jumlah pesanan masuk, selesai, dan yang masih berjalan."
      series={orderSeries}
      data={data}
      formatValue={(v) => `${v} pesanan`}
    />
    <BarChartCard
      title={`Grafik Pendapatan (${period})`}
      subtitle="Penerimaan DP, pelunasan, dan total uang masuk berdasarkan tanggal verifikasi."
      series={revenueSeries}
      data={data}
      formatValue={(v) => money(v)}
    />
  </div>;
}
