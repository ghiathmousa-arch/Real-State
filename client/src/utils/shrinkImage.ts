// تجهيز الصور بالمتصفح قبل الرفع:
// 1) منقرا كل صورة للذاكرة **فوراً** (قبل ما نصفّر خانة الاختيار) — على أندرويد، الصور المختارة من
//    المعرض/Google Photos بتصير غير قابلة للقراءة بعد تصفير الـ input أو بعد شوي وقت، فكانت تطلع
//    المعاينات مكسورة والسيرفر يستلم ملفات فاضية ("فشلت عملية معالجة الصور").
// 2) منصغّرها لـ 1600px JPEG — صورة الموبايل (3–7MB) بتصير ~200–500KB: رفع أسرع وسيرفر مرتاح.
//    createImageBitmap بيطبّق اتجاه الصورة (EXIF) فما بتطلع مقلوبة.
// إذا التصغير فشل أو طلّع ملف مش صالح منرجّع نسخة الذاكرة الأصلية — والسيرفر بيتعامل معها.

const MAX_DIM = 1600
const QUALITY = 0.85
const MIN_VALID_BYTES = 2048 // أصغر من هيك = الناتج خربان (canvas فاضي/فشل)

// صورة صالحة؟ (بتنفك وإلها أبعاد)
const isDecodable = async (blob: Blob): Promise<boolean> => {
  try {
    const bmp = await createImageBitmap(blob)
    const ok = bmp.width > 0 && bmp.height > 0
    bmp.close()
    return ok
  } catch {
    return false
  }
}

export const shrinkImage = async (file: File): Promise<File> => {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file
  let canvas: HTMLCanvasElement | null = null
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
    const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height))
    // صورة صغيرة أصلاً — ما في داعي نعيد ضغطها
    if (scale === 1 && file.size < 1_000_000) {
      bitmap.close()
      return file
    }
    canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = canvas.getContext("2d")
    if (!ctx) { bitmap.close(); return file }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()

    const blob = await new Promise<Blob | null>(resolve => canvas!.toBlob(resolve, "image/jpeg", QUALITY))
    // ناتج فاضي/خربان أو أكبر من الأصل → منخلّي الأصل
    if (!blob || blob.size < MIN_VALID_BYTES || blob.size >= file.size) return file
    if (!(await isDecodable(blob))) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" })
  } catch {
    return file
  } finally {
    // منحرّر ذاكرة الـ canvas فوراً (الموبايلات إلها حد لمجموع مساحة الـ canvas)
    if (canvas) { canvas.width = 0; canvas.height = 0 }
  }
}

export interface PreparedImages {
  files: File[]   // جاهزة للمعاينة والرفع (بالذاكرة، ومصغّرة إذا أمكن)
  failed: number  // صور ما قدرنا نقراها أبداً — انتخطّت
}

// صورة ورا صورة (مش كلهن سوا) — عشان ذاكرة الموبايل.
// ⚠️ لازم تنادى **قبل** تصفير input.value، وتصفّره بعد ما ترجع.
export const prepareImages = async (picked: File[]): Promise<PreparedImages> => {
  const files: File[] = []
  let failed = 0
  for (const original of picked) {
    let inMemory: File
    try {
      const bytes = await original.arrayBuffer()
      if (bytes.byteLength === 0) throw new Error("empty file")
      inMemory = new File([bytes], original.name, { type: original.type || "image/jpeg" })
    } catch {
      failed++
      continue
    }
    files.push(await shrinkImage(inMemory))
  }
  return { files, failed }
}
