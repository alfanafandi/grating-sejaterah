import { activeAdmin } from "@/lib/auth";
import { statuses } from "@/lib/format";
import { InquiryError, transitionInquiryStatus } from "@/lib/inquiries";

export async function PATCH(request, { params }) {
  const admin = await activeAdmin();
  if (!admin) return Response.json({ error: "Sesi admin diperlukan." }, { status: 401 });
  const input = await request.json().catch(() => null);
  if (typeof input?.status !== "string" || !Object.hasOwn(statuses, input.status)) {
    return Response.json({ error: "Status tidak valid." }, { status: 400 });
  }
  const { id } = await params;
  if (!/^\d+$/.test(id)) return Response.json({ error: "RFQ tidak ditemukan." }, { status: 404 });
  try {
    const updated = await transitionInquiryStatus({
      id: Number(id),
      toStatus: input.status,
      pricingRevision: input.pricingRevision ?? input.pricing_revision,
      actorId: admin.id,
      actorName: admin.name || "Admin Bengkel",
      note: typeof input.note === "string" ? input.note : "",
    });
    return Response.json({ id: updated.id, status: updated.toStatus });
  } catch (error) {
    if (error instanceof InquiryError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json({ error: "Gagal mengubah status pesanan." }, { status: 500 });
  }
}
