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
  diag: string    // سطر تشخيص قصير (بينبعت للسيرفر وبينكتب باللوغ) — لنعرف السبب إذا تكررت المشكلة
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// 3 طرق لقراءة الملف — بعض الموبايلات/المتصفحات بتفشل بوحدة وبتنجح بالتانية
const readers: { name: string; read: (f: File) => Promise<ArrayBuffer> }[] = [
  { name: "arrayBuffer", read: f => f.arrayBuffer() },
  {
    name: "FileReader",
    read: f => new Promise<ArrayBuffer>((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result as ArrayBuffer)
      r.onerror = () => reject(r.error ?? new Error("FileReader error"))
      r.readAsArrayBuffer(f)
    }),
  },
  {
    name: "objectURL",
    read: async f => {
      const url = URL.createObjectURL(f)
      try { return await (await fetch(url)).arrayBuffer() } finally { URL.revokeObjectURL(url) }
    },
  },
]

// بيجرّب الطرق التلاتة، وإذا فشلوا كلهن بيستنى شوي وبيعيد مرة (الملف ممكن يكون لسا عم ينزل من السحابة)
const readToMemory = async (file: File): Promise<{ bytes: ArrayBuffer; via: string } | { error: string }> => {
  let lastError = "unknown"
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const reader of readers) {
      try {
        const bytes = await reader.read(file)
        if (bytes.byteLength > 0) return { bytes, via: reader.name }
        lastError = "empty"
      } catch (e) {
        lastError = (e as Error)?.name || "error"
      }
    }
    await wait(500)
  }
  return { error: lastError }
}

// صورة ورا صورة (مش كلهن سوا) — عشان ذاكرة الموبايل.
// ⚠️ لازم تنادى **قبل** تصفير input.value، وتصفّره بعد ما ترجع.
export const prepareImages = async (picked: File[]): Promise<PreparedImages> => {
  const files: File[] = []
  const errors: string[] = []
  const via = new Set<string>()
  let shrunk = 0

  for (const original of picked) {
    const result = await readToMemory(original)
    if ("error" in result) {
      errors.push(result.error)
      continue
    }
    via.add(result.via)
    const inMemory = new File([result.bytes], original.name || "photo.jpg", { type: original.type || "image/jpeg" })
    const out = await shrinkImage(inMemory)
    if (out !== inMemory) shrunk++
    files.push(out)
  }

  const types = [...new Set(picked.map(f => (f.type || "none").replace("image/", "")))].join("+")
  const diag = `picked=${picked.length} ok=${files.length} failed=${errors.length} shrunk=${shrunk} via=${[...via].join("+") || "-"} types=${types} errs=${[...new Set(errors)].join("+") || "-"}`
  return { files, failed: errors.length, diag }
}
