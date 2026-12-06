// صفحة "طلبات العرض" (أدمن وسب أدمن): طلبات "اعرض عقارك" من الموقع العام.
// تبويبات: جديدة (n) · محوّلة · مرفوضة. لكل طلب: صورة، النوع، الفئة، المدينة، السعر، اسم المالك
// ورقمه (واتساب + اتصال)، التاريخ — وزرّين "تحويل لعقار" (بيفتح فورم الإضافة معبّى) و"رفض" (مع سبب وتأكيد).

import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { MdHomeWork, MdPhone, MdClose, MdSwapHoriz, MdChevronLeft, MdChevronRight, MdVisibility, MdDelete } from "react-icons/md"
import Header from "../components/Header/Header"
import DeleteConfirmModal from "../components/DeleteConfirmModal/DeleteConfirmModal"
import { api, getApiError } from "../../utils/api"
import { getImgSrc, formatPrice, formatRentPrices } from "../../utils/format"
import { toLatinDigits } from "../../utils/digits"

type Status = "new" | "converted" | "rejected"

const TABS: { value: Status; label: string }[] = [
  { value: "new", label: "جديدة" },
  { value: "converted", label: "محوّلة" },
  { value: "rejected", label: "مرفوضة" },
]

const FURNISHED_LABELS: Record<string, string> = { furnished: "مفروش", unfurnished: "غير مفروش" }

// رقم سوري محلي (09...) → صيغة دولية لواتساب (9639...)
const toWhatsApp = (phone: string) => {
  const digits = toLatinDigits(phone).replace(/[^0-9]/g, "")
  if (phone.trim().startsWith("+")) return digits
  if (digits.startsWith("00")) return digits.slice(2)
  if (digits.startsWith("0")) return `963${digits.slice(1)}`
  return digits
}

const priceText = (r: any) => {
  if (r.type === "rent") {
    const items = formatRentPrices(r.rentPrices, true)
    return items.length ? items.map(i => i.text).join(" · ") : "السعر عند الطلب"
  }
  return r.price != null ? formatPrice(r.price) : "السعر عند الطلب"
}

