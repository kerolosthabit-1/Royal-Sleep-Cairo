/**
 * Royal Sleep - Site Data & Store
 * ============================================
 * عدّل بيانات الموقع من هنا بسهولة
 * ============================================
 */

const SITE_CONFIG = {
  brandName: "رويال سليب",
  phoneDisplay: "01000000000",          // رقم الهاتف الظاهر على الموقع
  phoneTel: "01000000000",              // نفس الرقم بصيغة اتصال
  whatsappInquiry: "201000000000",      // رقم واتساب للاستفسارات فقط (بدون +)
  email: "info@royalsleepmattress.com",
  address: "مصر",
  // رابط استقبال الطلبات (اختياري). يمكنك وضع رابط Formspree أو Google Apps Script هنا.
  // مثال Formspree: "https://formspree.io/f/xxxxxxx"
  orderEndpoint: "", 
  currency: "ج.م",
  shippingNote: "شحن مجاني على المراتب",
  warrantyNote: "ضمان 10 سنوات"
};

/**
 * المنتجات
 * لتعديل منتج: غيّر الاسم/السعر/الصورة/التصنيف.
 * لإضافة منتج جديد: انسخ أي عنصر وألصقه داخل القائمة وغيّر بياناته.
 * التصنيفات المتاحة للمراتب: connected (سوست متصلة) / pocket (سوست منفصلة) / medical (طبية)
 */
const PRODUCTS = [
  {
    id: "m-fotena",
    name: "فوتينا بيلوتوب",
    category: "connected",
    categoryLabel: "سوست متصلة",
    tagline: "نعومة بيلوتوب فاخرة مع دعم متوازن للجسم",
    price: 4475,
    sizes: ["100x195", "120x195", "150x195", "160x195", "180x200"],
    badge: "الأكثر طلبًا",
    image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?q=80&w=1000&auto=format&fit=crop",
    type: "mattress"
  },
  {
    id: "m-maximum",
    name: "ماكسيمام دبل بيلوتوب",
    category: "connected",
    categoryLabel: "سوست متصلة",
    tagline: "أقصى درجات الفخامة بطبقة بيلوتوب مزدوجة",
    price: 5737,
    sizes: ["100x195", "120x195", "150x195", "160x195", "180x200"],
    badge: "جديد",
    badgeClass: "badge-soft",
    image: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?q=80&w=1000&auto=format&fit=crop",
    type: "mattress"
  },
  {
    id: "m-tiptop",
    name: "تيب توب",
    category: "connected",
    categoryLabel: "سوست متصلة",
    tagline: "راحة يومية عملية بتشطيب أنيق ومتانة عالية",
    price: 4590,
    sizes: ["100x195", "120x195", "150x195", "160x195", "180x200"],
    badge: "",
    image: "https://images.unsplash.com/photo-1617325247661-675ab4b64ae2?q=80&w=1000&auto=format&fit=crop",
    type: "mattress"
  },
  {
    id: "m-medical",
    name: "ميديكال كير",
    category: "medical",
    categoryLabel: "مراتب طبية",
    tagline: "دعم طبي متقدم يحافظ على استقامة العمود الفقري",
    price: 5200,
    sizes: ["100x195", "120x195", "150x195", "160x195", "180x200"],
    badge: "طبي",
    badgeClass: "badge-gold",
    image: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?q=80&w=1000&auto=format&fit=crop",
    type: "mattress"
  }
];
