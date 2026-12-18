import { longDate, plainMoney } from "@/lib/format";

function specLines(specSnapshot) {
  if (!specSnapshot) return [];
  return String(specSnapshot)
    .split(/\r?\n| · /)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(":");
      if (idx === -1) return { label: "", value: line };
      return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
    });
}

export function InvoiceDocument({
  entry,
  type,
  invoiceNumber,
  invoiceIssuedAt,
  companyName,
  companyAddress,
  bankInfo = "",
  id = "invoice-sheet-root",
}) {
  const totalAmount = Number(entry.total_amount || 0);
  const additionalFee = Number(entry.additional_fee || 0);
  const dpAmount = Number(entry.dp_amount || 0);
  const verifiedPaid = (entry.payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const remainingAmount = type === "dp"
    ? Number(entry.remaining_amount || 0)
    : Math.max(0, totalAmount - verifiedPaid);

  const docTag = type === "dp" ? "TAGIHAN DP" : "TAGIHAN PELUNASAN";
  const docStatus = type === "dp"
    ? "TAGIHAN DP — MENUNGGU PEMBAYARAN"
    : "TAGIHAN PELUNASAN — MENUNGGU PEMBAYARAN";
  const docTitle = type === "dp" ? "Invoice Tagihan DP (20%)" : "Invoice Tagihan Pelunasan";

  return <article id={id} className="invoice-sheet" aria-label={docTitle}>
    <header className="invoice-ref-header">
      <img src="/images/grating-sejahterah-logo.webp" alt="Logo GRATING SEJAHTERA" width={116} height={116} className="invoice-ref-logo" />
      <div className="invoice-ref-brand">
        <h1>{companyName}</h1>
        <p>{companyAddress}</p>
      </div>
    </header>

    <hr className="invoice-ref-black-line" />

    <div className="invoice-ref-doc-row">
      <table className="invoice-ref-meta-table">
        <tbody>
          <tr><td>No.</td><td>: {invoiceNumber}</td></tr>
          <tr><td>Tanggal</td><td>: {longDate(invoiceIssuedAt)}</td></tr>
        </tbody>
      </table>
      <span className="invoice-status-pill">{docStatus}</span>
    </div>

    <section className="invoice-ref-recipient" aria-label="Penerima invoice">
      <p className="invoice-ref-kepada">Kepada Yth,</p>
      <p className="invoice-ref-customer">{entry.customer_name}</p>
      <p className="preserve">{entry.shipping_address}</p>
      <p>
        No. Telp : {entry.customer_phone}
        {entry.customer_email ? `  |  Email : ${entry.customer_email}` : ""}
      </p>
    </section>

    <section className="invoice-ref-intro">
      <p>Dengan Hormat,</p>
      <p>Dengan ini kami mengirimkan <strong>Invoice ({docTag})</strong> dengan rincian sebagai berikut :</p>
    </section>

    <section className="invoice-table-section" aria-label="Rincian pekerjaan dan pembayaran">
      <table className="invoice-table invoice-ref-table">
        <thead>
          <tr>
            <th className="col-no">NO</th>
            <th className="col-spec">SPESIFIKASI PEKERJAAN</th>
            <th className="col-vol">VOL</th>
            <th className="col-unit">SATUAN</th>
            <th className="col-money">HARGA SATUAN<br />(Rp)</th>
            <th className="col-money">TOTAL HARGA<br />(Rp)</th>
          </tr>
        </thead>
        <tbody>
          {entry.items.map((item, idx) => {
            const unitPrice = Number(item.unit_price_snapshot || 0);
            const lineTotal = unitPrice * Number(item.quantity || 0);
            const lines = specLines(item.spec_snapshot);
            return <tr key={item.id}>
              <td className="col-no">{idx + 1}</td>
              <td className="col-spec">
                <strong className="invoice-item-title">{item.product_name_snapshot}</strong>
                {lines.length > 0 && (
                  <table className="invoice-spec-grid">
                    <tbody>
                      {lines.map((line, lineIdx) => (
                        <tr key={lineIdx}>
                          {line.label ? (
                            <>
                              <td className="spec-k">{line.label}</td>
                              <td className="spec-v">: {line.value}</td>
                            </>
                          ) : (
                            <td colSpan={2}>{line.value}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {item.item_notes && <span className="invoice-spec-line">Catatan : {item.item_notes}</span>}
              </td>
              <td className="col-vol">{item.quantity}</td>
              <td className="col-unit">{item.unit_snapshot}</td>
              <td className="col-money">{plainMoney(unitPrice)}</td>
              <td className="col-money">{plainMoney(lineTotal)}</td>
            </tr>;
          })}
          {additionalFee > 0 && (
            <tr>
              <td className="col-no">{entry.items.length + 1}</td>
              <td className="col-spec"><strong className="invoice-item-title">Biaya Tambahan</strong></td>
              <td className="col-vol">1</td>
              <td className="col-unit">Paket</td>
              <td className="col-money">{plainMoney(additionalFee)}</td>
              <td className="col-money">{plainMoney(additionalFee)}</td>
            </tr>
          )}
          <tr className="invoice-sum-row">
            <td colSpan={5} className="invoice-sum-label">TOTAL HARGA</td>
            <td className="invoice-sum-val">{plainMoney(totalAmount)}</td>
          </tr>
          <tr className="invoice-sum-row invoice-dp-row">
            <td colSpan={5} className="invoice-sum-label">{type === "dp" ? "DP 20%" : "DP TERVERIFIKASI"}</td>
            <td className="invoice-sum-val">{plainMoney(type === "dp" ? dpAmount : verifiedPaid)}</td>
          </tr>
          <tr className="invoice-sum-row">
            <td colSpan={5} className="invoice-sum-label">SISA PEMBAYARAN</td>
            <td className="invoice-sum-val">{plainMoney(remainingAmount)}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section className="invoice-ref-nb" aria-label="Catatan">
      <p className="invoice-ref-nb-title">NB :</p>
      <ul>
        <li>Harga belum termasuk PPN</li>
        <li>DP minimal 20% dari total harga</li>
        <li>Pembayaran dapat dilakukan melalui transfer / tunai</li>
        {entry.custom_notes && <li>{entry.custom_notes}</li>}
      </ul>
    </section>

    <hr className="invoice-ref-red-line" />

    <section className="invoice-ref-bank" aria-label="Informasi rekening pembayaran">
      <p className="invoice-ref-bank-title">Transfer Pembayaran ke :</p>
      {bankInfo ? (
        <p className="invoice-ref-bank-detail">{bankInfo}</p>
      ) : (
        <div className="invoice-ref-bank-row">
          <span className="invoice-bank-badge">BCA</span>
          <strong className="invoice-bank-num">3251624532 &nbsp;a.n. Hanata</strong>
        </div>
      )}
    </section>

    <footer className="invoice-ref-footer">
      <p>Demikian Invoice ini kami sampaikan.</p>
      <p>Atas Perhatian dan Kerjasamanya, kami ucapkan terima kasih.</p>
    </footer>
  </article>;
}
