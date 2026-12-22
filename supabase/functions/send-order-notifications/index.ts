// Royal Sleep - Order notification sender (Supabase Edge Function)
// يقرأ التنبيهات المعلّقة ويرسلها عبر WhatsApp Cloud API و/أو Resend.
// Secrets المطلوبة:
//   WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID  (لواتساب)
//   RESEND_API_KEY + RESEND_FROM                      (لإيميل)
// ملاحظة: SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY تُحقن تلقائياً في Edge Functions.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
};

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendWhatsapp(to: string, message: string): Promise<{ ok: boolean; error: string }> {
  const token = Deno.env.get("WHATSAPP_ACCESS_TOKEN") || "";
  const phoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") || "";
  if (!token || !phoneId) return { ok: false, error: "whatsapp secrets missing" };
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: message, preview_url: true },
      }),
    });
    const text = await res.text();
    return { ok: res.ok, error: res.ok ? "" : text.slice(0, 300) };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

async function sendEmail(to: string, message: string): Promise<{ ok: boolean; error: string }> {
  const key = Deno.env.get("RESEND_API_KEY") || "";
  const from = Deno.env.get("RESEND_FROM") || "";
  if (!key || !from) return { ok: false, error: "resend secrets missing" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject: "تحديث حالة طلبك - رويال سليب",
        html: `<div dir="rtl" style="font-family:Cairo,Arial,sans-serif;line-height:1.9"><p>${escapeHtml(message)}</p><hr><p style="color:#777;font-size:12px">رويال سليب - نومٌ يليق بالملوك</p></div>`,
      }),
    });
    const text = await res.text();
    return { ok: res.ok, error: res.ok ? "" : text.slice(0, 300) };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

Deno.serve(async (_req: Request) => {
  try {
    const url = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!url || !serviceKey) {
      return new Response(JSON.stringify({ error: "supabase secrets missing" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const db = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: pending, error } = await db
      .from("order_notifications")
      .select("id, channel, recipient, message")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(50);
    if (error) throw error;

    let sent = 0, failed = 0;
    for (const n of pending || []) {
      const result = n.channel === "whatsapp"
        ? await sendWhatsapp(n.recipient, n.message)
        : await sendEmail(n.recipient, n.message);
      await db.from("order_notifications").update({
        status: result.ok ? "sent" : "failed",
        error: result.ok ? "" : result.error,
        sent_at: result.ok ? new Date().toISOString() : null,
      }).eq("id", n.id);
      if (result.ok) sent++; else failed++;
    }
    return new Response(JSON.stringify({ processed: (pending || []).length, sent, failed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
