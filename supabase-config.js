/* ============================================
   Supabase Config
   ============================================
   1) أنشئ مشروع على https://supabase.com
   2) من Project Settings > API انسخ:
      - Project URL
      - anon public key
   3) ضعهم هنا ثم احفظ الملف.
*/
window.SUPABASE_CONFIG = {
  url: "https://PUT-YOUR-PROJECT-ID.supabase.co",
  anonKey: "PUT-YOUR-ANON-KEY-HERE",
  // اسم bucket الصور في Supabase Storage (أنشئه باسم product-images)
  storageBucket: "product-images"
};