// ── تفاصيل الطلب كاملة — قبل ما تقرر تحوّله أو ترفضه ─────────
// كل الصور (مع تنقّل ومصغّرات)، كل بيانات العقار، الوصف كامل، المميزات، وبيانات المالك.
const RequestDetailsModal = ({ request, onClose }: { request: any; onClose: () => void }) => {
  const images: string[] = (request.images || []).map((u: string) => getImgSrc([u])).filter(Boolean)
  const [active, setActive] = useState(0)
  const go = (step: number) => setActive(i => (i + step + images.length) % images.length)

  const rentItems = request.type === "rent" ? formatRentPrices(request.rentPrices, true) : []
  const rows: { label: string; value: string }[] = [
    { label: "النوع", value: request.type === "rent" ? "إيجار" : "بيع" },
    { label: "الفئة", value: request.category },
    { label: "المدينة", value: request.city },
    { label: "العنوان", value: request.address },
    { label: "المساحة", value: request.area ? `${request.area} م²` : "" },
    { label: "الغرف", value: request.rooms ? String(request.rooms) : "" },
    { label: "الحمامات", value: request.bathrooms ? String(request.bathrooms) : "" },
    { label: "مفروش؟", value: FURNISHED_LABELS[request.furnished] || "" },
  ].filter(r => r.value)

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-6" dir="rtl">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-[2rem] shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-lg font-black text-[#0f2d4a]">{request.category} — {request.city}</h2>
          <button onClick={onClose} aria-label="إغلاق" className="p-2 bg-gray-50 text-gray-500 hover:text-red-500 rounded-xl">
            <MdClose size={22} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {/* الصور */}
          {images.length > 0 ? (
            <div>
              <div className="relative bg-gray-100 rounded-2xl overflow-hidden flex items-center justify-center" style={{ height: "min(55vh, 420px)" }}>
                <img src={images[active]} className="max-w-full max-h-full object-contain" alt="" />
                {images.length > 1 && (
                  <>
                    <button onClick={() => go(-1)} aria-label="السابقة"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 shadow flex items-center justify-center text-gray-700">
                      <MdChevronRight size={24} />
                    </button>
                    <button onClick={() => go(1)} aria-label="التالية"
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 shadow flex items-center justify-center text-gray-700">
                      <MdChevronLeft size={24} />
                    </button>
                    <span className="absolute bottom-2 left-2 text-xs font-black px-2 py-1 rounded-full bg-black/60 text-white">{active + 1} / {images.length}</span>
                  </>
                )}
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 mt-2 overflow-x-auto pb-1">
                  {images.map((src, i) => (
                    <button key={src} onClick={() => setActive(i)}
                      className={`shrink-0 w-20 h-14 rounded-xl overflow-hidden border-2 ${i === active ? "border-sky-500" : "border-transparent opacity-60 hover:opacity-100"}`}>
                      <img src={src} className="w-full h-full object-cover" alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="h-32 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-400 font-bold">بدون صور</div>
          )}

          {/* السعر */}
          <div className="bg-sky-50 rounded-2xl p-4">
            <p className="text-xs font-black text-gray-500 mb-2">{request.type === "rent" ? "أسعار الإيجار" : "السعر"}</p>
            {request.type === "rent" ? (
              rentItems.length > 0 ? (
                <ul className="grid grid-cols-2 gap-2">
                  {rentItems.map(item => (
                    <li key={item.period} className="bg-white rounded-xl px-3 py-2 flex items-center justify-between">
                      <span className="text-sm font-bold text-gray-500">{item.label}</span>
                      <span className="text-base font-black text-sky-700" dir="ltr">{item.price}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="font-black text-sky-700">السعر عند الطلب</p>
            ) : (
              <p className="text-2xl font-black text-sky-700" dir="ltr">{request.price != null ? formatPrice(request.price) : "السعر عند الطلب"}</p>
            )}
          </div>

          {/* البيانات */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {rows.map(r => (
              <div key={r.label} className="bg-gray-50 rounded-xl px-3 py-2">
                <p className="text-[11px] font-bold text-gray-400">{r.label}</p>
                <p className="text-sm font-black text-[#0f2d4a] break-words">{r.value}</p>
              </div>
            ))}
          </div>

          {request.description && (
            <div>
              <p className="text-xs font-black text-gray-500 mb-1">الوصف</p>
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{request.description}</p>
            </div>
          )}

          {request.features?.length > 0 && (
            <div>
              <p className="text-xs font-black text-gray-500 mb-2">المميزات</p>
              <div className="flex flex-wrap gap-2">
                {request.features.map((f: string) => (
                  <span key={f} className="text-sm font-bold px-3 py-1 rounded-full bg-sky-50 text-sky-700">{f}</span>
                ))}
              </div>
            </div>
          )}

          {/* المالك — للفريق بس */}
          <div className="bg-gray-50 rounded-2xl p-4">
            <p className="text-xs font-black text-gray-500 mb-1">المالك</p>
            <p className="font-black text-[#0f2d4a]">{request.ownerName}</p>
            <p className="font-bold text-gray-600 mt-0.5" dir="ltr" style={{ textAlign: "right" }}>{request.ownerPhone}</p>
            {request.ownerNote && <p className="text-sm text-gray-600 mt-2 whitespace-pre-line">{request.ownerNote}</p>}
            <p className="text-[11px] text-gray-400 font-bold mt-3">انبعت: {new Date(request.createdAt).toLocaleString("ar-SY")}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

const RequestCard = ({ request, onChanged }: { request: any; onChanged: () => void }) => {
  const navigate = useNavigate()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [showDetails, setShowDetails] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // حذف نهائي للطلب (بأي حالة) — للطلبات المزعجة أو التجريبية
  const remove = async () => {
    setConfirmDelete(false)
    setBusy(true)
    setError("")
    try {
      await api.delete(`/property-requests/${request._id}`)
      onChanged()
    } catch (err) {
      setError(getApiError(err, "تعذّر حذف الطلب"))
    } finally {
      setBusy(false)
    }
  }

  const cover = getImgSrc(request.images || [])
  const isNew = request.status === "new"

  const reject = async () => {
    setBusy(true)
    setError("")
    try {
      await api.post(`/property-requests/${request._id}/reject`, { reason })
      onChanged()
    } catch (err) {
      setError(getApiError(err, "تعذّر رفض الطلب"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="bg-white rounded-[1.5rem] border border-gray-100 shadow-sm overflow-hidden flex flex-col">
      {showDetails && <RequestDetailsModal request={request} onClose={() => setShowDetails(false)} />}
      <div className="relative h-40 bg-gray-50 flex items-center justify-center cursor-pointer" onClick={() => setShowDetails(true)} title="عرض كل التفاصيل والصور">
        {cover ? <img src={cover} className="w-full h-full object-cover" alt="" /> : <MdHomeWork size={40} className="text-gray-300" />}
        <span className={`absolute top-3 right-3 text-xs font-black px-3 py-1 rounded-full text-white ${request.type === "rent" ? "bg-amber-500" : "bg-sky-600"}`}>
          {request.type === "rent" ? "إيجار" : "بيع"}
        </span>
        {request.images?.length > 1 && (
          <span className="absolute bottom-3 left-3 text-[10px] font-black px-2 py-0.5 rounded-full bg-black/60 text-white">{request.images.length} صور</span>
        )}
      </div>

      <div className="p-4 flex flex-col gap-3 flex-1">
        <div>
          <h3 className="font-black text-[#0f2d4a]">{request.category} — {request.city}</h3>
          <p className="text-sm font-black text-sky-700 mt-1">{priceText(request)}</p>
          <p className="text-[11px] text-gray-400 font-bold mt-1">
            {[request.area ? `${request.area} م²` : "", request.rooms ? `${request.rooms} غرف` : "", request.bathrooms ? `${request.bathrooms} حمام` : "", FURNISHED_LABELS[request.furnished] || ""].filter(Boolean).join(" · ")}
          </p>
          {request.address && <p className="text-xs text-gray-500 mt-1">{request.address}</p>}
          {request.description && <p className="text-xs text-gray-500 mt-2 line-clamp-3">{request.description}</p>}
          {request.features?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {request.features.map((f: string) => (
                <span key={f} className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700">{f}</span>
              ))}
            </div>
          )}
        </div>

        <button onClick={() => setShowDetails(true)}
          className="py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-sm font-black flex items-center justify-center gap-1.5">
          <MdVisibility size={18} /> عرض كل التفاصيل والصور
        </button>

        {/* المالك — للفريق بس، ما بيطلع للعامة */}
        <div className="bg-gray-50 rounded-2xl p-3">
          <p className="text-sm font-black text-[#0f2d4a]">{request.ownerName}</p>
          <p className="text-sm font-bold text-gray-500 mt-0.5" dir="ltr">{request.ownerPhone}</p>
          {request.ownerNote && <p className="text-xs text-gray-500 mt-1">{request.ownerNote}</p>}
          <div className="flex gap-2 mt-3">
            <a href={`https://wa.me/${toWhatsApp(request.ownerPhone)}`} target="_blank" rel="noopener noreferrer"
              className="flex-1 py-2 rounded-xl bg-green-500 hover:bg-green-600 text-white text-xs font-black flex items-center justify-center gap-1.5">
              <img src="/img/whatsapp.svg" width={16} height={16} alt="" /> واتساب
            </a>
            <a href={`tel:${request.ownerPhone}`}
              className="flex-1 py-2 rounded-xl bg-[#004e80] hover:bg-[#003d6b] text-white text-xs font-black flex items-center justify-center gap-1.5">
              <MdPhone size={16} /> اتصال
            </a>
          </div>
        </div>

        <p className="text-[11px] text-gray-400 font-bold">
          {new Date(request.createdAt).toLocaleString("ar-SY")}
          {request.handledBy?.name && ` · عالجه ${request.handledBy.name}`}
        </p>
        {request.status === "rejected" && request.rejectReason && (
          <p className="text-xs font-bold text-red-600 bg-red-50 rounded-xl px-3 py-2">سبب الرفض: {request.rejectReason}</p>
        )}
        {request.status === "converted" && request.propertyId && (
          <button onClick={() => navigate("/dashboard/properties")}
            className="text-xs font-black text-green-700 bg-green-50 rounded-xl px-3 py-2 text-right">
            تحوّل لعقار ✓
          </button>
        )}

        {error && <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>}

        <button disabled={busy} onClick={() => setConfirmDelete(true)}
          className="self-start text-xs font-black text-gray-400 hover:text-red-600 flex items-center gap-1 disabled:opacity-50">
          <MdDelete size={16} /> حذف الطلب نهائياً
        </button>
        <DeleteConfirmModal
          isOpen={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={remove}
          title={`${request.category} — ${request.city}`}
          message={request.status === "converted"
            ? "الطلب رح ينحذف من القائمة نهائياً. العقار المنشور وصوره ما بيتأثروا."
            : "الطلب وصوره رح ينحذفوا نهائياً، مع بيانات المالك."}
        />

        {isNew && (rejecting ? (
          <div className="flex flex-col gap-2 mt-auto">
            <textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} rows={2}
              placeholder="سبب الرفض (اختياري)"
              className="w-full p-3 bg-gray-50 border border-gray-100 rounded-xl text-sm outline-none focus:border-red-300 resize-none" />
            <p className="text-xs font-bold text-gray-500">متأكد؟ صور الطلب رح تنحذف.</p>
            <div className="flex gap-2">
              <button disabled={busy} onClick={reject}
                className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-black disabled:opacity-50">
                {busy ? "..." : "تأكيد الرفض"}
              </button>
              <button disabled={busy} onClick={() => setRejecting(false)}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-600 text-sm font-black">
                إلغاء
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2 mt-auto">
            <button onClick={() => navigate(`/dashboard/requests/${request._id}/convert`)}
              className="flex-1 py-3 rounded-xl bg-[#0f2d4a] hover:bg-blue-900 text-white text-sm font-black flex items-center justify-center gap-1.5">
              <MdSwapHoriz size={18} /> تحويل لعقار
            </button>
            <button onClick={() => setRejecting(true)}
              className="px-4 py-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-sm font-black flex items-center gap-1">
              <MdClose size={16} /> رفض
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

const Requests = () => {
  const [status, setStatus] = useState<Status>("new")
  const [requests, setRequests] = useState<any[]>([])
  const [newCount, setNewCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [list, count] = await Promise.all([
        api.get("/property-requests", { params: { status } }),
        api.get("/property-requests/count"),
      ])
      setRequests(Array.isArray(list.data) ? list.data : [])
      setNewCount(count.data?.count ?? 0)
    } catch (err) {
      setError(getApiError(err, "تعذّر جلب الطلبات"))
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => { fetchData() }, [fetchData])

  return (
    <div className="p-4 sm:p-8 bg-[#f8faff] min-h-screen" dir="rtl">
      <Header title="طلبات العرض" description="عقارات بعتها أصحابها من صفحة &quot;اعرض عقارك&quot; — ما بتنزل عالموقع إلا بعد التحويل" />

      <div className="flex gap-2 mt-6 mb-6">
        {TABS.map(tab => (
          <button key={tab.value} onClick={() => setStatus(tab.value)}
            className={`px-5 py-2.5 rounded-2xl text-sm font-black transition ${status === tab.value ? "bg-[#0f2d4a] text-white shadow" : "bg-white border border-gray-100 text-gray-500 hover:bg-gray-50"}`}>
            {tab.label}{tab.value === "new" && ` (${newCount})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map(n => <div key={n} className="h-96 rounded-[1.5rem] bg-gray-100 animate-pulse" />)}
        </div>
      ) : error ? (
        <p className="text-sm font-bold text-red-600 bg-red-50 border border-red-200 rounded-2xl px-4 py-3">{error}</p>
      ) : requests.length === 0 ? (
        <div className="text-center py-20 text-gray-400 font-bold">ما في طلبات هون</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {requests.map(r => <RequestCard key={r._id} request={r} onChanged={fetchData} />)}
        </div>
      )}
    </div>
  )
}

export default Requests
