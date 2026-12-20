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
  url: "https://ngshzwbstmdjtcejgmqa.supabase.co",
  anonKey: "sb_publishable_r0LVpish_W6R-yh5lDZ8pQ_UonTXaru",
  // اسم bucket الصور في Supabase Storage (أنشئه باسم product-images)
  storageBucket: "product-images"
};
