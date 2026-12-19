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
    name: "مرتبة فوتينا",
    category: "connected",
    categoryLabel: "سوست متصلة",
    tagline: "الراحة المتوازنة التي تثق بها كل ليلة",
    price: 4475,
    sizes: [
      { label: "100 × 195", price: 4475 },
      { label: "120 × 195", price: 5200 },
      { label: "150 × 195", price: 6100 },
      { label: "160 × 195", price: 6500 },
      { label: "180 × 200", price: 7200 }
    ],
    badge: "الأكثر مبيعاً",
    image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?q=80&w=1000&auto=format&fit=crop",
    type: "mattress"
  },
  {
    id: "m-maximum",
    name: "المرتبة ماكسيموم",
    category: "connected",
    categoryLabel: "سوست متصلة",
    tagline: "دعامة قوية وتصميم فاخر لمن يطلب الأفضل",
    price: 5737,
    sizes: [
      { label: "100 × 195", price: 5737 },
      { label: "120 × 195", price: 6600 },
      { label: "150 × 195", price: 7600 },
      { label: "160 × 195", price: 8100 },
      { label: "180 × 200", price: 8900 }
    ],
    badge: "فاخر",
    badgeClass: "badge-soft",
    image: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?q=80&w=1000&auto=format&fit=crop",
    type: "mattress"
  },
  {
    id: "m-tiptop",
    name: "تيب توب",
    category: "connected",
    categoryLabel: "سوست متصلة",
    tagline: "مراتب عملية بسعر مناسب وجودة موثوقة تدوم",
    price: 4590,
    sizes: [
      { label: "100 × 195", price: 4590 },
      { label: "120 × 195", price: 5300 },
      { label: "150 × 195", price: 6200 },
      { label: "160 × 195", price: 6600 },
      { label: "180 × 200", price: 7300 }
    ],
    badge: "",
    image: "https://images.unsplash.com/photo-1617325247661-675ab4b64ae2?q=80&w=1000&auto=format&fit=crop",
    type: "mattress"
  },
  {
    id: "m-medical",
    name: "المرتبة طبية",
    category: "medical",
    categoryLabel: "مراتب طبية",
    tagline: "دعم طبي مخصص لصحة الظهر والعمود الفقري",
    price: 5200,
    sizes: [
      { label: "100 × 195", price: 5200 },
      { label: "120 × 195", price: 6000 },
      { label: "150 × 195", price: 7000 },
      { label: "160 × 195", price: 7400 },
      { label: "180 × 200", price: 8200 }
    ],
    badge: "طبي",
    badgeClass: "badge-gold",
    image: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?q=80&w=1000&auto=format&fit=crop",
    type: "mattress"
  }
];


// Expose globals for the storefront script (works with file:// and simple hosting)
if (typeof window !== 'undefined') {
  window.SITE_CONFIG = SITE_CONFIG;
  window.PRODUCTS = PRODUCTS;
}
