import { Breadcrumbs } from "@/components/breadcrumbs";
import { CartPage } from "@/components/quote";
import { products } from "@/lib/catalog";

export const metadata = { robots: { index: false, follow: false }, title: "Keranjang" };

export default async function Cart() {
  return <>
    <section className="portfolio-intro">
      <div className="frame">
        <Breadcrumbs current="Keranjang" />
        <div className="page-heading">
          <h1>Keranjang penawaran</h1>
          <p>Periksa item, catatan spesifikasi, dan jumlah sebelum mengajukan penawaran.</p>
        </div>
      </div>
    </section>
    <section className="frame catalog-page cart-page-section">
      <CartPage products={await products()} />
    </section>
  </>;
}
