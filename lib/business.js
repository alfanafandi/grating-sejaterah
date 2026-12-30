const defaultAddress = "Jalan Ir Juanda, No. 22, utara Balai Desa Damarsi, Buduran, Sidoarjo.";
export const businessName = "GRATING SEJAHTERA";
export const publicBrand = "UD Grating Sejahterah";

// Normalize the old demo label without replacing unrelated profile names.
export function publicBusiness(company) {
  const details = business(company);
  if (/^(?:ud\.?\s+)?grating\s+sejah?terah?$/i.test(details.name.trim())) {
    details.name = publicBrand;
  }
  return details;
}

export function salesNumber(profileNumber, configured = process.env.SALES_WHATSAPP) {
  // Same public workshop number as the initial profile and contact page.
  const value = String(profileNumber || configured || "6289687214715").trim().replace(/^\+/, "");
  return /^[1-9]\d{7,14}$/.test(value) ? value : null;
}

export function business(company) {
  const phone = salesNumber(company?.whatsapp_number);
  const address = company?.address && company.address !== "Sidoarjo, Jawa Timur" ? company.address : defaultAddress;
  return {
    name: company?.company_name || businessName,
    phone,
    displayPhone: phone?.replace(/^62/, "0") || "Belum tersedia",
    address,
    hours: company?.opening_hours || "08.00–16.00",
    maps: company?.maps_url || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(address),
    embed: "https://maps.google.com/maps?hl=id&output=embed&q=" + encodeURIComponent(address),
  };
}
