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
const PRODUCTS = [];


// Expose globals for the storefront script (works with file:// and simple hosting)
if (typeof window !== 'undefined') {
  window.SITE_CONFIG = SITE_CONFIG;
  window.PRODUCTS = PRODUCTS;
}
