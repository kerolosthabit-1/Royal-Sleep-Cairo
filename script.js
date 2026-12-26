/**
 * Royal Sleep - Storefront Script
 * - Renders products from site-data.js
 * - Cart (localStorage) + checkout
 * - Inquiry form (WhatsApp, inquiries only)
 * - UI behaviors (header, nav, reveal, slider)
 */
(() => {
  'use strict';

  const DEFAULT_CONFIG = {
    brandName: "رويال سليب",
    phoneDisplay: "01000000000",
    phoneTel: "01000000000",
    whatsappInquiry: "201000000000",
    whatsappDisplay: "01000000000",
    email: "info@royalsleepmattress.com",
    address: "مصر",
    orderEndpoint: "",
    currency: "ج.م",
    shippingNote: "شحن مجاني على المراتب",
    warrantyNote: "ضمان 10 سنوات",
    heroTitle: "نومٌ يليق بالملوك",
    heroSubtitle: "في رويال سليب، ننسج الراحة بفخامة. مراتب طبية بخامات مستوردة وتصميم مدروس يمنح جسدك الدعم الذي يستحقه، كل ليلة.",
    announcementText: "شحن مجاني على جميع المراتب",
    facebookUrl: "",
    instagramUrl: "",
    tiktokUrl: ""
  };
  const _existingConfig = (() => { try { return (0, eval)("typeof SITE_CONFIG !== 'undefined' ? SITE_CONFIG : undefined"); } catch { return undefined; } })();
  const _existingProducts = (() => { try { return (0, eval)("typeof PRODUCTS !== 'undefined' ? PRODUCTS : undefined"); } catch { return undefined; } })();
  let CONFIG = Object.assign({}, DEFAULT_CONFIG, window.SITE_CONFIG || _existingConfig || {});
  let PRODUCTS = Array.isArray(window.PRODUCTS) ? window.PRODUCTS.slice() : (Array.isArray(_existingProducts) ? _existingProducts.slice() : []);

  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from((root || document).querySelectorAll(sel));

  const header = $('header');
  const menuToggle = $('menuToggle');
  const mainNav = $('mainNav');
  const backToTop = $('backToTop');
  const toastEl = $('toast');

  const money = (n) => {
    const num = Number(n) || 0;
    return num.toLocaleString('ar-EG') + ' ' + (CONFIG.currency || 'ج.م');
  };

  const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  // -----------------------------
  // Customer order tracking + wishlist
  // -----------------------------
  const MY_ORDERS_KEY = 'rs_my_orders_v1';
  const WISHLIST_KEY = 'rs_wishlist_v1';
  const COMPARE_KEY = 'rs_compare_v1';
  let compareIds = [];
  function loadCompare(){ try { const a=JSON.parse(localStorage.getItem(COMPARE_KEY)||'[]'); compareIds = Array.isArray(a)?a.filter(Boolean).slice(0,3):[]; } catch { compareIds=[]; } }
  function saveCompare(){ try { localStorage.setItem(COMPARE_KEY, JSON.stringify(compareIds.slice(0,3))); } catch {} }
  function inCompare(id){ return compareIds.indexOf(id) !== -1; }
  function toggleCompare(id){
    id = String(id||'');
    if(!id) return;
    if(inCompare(id)) compareIds = compareIds.filter(x=>x!==id);
    else {
      if(compareIds.length >= 3){ showToast('يمكنك مقارنة 3 منتجات كحد أقصى'); return; }
      compareIds.push(id);
    }
    saveCompare(); syncCompareUI();
  }
  function clearCompare(){ compareIds=[]; saveCompare(); syncCompareUI(); }
    function syncCompareUI(){
    const bar = $('compareBar'); const count=$('compareCount');
    if(count) count.textContent = String(compareIds.length);
    if(bar){ const show = compareIds.length > 0; bar.classList.toggle('show', show); bar.setAttribute('aria-hidden', show?'false':'true'); }
    $$('.compare-toggle-btn[data-compare-id]').forEach(btn=>{
      const on = inCompare(btn.getAttribute('data-compare-id'));
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true':'false');
      btn.textContent = on ? 'ضمن المقارنة' : 'قارن';
    });
  }
  function compareRows(items){
    const row = (label, getter) => '<tr><th>'+esc(label)+'</th>' + items.map(p=>'<td>'+getter(p)+'</td>').join('') + '</tr>';
    const fmtSizes = (p)=> normalizeSizeVariants(p).map(v=>esc(v.label)+' — '+formatPrice(v.price)+' '+esc(CONFIG.currency||'ج.م')+(v.qty===0?' (غير متاح)':(v.qty===1?' (آخر قطعة)':(v.qty>1&&v.qty<=3?' (متبقي '+v.qty+')':'')))).join('<br>') || '—';
    const price = (p)=>{ const vs=normalizeSizeVariants(p); return (vs.length? 'يبدأ من ' : '') + formatPrice(vs.length?productMinPrice(p,vs):(Number(p.price)||0)) + ' ' + esc(CONFIG.currency||'ج.م'); };
    return '<div style="overflow:auto"><table class="compare-table"><thead><tr><th>البند</th>'+items.map(p=>'<th>'+esc(p.name||'')+'</th>').join('')+'</tr></thead><tbody>'
      + row('الصورة', p=>'<img class="compare-pimg" src="'+esc(p.image||'')+'" alt="'+esc(p.name||'')+'">')
      + row('الفئة', p=>esc(p.categoryLabel||'—'))
      + row('السعر', p=>price(p))
      + row('المقاسات/الأسعار', p=>fmtSizes(p))
      + row('الحالة', p=> (String(p.stockStatus||'in_stock')==='out_of_stock'||allVariantsOut(p)) ? '<span style="color:#b24a3a;font-weight:700">غير متاح</span>' : '<span style="color:#5f7a4a;font-weight:700">متاح</span>')
      + row('الوصف', p=>esc(p.tagline||'—'))
      + row('إجراء', p=>'<button type="button" class="btn btn-primary" data-open-product="'+esc(p.id)+'">عرض المنتج</button>')
      + '</tbody></table></div>';
  }
function openCompare(){
    const items = compareIds.map(id=> getProductById(id)).filter(Boolean);
    if(items.length < 2){ showToast('اختر منتجين على الأقل للمقارنة'); return; }
    const modal=$('compareModal'); const body=$('compareBody');
    if(body) body.innerHTML = compareRows(items);
    if(modal){ modal.classList.add('open'); modal.setAttribute('aria-hidden','false'); document.body.style.overflow='hidden'; }
  }
  function closeCompare(){ const modal=$('compareModal'); if(modal){ modal.classList.remove('open'); modal.setAttribute('aria-hidden','true'); } if(!$('productModal')?.classList.contains('open')) document.body.style.overflow=''; }
  const trackOverlay = $('trackOverlay');
  const wishlistOverlay = $('wishlistOverlay');

  function safeRead(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
  }
  function safeWrite(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
  let myOrders = (() => { const v = safeRead(MY_ORDERS_KEY, []); return Array.isArray(v) ? v : []; })();
  let wishlist = (() => { const v = safeRead(WISHLIST_KEY, []); return Array.isArray(v) ? v : []; })();
  let approvedReviews = [];

  function reviewsFor(productId) { return approvedReviews.filter(r => r.product_id === productId); }
  function starsOnly(rating) {
    const n = Math.max(1, Math.min(5, Math.round(Number(rating) || 0)));
    return '<span class="rating-stars">' + '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n) + '</span>';
  }
  function ratingStarsHtml(productId) {
    const list = reviewsFor(productId);
    if (!list.length) return '';
    const avg = list.reduce((s, r) => s + (Number(r.rating) || 0), 0) / list.length;
    const full = Math.max(1, Math.min(5, Math.round(avg)));
    return '<span class="rating-stars" aria-label="تقييم ' + avg.toFixed(1) + ' من 5">'
      + '★★★★★'.slice(0, full) + '☆☆☆☆☆'.slice(0, 5 - full)
      + '</span><span class="rating-count">' + list.length + ' تقييم</span>';
  }
  function renderReviewsBlock(p) {
    const list = reviewsFor(p.id);
    const items = list.length
      ? list.slice(0, 6).map(r => '<div class="review-item">'
          + '<div class="review-item-head"><strong>' + esc(r.customer_name || 'عميل') + '</strong>' + starsOnly(r.rating) + '</div>'
          + (r.title ? '<p class="review-title">' + esc(r.title) + '</p>' : '')
          + '<p class="review-body">' + esc(r.body) + '</p>'
          + '<p class="review-date">' + esc(fmtDateSimple(r.created_at)) + '</p>'
          + '</div>').join('')
      : '<p class="reviews-empty">لا توجد تقييمات بعد. كن أول من يقيّم هذا المنتج.</p>';
    return '<section class="reviews-block">'
      + '<div class="reviews-head"><h3>آراء العملاء</h3><span class="reviews-rating">' + ratingStarsHtml(p.id) + '</span></div>'
      + '<div class="reviews-list">' + items + '</div>'
      + '<form class="review-form" data-product-id="' + esc(p.id) + '">'
      +   '<p class="review-form-title">أضف تقييمك</p>'
      +   '<div class="review-form-row">'
      +     '<input class="field-input" name="reviewName" placeholder="اسمك" required />'
      +     '<select class="field-input" name="reviewRating" aria-label="التقييم">'
      +       '<option value="5">★★★★★ ممتاز</option><option value="4">★★★★ جيد جداً</option><option value="3">★★★ جيد</option><option value="2">★★ مقبول</option><option value="1">★ ضعيف</option>'
      +     '</select>'
      +   '</div>'
      +   '<input class="field-input" name="reviewTitle" placeholder="عنوان التقييم (اختياري)" />'
      +   '<textarea class="field-input" name="reviewBody" rows="3" placeholder="اكتب رأيك في المنتج..." required></textarea>'
      +   '<button type="submit" class="btn btn-outline">إرسال التقييم</button>'
      +   '<p class="review-note" aria-live="polite">التقييم بيظهر بعد موافقة الأدمن.</p>'
      + '</form>'
      + '</section>';
  }
  async function loadApprovedReviews() {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('product_reviews')
        .select('id, product_id, customer_name, rating, title, body, created_at')
        .eq('status', 'approved')
        .order('created_at', { ascending: false })
        .limit(300);
      if (!error && Array.isArray(data)) {
        approvedReviews = data;
        renderProducts();
      }
    } catch (e) { console.warn('Reviews load failed', e); }
  }
  async function submitReview(form) {
    if (!supabase) { showToast('النظام غير متصل حالياً'); return; }
    const fd = new FormData(form);
    const note = form.querySelector('.review-note');
    const productId = form.getAttribute('data-product-id') || '';
    const payload = {
      product_id: productId,
      customer_name: String(fd.get('reviewName') || '').trim(),
      rating: Number(fd.get('reviewRating') || 0),
      title: String(fd.get('reviewTitle') || '').trim(),
      body: String(fd.get('reviewBody') || '').trim(),
      status: 'pending'
    };
    if (payload.customer_name.length < 2 || payload.rating < 1 || payload.rating > 5 || payload.body.length < 5) {
      if (note) { note.textContent = 'من فضلك اكتب الاسم واختر التقييم واكتب رأيك (5 حروف على الأقل).'; note.className = 'review-note error'; }
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    if (note) { note.textContent = 'جاري إرسال التقييم...'; note.className = 'review-note'; }
    const { error } = await supabase.from('product_reviews').insert(payload);
    if (btn) btn.disabled = false;
    if (error) {
      if (note) { note.textContent = 'تعذر إرسال التقييم. حاول مرة أخرى.'; note.className = 'review-note error'; }
      return;
    }
    form.reset();
    if (note) { note.textContent = 'شكراً لك! هيظهر التقييم بعد مراجعة الأدمن.'; note.className = 'review-note success'; }
    showToast('تم إرسال التقييم للمراجعة');
  }

  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function toLatinDigits(value) {
    return String(value ?? '').replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));
  }
  function cleanPhone(value) { return toLatinDigits(value).replace(/\D/g, ''); }
  function orderCode(id) { return String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase(); }
  function fmtDateSimple(iso) {
    if (!iso) return '-';
    try { return new Date(iso).toLocaleDateString('ar-EG', { dateStyle: 'medium' }); } catch { return String(iso); }
  }

  const STATUS_META = {
    new:       { label: 'جديد',       hint: 'استلمنا طلبك وسنتواصل معك لتأكيد التفاصيل.', tone: 'gold' },
    confirmed: { label: 'تم التأكيد', hint: 'تم تأكيد طلبك وجاري تجهيزه.', tone: 'blue' },
    shipped:   { label: 'تم الشحن',   hint: 'تم شحن طلبك وهو في طريقه إليك.', tone: 'blue' },
    delivered: { label: 'تم التسليم', hint: 'تم تسليم الطلب. شكراً لتعاملك مع رويال سليب.', tone: 'green' },
    cancelled: { label: 'ملغي',       hint: 'تم إلغاء الطلب. تواصل معنا إذا كنت بحاجة إلى مساعدة.', tone: 'red' }
  };
  function statusMeta(status) { return STATUS_META[status] || { label: status || 'قيد المراجعة', hint: 'جاري مراجعة طلبك.', tone: 'gray' }; }

  const TRACK_STEPS = [
    { key: 'new',       label: 'استلام الطلب', hint: 'استلمنا طلبك بنجاح' },
    { key: 'confirmed', label: 'تأكيد الطلب', hint: 'تم تأكيده وجاري التجهيز' },
    { key: 'shipped',   label: 'شحن الطلب',   hint: 'خرج الطلب للتوصيل' },
    { key: 'delivered', label: 'التسليم',     hint: 'وصل الطلب إليك' }
  ];
  function renderTimeline(status) {
    if (status === 'cancelled') {
      return '<div class="track-cancelled"><strong>تم إلغاء هذا الطلب</strong><span>' + esc(statusMeta(status).hint) + '</span></div>';
    }
    const order = TRACK_STEPS.map(s => s.key);
    const idx = Math.max(0, order.indexOf(status));
    return '<ol class="track-timeline">' + TRACK_STEPS.map((s, i) => {
      const state = i < idx ? 'done' : (i === idx ? 'current' : 'pending');
      return '<li class="track-step ' + state + '">'
        + '<span class="track-step-dot">' + (i < idx ? '✓' : String(i + 1)) + '</span>'
        + '<span class="track-step-text"><strong>' + esc(s.label) + '</strong><small>' + esc(s.hint) + '</small></span>'
        + '</li>';
    }).join('') + '</ol>';
  }

  function whatsappInquiryLink(text) {
    const num = cleanPhone(CONFIG.whatsappInquiry) || '201000000000';
    return 'https://wa.me/' + num + (text ? '?text=' + encodeURIComponent(text) : '');
  }

  async function copyText(text) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }

  function rememberPlacedOrder(info) {
    if (!info || !info.id) return;
    const entry = {
      id: String(info.id), code: orderCode(info.id), token: String(info.token || ''),
      phone: String(info.phone || ''),
      total: Number(info.total) || 0, name: String(info.name || ''),
      createdAt: info.createdAt || new Date().toISOString(), status: info.status || 'new'
    };
    myOrders = [entry, ...myOrders.filter(o => o.id !== entry.id)].slice(0, 20);
    safeWrite(MY_ORDERS_KEY, myOrders);
    renderMyOrders();
  }

  let rpcTrackSupported = null;

  async function lookupOrder(code, phone) {
    if (!supabase) return { ok: false, error: 'no-supabase' };
    const codeClean = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
    const phoneDigits = cleanPhone(phone);
    if (!codeClean) return { ok: false, error: 'missing' };

    // 0) Token link (strongest): generated per order, no phone needed
    if (codeClean.length >= 20) {
      try {
        const { data, error } = await supabase.rpc('track_order_token', { p_token: codeClean });
        if (!error && Array.isArray(data) && data.length) return { ok: true, order: data[0], source: 'token' };
      } catch (_) { /* fall through */ }
    }
    if (cleanPhone(phone).length < 8) return { ok: false, error: 'missing' };

    // 1) Secure path: SECURITY DEFINER function (requires the tracking migration in supabase-setup.sql)
    if (rpcTrackSupported !== false) {
      try {
        const { data, error } = await supabase.rpc('track_order', { p_code: codeClean, p_phone: phoneDigits });
        if (!error) {
          rpcTrackSupported = true;
          if (Array.isArray(data) && data.length) return { ok: true, order: data[0], source: 'rpc' };
        } else if (/PGRST202|could not find|does not exist|404/i.test(String(error.message || ''))) {
          rpcTrackSupported = false;
        }
      } catch (_) { rpcTrackSupported = false; }
    }

    // 2) Fallback: filtered direct read (works when public read of orders is enabled)
    try {
      let query = supabase.from('orders').select('*');
      if (codeClean.length >= 32) query = query.eq('id', codeClean);
      else query = query.order('created_at', { ascending: false }).limit(300);
      const { data, error } = await query;
      if (error) return { ok: false, error: error.message || 'lookup-error' };
      const rows = Array.isArray(data) ? data : [];
      const match = rows.find(o => {
        const sameCode = codeClean.length >= 32
          ? String(o.id || '').toUpperCase() === codeClean
          : (orderCode(o.id) === codeClean || String(o.order_code || '').toUpperCase() === codeClean);
        return sameCode && cleanPhone(o.phone) === phoneDigits;
      });
      if (match) return { ok: true, order: match, source: 'direct' };
      return { ok: false, error: 'not-found' };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  }

  function renderTrackResult(o) {
    const box = $('trackResult');
    if (!box) return;
    if (!o) { box.hidden = true; box.innerHTML = ''; return; }
    const meta = statusMeta(o.status);
    const items = Array.isArray(o.items) ? o.items : [];
    const itemsHtml = items.length ? items.map(i =>
      '<div class="track-item-row"><span>' + esc(i.name || 'منتج') + (i.size ? ' <small>(' + esc(i.size) + ')</small>' : '') + ' × ' + Number(i.qty || 1) + '</span><span>' + money((Number(i.price) || 0) * (Number(i.qty) || 1)) + '</span></div>'
    ).join('') : '<div class="track-item-row"><span>تفاصيل الطلب</span><span>' + money(o.total) + '</span></div>';
    const extra = [];
    if (o.shipping_company) extra.push('<div><span>شركة الشحن</span><strong>' + esc(o.shipping_company) + '</strong></div>');
    if (o.tracking_number) extra.push('<div><span>رقم التتبع</span><strong dir="ltr">' + esc(o.tracking_number) + '</strong></div>');
    if (o.estimated_delivery) extra.push('<div><span>موعد التوصيل المتوقع</span><strong>' + esc(fmtDateSimple(o.estimated_delivery)) + '</strong></div>');
    if (o.status_note) extra.push('<div class="track-status-note"><span>ملاحظة من رويال سليب</span><strong>' + esc(o.status_note) + '</strong></div>');
    box.innerHTML = ''
      + '<div class="track-card">'
      +   '<div class="track-card-head">'
      +     '<div><span class="track-card-label">رقم الطلب</span><strong class="track-card-code" dir="ltr">' + esc(orderCode(o.id)) + '</strong></div>'
      +     '<span class="track-status-badge tone-' + esc(meta.tone) + '">' + esc(meta.label) + '</span>'
      +   '</div>'
      +   '<p class="track-card-date">تاريخ الطلب: ' + esc(fmtDateSimple(o.created_at)) + '</p>'
      +   renderTimeline(o.status)
      +   '<div class="track-items">' + itemsHtml + '</div>'
      +   '<div class="track-total"><span>الإجمالي</span><strong>' + money(o.total) + '</strong></div>'
      +   (extra.length ? '<div class="track-extra">' + extra.join('') + '</div>' : '')
      +   '<div class="track-actions">'
      +     '<button type="button" class="btn btn-outline" id="copyTrackCodeBtn">نسخ رقم الطلب</button>'
      +     (o.tracking_token ? '<button type="button" class="btn btn-outline" id="copyTrackLinkBtn">نسخ رابط التتبع</button>' : '')
      +     '<a class="btn btn-primary" href="' + esc(whatsappInquiryLink('استفسار عن الطلب رقم ' + orderCode(o.id))) + '" target="_blank" rel="noopener">استفسار عن الطلب</a>'
      +   '</div>'
      + '</div>';
    box.hidden = false;
    const copyBtn = $('copyTrackCodeBtn');
    if (copyBtn) copyBtn.addEventListener('click', async () => {
      const ok = await copyText(orderCode(o.id));
      showToast(ok ? 'تم نسخ رقم الطلب' : 'تعذر النسخ، انسخ الرقم يدوياً');
    });
    const copyLinkBtn = $('copyTrackLinkBtn');
    if (copyLinkBtn) copyLinkBtn.addEventListener('click', async () => {
      const link = location.href.split('?')[0].split('#')[0] + '?track=' + encodeURIComponent(o.tracking_token);
      const ok = await copyText(link);
      showToast(ok ? 'تم نسخ رابط التتبع' : 'تعذر النسخ، انسخ الرابط يدوياً');
    });
  }

  function renderMyOrders() {
    const block = $('myOrdersBlock');
    const list = $('myOrdersList');
    if (!block || !list) return;
    if (!myOrders.length) { block.hidden = true; list.innerHTML = ''; return; }
    block.hidden = false;
    list.innerHTML = myOrders.map((o, i) => {
      const meta = statusMeta(o.status);
      return '<button type="button" class="my-order-row" data-track-saved="' + i + '">'
        + '<span class="my-order-code" dir="ltr">#' + esc(o.code || orderCode(o.id)) + '</span>'
        + '<span class="my-order-date">' + esc(fmtDateSimple(o.createdAt || o.created_at)) + '</span>'
        + '<span class="my-order-status">' + esc(meta.label) + '</span>'
        + '</button>';
    }).join('');
    $$('[data-track-saved]', list).forEach(btn => {
      btn.addEventListener('click', () => {
        const o = myOrders[Number(btn.getAttribute('data-track-saved'))];
        if (!o) return;
        const idField = $('trackOrderId'); const phoneField = $('trackPhone');
        if (idField) idField.value = o.token || o.code || orderCode(o.id);
        if (phoneField) phoneField.value = o.token ? '' : (o.phone || '');
        runTrack();
      });
    });
  }

  async function refreshMyOrders(showFeedback) {
    if (!supabase || !myOrders.length) { renderMyOrders(); return; }
    const btn = $('refreshMyOrdersBtn');
    if (btn) btn.disabled = true;
    const checks = myOrders.map(async (o) => {
      const res = await lookupOrder(o.token || o.code || orderCode(o.id), o.phone);
      if (res.ok && res.order) {
        o.status = res.order.status || o.status;
        o.liveStatus = true;
        if (res.order.created_at) o.createdAt = res.order.created_at;
      } else if (res.ok === false) {
        o.liveStatus = false;
      }
    });
    await Promise.all(checks);
    safeWrite(MY_ORDERS_KEY, myOrders);
    renderMyOrders();
    if (btn) btn.disabled = false;
    if (showFeedback) showToast('تم تحديث حالات طلباتك');
  }

  function anyModalOpen() {
    return ['cartOverlay', 'checkoutOverlay', 'trackOverlay', 'wishlistOverlay', 'lightbox', 'productModal']
      .some(id => { const el = $(id); return el && (el.classList.contains('open') || el.classList.contains('is-open')); });
  }
  function openTrack(prefillCode, prefillPhone) {
    if (!trackOverlay) return;
    const idField = $('trackOrderId'); const phoneField = $('trackPhone');
    if (idField) idField.value = prefillCode || '';
    if (phoneField) phoneField.value = prefillPhone || '';
    const note = $('trackNote');
    if (note) { note.textContent = 'أدخل رقم الطلب ورقم الهاتف، أو الصق رابط التتبع الخاص الذي وصلك، لمعرفة آخر حالة لطلبك.'; note.className = 'form-note'; }
    renderTrackResult(null);
    renderMyOrders();
    trackOverlay.classList.add('open');
    trackOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    if (idField) setTimeout(() => idField.focus(), 80);
    if (prefillCode) runTrack();
    refreshMyOrders(false);
    clearInterval(openTrack._timer);
    openTrack._timer = setInterval(() => { if (trackOverlay.classList.contains('open')) refreshMyOrders(false); }, 30000);
  }
  function closeTrack() {
    if (!trackOverlay) return;
    trackOverlay.classList.remove('open');
    trackOverlay.setAttribute('aria-hidden', 'true');
    clearInterval(openTrack._timer);
    if (!anyModalOpen()) document.body.classList.remove('modal-open');
  }
  async function runTrack() {
    const note = $('trackNote');
    const code = ($('trackOrderId') || {}).value || '';
    const phone = ($('trackPhone') || {}).value || '';
    const codeClean = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!codeClean || (codeClean.length < 20 && cleanPhone(phone).length < 8)) {
      if (note) { note.textContent = codeClean.length >= 20 ? 'من فضلك أدخل رقم الطلب.' : 'من فضلك أدخل رقم الطلب ورقم هاتف صحيح.'; note.className = 'form-note error'; }
      return;
    }
    const btn = $('trackSubmitBtn');
    if (btn) btn.disabled = true;
    if (note) { note.textContent = 'جاري البحث عن طلبك...'; note.className = 'form-note'; }
    const res = await lookupOrder(code, phone);
    if (res.ok && res.order) {
      renderTrackResult(res.order);
      if (note) { note.textContent = 'هذه آخر حالة لطلبك. يتم التحديث تلقائياً طوال فترة فتح النافذة.'; note.className = 'form-note success'; }
      rememberPlacedOrder({ id: res.order.id, phone: phone, token: codeClean.length >= 20 ? codeClean : '', total: res.order.total, name: res.order.customer_name, createdAt: res.order.created_at, status: res.order.status });
    } else {
      renderTrackResult(null);
      const msg = res.error === 'not-found'
        ? 'لم نجد طلباً بهذا الرقم ورقم الهاتف. تأكد من رقم الطلب أو تواصل معنا.'
        : (res.error === 'no-supabase' ? 'النظام غير متصل حالياً. تواصل معنا عبر واتساب.' : 'تعذر جلب حالة الطلب الآن. حاول مرة أخرى أو تواصل معنا.');
      if (note) { note.textContent = msg; note.className = 'form-note error'; }
    }
    if (btn) btn.disabled = false;
  }

  function updateWishlistCount() {
    const el = $('wishlistCount');
    if (el) el.textContent = String(wishlist.length);
  }
  function toggleWishlist(id) {
    if (!id) return;
    const i = wishlist.indexOf(id);
    if (i >= 0) { wishlist.splice(i, 1); showToast('تمت الإزالة من المفضلة'); }
    else { wishlist.push(id); showToast('تمت الإضافة إلى المفضلة'); }
    safeWrite(WISHLIST_KEY, wishlist);
    updateWishlistCount();
    $$('[data-fav-id]').forEach(btn => {
      const on = wishlist.indexOf(btn.getAttribute('data-fav-id')) >= 0;
      btn.classList.toggle('is-fav', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (wishlistOverlay && wishlistOverlay.classList.contains('open')) renderWishlist();
  }
  function renderWishlist() {
    const body = $('wishlistBody');
    if (!body) return;
    const items = wishlist.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean);
    if (!items.length) {
      body.innerHTML = '<p class="wishlist-empty">لم تضف أي منتج للمفضلة بعد. اضغط على القلب بجانب المنتج لحفظه.</p>';
      return;
    }
    body.innerHTML = items.map(p => {
      const out = String(p.stockStatus || 'in_stock') === 'out_of_stock';
      return '<div class="wishlist-row">'
        + '<img src="' + esc(p.image || '') + '" alt="' + esc(p.name) + '" loading="lazy" />'
        + '<div class="wishlist-row-info"><strong>' + esc(p.name) + '</strong><span>' + money(p.price) + '</span></div>'
        + '<button type="button" class="btn btn-primary" data-wish-add="' + esc(p.id) + '"' + (out ? ' disabled' : '') + '>' + (out ? 'غير متاح' : 'أضف للسلة') + '</button>'
        + '<button type="button" class="wishlist-remove" data-wish-remove="' + esc(p.id) + '" aria-label="إزالة">×</button>'
        + '</div>';
    }).join('');
    $$('[data-wish-add]', body).forEach(btn => btn.addEventListener('click', () => {
      const p = PRODUCTS.find(x => x.id === btn.getAttribute('data-wish-add'));
      if (!p) return;
      addToCart(p, '', Number(p.price) || 0);
      showToast('تمت إضافة المنتج إلى السلة');
    }));
    $$('[data-wish-remove]', body).forEach(btn => btn.addEventListener('click', () => toggleWishlist(btn.getAttribute('data-wish-remove'))));
  }
  function openWishlist() {
    if (!wishlistOverlay) return;
    renderWishlist();
    wishlistOverlay.classList.add('open');
    wishlistOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }
  function closeWishlist() {
    if (!wishlistOverlay) return;
    wishlistOverlay.classList.remove('open');
    wishlistOverlay.setAttribute('aria-hidden', 'true');
    if (!anyModalOpen()) document.body.classList.remove('modal-open');
  }

  // -----------------------------
  // Supabase (optional - online mode)
  // -----------------------------
  const sbCfg = window.SUPABASE_CONFIG || {};
  const supabaseReady = !!(window.supabase && window.supabase.createClient &&
    sbCfg.url && sbCfg.anonKey &&
    !String(sbCfg.url).includes('PUT-YOUR') &&
    !String(sbCfg.anonKey).includes('PUT-YOUR'));
  const supabase = supabaseReady ? window.supabase.createClient(sbCfg.url, sbCfg.anonKey) : null;


  function isDirectVideoUrl(url) {
    return /\.(mp4|webm|ogg|mov|m4v)(\?|#|$)/i.test(String(url || '').trim());
  }
  function videoEmbedInfo(url) {
    const s = String(url || '').trim();
    let m = s.match(/^(?:https?:)?\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/))([\w-]{6,})/i);
    if (m) return { provider: 'youtube', id: m[1], embed: 'https://www.youtube.com/embed/' + m[1] + '?rel=0&playsinline=1', thumb: 'https://i.ytimg.com/vi/' + m[1] + '/hqdefault.jpg' };
    m = s.match(/^(?:https?:)?\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d+)/i);
    if (m) return { provider: 'vimeo', id: m[1], embed: 'https://player.vimeo.com/video/' + m[1], thumb: '' };
    return null;
  }
  function isSupportedVideoUrl(url) {
    return isDirectVideoUrl(url) || !!videoEmbedInfo(url);
  }
  function videoSlideHtml(url, poster, pid, idx) {
    const expand = (pid != null)
      ? '<button type="button" class="video-expand" data-lightbox-trigger="' + esc(pid) + '" data-slide-index="' + idx + '" aria-label="تكبير الفيديو" title="تكبير الفيديو">⤢</button>'
      : '';
    const info = videoEmbedInfo(url);
    if (info) {
      return '<div class="video-embed-wrap">'
        + '<iframe class="video-embed" data-embed-src="' + esc(info.embed) + '" title="فيديو المنتج" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>'
        + '<button type="button" class="video-play has-thumb" data-video-play aria-label="تشغيل الفيديو" style="background-image:linear-gradient(rgba(0,0,0,.28),rgba(0,0,0,.38)),url(' + esc(info.thumb) + ')">▶</button>'
        + expand + '</div>';
    }
    return '<div class="video-direct-wrap">'
      + '<video data-src="' + esc(url) + '" controls playsinline preload="none" poster="' + esc(poster || '') + '"></video>'
      + '<button type="button" class="video-play" data-video-play aria-label="تشغيل الفيديو">▶</button>'
      + expand + '</div>';
  }
  function startSlideVideo(play) {
    const wrap = play.parentElement;
    if (!wrap) return;
    const v = wrap.querySelector('video');
    if (v) { if (!v.src) v.src = v.getAttribute('data-src') || ''; v.play().catch(function(){}); }
    const iframe = wrap.querySelector('iframe[data-embed-src]');
    if (iframe && !iframe.src) iframe.src = iframe.getAttribute('data-embed-src') || '';
    play.style.display = 'none';
  }

  function normalizeGallery(row) {
    let g = row.gallery;
    if (typeof g === 'string') { try { g = JSON.parse(g); } catch { g = []; } }
    if (!Array.isArray(g)) g = [];
    const out = [];
    const push = (item) => {
      if (!item) return;
      if (typeof item === 'string') { const url = item.trim(); if (url) out.push({ type: isSupportedVideoUrl(url) ? 'video' : 'image', url }); return; }
      const url = String(item.url || item.src || '').trim();
      if (!url) return;
      const type = (String(item.type || '').toLowerCase() === 'video' && isSupportedVideoUrl(url)) || isSupportedVideoUrl(url) ? 'video' : 'image';
      out.push({ type, url });
    };
    g.forEach(push);
    const main = String(row.image_url || row.image || '').trim();
    if (main && !out.some(x => x.url === main)) out.unshift({ type: 'image', url: main });
    const video = String(row.video_url || '').trim();
    if (isSupportedVideoUrl(video) && !out.some(x => x.url === video)) out.push({ type: 'video', url: video });
    return out;
  }

  function normalizeProduct(row) {
    const gallery = normalizeGallery(row);
    const firstImage = (gallery.find(x => x.type === 'image') || gallery[0] || {}).url || '';
    return {
      id: row.id,
      name: row.name || '',
      category: row.category || 'connected',
      categoryLabel: row.category_label || row.categoryLabel || '',
      tagline: row.tagline || '',
      price: Number(row.price) || 0,
      oldPrice: row.old_price ? Number(row.old_price) : null,
      sizes: Array.isArray(row.sizes) ? row.sizes : (typeof row.sizes === 'string' ? row.sizes.split(',').map(s=>s.trim()).filter(Boolean) : []),
      badge: row.badge || '',
      image: firstImage || row.image_url || row.image || '',
      gallery,
      videoUrl: String(row.video_url || '').trim(),
      type: row.type || 'mattress',
      stockStatus: row.stock_status || row.stockStatus || 'in_stock',
      relatedIds: Array.isArray(row.related_ids) ? row.related_ids.map(String) : (Array.isArray(row.relatedIds) ? row.relatedIds.map(String) : [])
    };
  }

  const CACHE_SETTINGS='rs_cache_settings_v1';
  const CACHE_PRODUCTS='rs_cache_products_v1';
  function readCache(key){ try{ const raw=localStorage.getItem(key); if(!raw) return null; const o=JSON.parse(raw); return o&&o.v?o.v:null; }catch{return null;} }
  function writeCache(key,v){ try{ localStorage.setItem(key, JSON.stringify({t:Date.now(),v})); }catch{} }
  function loadCachedData(){
    try {
      const cachedSettings = readCache(CACHE_SETTINGS);
      if (cachedSettings && typeof cachedSettings === 'object') {
        CONFIG = Object.assign({}, CONFIG, {
          brandName: cachedSettings.brand_name || CONFIG.brandName,
          phoneDisplay: cachedSettings.phone_display || CONFIG.phoneDisplay,
          phoneTel: cachedSettings.phone_tel || CONFIG.phoneTel,
          whatsappInquiry: cachedSettings.whatsapp_inquiry || CONFIG.whatsappInquiry,
          whatsappDisplay: cachedSettings.whatsapp_display || cachedSettings.phone_display || CONFIG.whatsappDisplay,
          email: cachedSettings.email || CONFIG.email,
          address: cachedSettings.address || CONFIG.address,
          currency: cachedSettings.currency || CONFIG.currency,
          shippingNote: cachedSettings.announcement_text || CONFIG.shippingNote,
          warrantyNote: cachedSettings.warranty_text || CONFIG.warrantyNote,
          heroTitle: cachedSettings.hero_title || CONFIG.heroTitle,
          heroSubtitle: cachedSettings.hero_subtitle || CONFIG.heroSubtitle,
          announcementText: cachedSettings.announcement_text || CONFIG.announcementText,
          facebookUrl: cachedSettings.facebook_url || '',
          instagramUrl: cachedSettings.instagram_url || '',
          tiktokUrl: cachedSettings.tiktok_url || ''
        });
      }
      const cachedProducts = readCache(CACHE_PRODUCTS);
      if (Array.isArray(cachedProducts) && cachedProducts.length) {
        PRODUCTS = cachedProducts.map(normalizeProduct).filter(p => p && p.name);
      }
    } catch (e) {
      console.warn('Cache load skipped', e);
    }
  }

  async function loadRemoteSettings() {
    if (!supabase) return;
    const { data, error } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle();
    if (error || !data) { console.warn('Settings load skipped:', error?.message); return; }
    writeCache(CACHE_SETTINGS, data);
    CONFIG = Object.assign({}, CONFIG, {
      brandName: data.brand_name || CONFIG.brandName,
      phoneDisplay: data.phone_display || CONFIG.phoneDisplay,
      phoneTel: data.phone_tel || CONFIG.phoneTel,
      whatsappInquiry: data.whatsapp_inquiry || CONFIG.whatsappInquiry,
      whatsappDisplay: data.whatsapp_display || data.phone_display || CONFIG.whatsappDisplay,
      email: data.email || CONFIG.email,
      address: data.address || CONFIG.address,
      currency: data.currency || CONFIG.currency,
      shippingNote: data.announcement_text || CONFIG.shippingNote,
      warrantyNote: data.warranty_text || CONFIG.warrantyNote,
      heroTitle: data.hero_title || CONFIG.heroTitle,
      heroSubtitle: data.hero_subtitle || CONFIG.heroSubtitle,
      announcementText: data.announcement_text || CONFIG.announcementText,
      facebookUrl: data.facebook_url || '',
      instagramUrl: data.instagram_url || '',
      tiktokUrl: data.tiktok_url || ''
    });
  }

  async function loadRemoteProducts() {
    if (!supabase) return;
    const baseSelect = 'id,name,category,category_label,tagline,price,old_price,sizes,badge,image_url,sort_order,is_active,created_at';
    const fullSelect = baseSelect + ',gallery,video_url,stock_status,related_ids';
    let { data, error } = await supabase
      .from('products')
      .select(fullSelect)
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Products full select failed, retrying basic select:', error.message);
      const retry = await supabase
        .from('products')
        .select(baseSelect)
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });
      data = retry.data; error = retry.error;
    }

    if (error) {
      console.warn('Products basic select failed, retrying select(*):', error.message);
      const retryAll = await supabase
        .from('products')
        .select('*')
        .eq('is_active', true);
      data = retryAll.data; error = retryAll.error;
    }

    if (error) { console.warn('Products load skipped:', error?.message); return; }
    if (Array.isArray(data)) {
      writeCache(CACHE_PRODUCTS, data);
      PRODUCTS = data.map(normalizeProduct).filter(p => p && p.name);
    }
  }

  // -----------------------------
  // Hydrate site info from config
  // -----------------------------
  function hydrateConfig() {
    const telHref = 'tel:' + (CONFIG.phoneTel || '').replace(/\s+/g, '');
    const waDigits = (CONFIG.whatsappInquiry || '').replace(/[^\d]/g, '');
    const waHref = 'https://wa.me/' + waDigits;

    const setText = (id, val) => { const el = $(id); if (el && val !== undefined && val !== null) el.textContent = val; };
    const setHref = (id, val) => { const el = $(id); if (el) el.setAttribute('href', val); };

    setText('topbarPhoneText', CONFIG.phoneDisplay);
    setHref('topbarPhone', telHref);

    setText('contactPhoneText', CONFIG.phoneDisplay);
    setHref('contactPhoneCard', telHref);
    const waDisplay = CONFIG.whatsappDisplay || CONFIG.phoneDisplay;
    setText('contactWhatsappText', waDisplay);
    setHref('contactWhatsappCard', waHref);

    setText('footerPhone', CONFIG.phoneDisplay);
    setHref('footerPhone', telHref);
    setText('footerWhatsapp', waDisplay);
    setHref('footerWhatsapp', waHref);
    setText('footerEmail', CONFIG.email);
    setHref('footerEmail', 'mailto:' + (CONFIG.email || ''));

    const ship = $('cartShippingNote');
    if (ship) ship.textContent = 'يتم تأكيد تفاصيل الشحن والدفع عند استلام الطلب.';
    const floatWa = $('floatWhatsapp'); if (floatWa) floatWa.href = waHref;
    const floatCall = $('floatCall'); if (floatCall) floatCall.href = telHref;

    // Dynamic texts
    setText('announcementText', CONFIG.announcementText || CONFIG.shippingNote || 'شحن مجاني على جميع المراتب');
    setText('warrantyText', CONFIG.warrantyNote || 'ضمان 10 سنوات');

    // Hero
    const heroTitle = (CONFIG.heroTitle || '').trim();
    if (heroTitle) {
      const top = $('heroTitleTop');
      const main = $('heroTitleMain');
      // If title contains space, split nicely: last word as main
      const parts = heroTitle.split(/\s+/);
      if (parts.length > 1 && top && main) {
        main.textContent = parts.pop();
        top.textContent = parts.join(' ');
      } else if (top) {
        top.textContent = heroTitle;
        if (main) main.textContent = '';
      }
    }
    const heroSub = $('heroSubtitle');
    if (heroSub && CONFIG.heroSubtitle) heroSub.textContent = CONFIG.heroSubtitle;

    // Social links (optional)
    const setSocial = (selector, url) => {
      $$(selector).forEach(a => {
        if (url) { a.setAttribute('href', url); a.style.display = ''; }
        else if (url === '') { /* keep existing if config empty */ }
      });
    };
    if (CONFIG.facebookUrl) setSocial('a[aria-label="فيسبوك"]', CONFIG.facebookUrl);
    if (CONFIG.instagramUrl) setSocial('a[aria-label="انستجرام"]', CONFIG.instagramUrl);
    if (CONFIG.tiktokUrl) setSocial('a[aria-label="تيك توك"]', CONFIG.tiktokUrl);
  }

  // -----------------------------
  // Header scroll
  // -----------------------------
  const onScroll = () => {
    const scrolled = window.scrollY > 24;
    header && header.classList.toggle('scrolled', scrolled);
    if (backToTop) backToTop.classList.toggle('visible', window.scrollY > 700);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // -----------------------------
  // Mobile nav
  // -----------------------------
  const closeNav = () => {
    if (!menuToggle || !mainNav) return;
    menuToggle.classList.remove('active');
    mainNav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('nav-open');
  };
  const openNav = () => {
    if (!menuToggle || !mainNav) return;
    menuToggle.classList.add('active');
    mainNav.classList.add('open');
    menuToggle.setAttribute('aria-expanded', 'true');
    document.body.classList.add('nav-open');
  };
  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => mainNav.classList.contains('open') ? closeNav() : openNav());
    mainNav.querySelectorAll('a[href^="#"]').forEach((link) => link.addEventListener('click', closeNav));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mainNav.classList.contains('open')) { closeNav(); menuToggle.focus(); }
    });
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (window.innerWidth > 980) closeNav(); }, 100);
    });
  }

  // -----------------------------
  // Smooth anchor scroll
  // -----------------------------
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const target = document.querySelector(targetId);
      if (!target) return;
      e.preventDefault();
      const headerOffset = header && header.classList.contains('scrolled') ? 84 : 120;
      const top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
      window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
      history.pushState(null, '', targetId);
    });
  });

  if (backToTop) backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // -----------------------------
  // Reveal on scroll
  // -----------------------------
  // safety reveal fallback
  function revealAllNow(){ $$('.reveal').forEach(el=>el.classList.add('is-visible')); }
  setTimeout(revealAllNow, 1200);
  window.addEventListener('error', revealAllNow, { once: true });

  function initReveal(root = document) {
    const revealElements = $$('.reveal:not(.is-visible)', root);
    if (!('IntersectionObserver' in window)) {
      revealElements.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealElements.forEach((el) => obs.observe(el));
  }

  // -----------------------------
  // Products rendering
  // -----------------------------
  const productsGrid = $('productsGrid');

    function normalizeSizeVariants(p) {
    const raw = Array.isArray(p.sizes) ? p.sizes : [];
    const base = Number(p.price) || 0;
    const baseOld = (p.oldPrice !== undefined && p.oldPrice !== null && p.oldPrice !== '') ? Number(p.oldPrice) : null;
    return raw.map((rawEntry) => {
      let entry = rawEntry;
      if (typeof entry === 'string') {
        const t = entry.trim();
        if (t.startsWith('{')) { try { entry = JSON.parse(t); } catch {} }
      }
      if (entry && typeof entry === 'object') {
        const label = String(entry.label || entry.size || entry.name || '').trim();
        const price = Number(entry.price ?? entry.value ?? base) || base;
        const oldPrice = (entry.oldPrice !== undefined && entry.oldPrice !== null && entry.oldPrice !== '') ? Number(entry.oldPrice) : null;
        const qty = (entry.qty === undefined || entry.qty === null || entry.qty === '') ? null : Math.max(0, Math.floor(Number(entry.qty)));
        return { label, price, oldPrice, qty };
      }
      const str = String(entry || '').trim();
      if (!str) return null;
      // supports: "100x195=3500", "100x195:3500", "100x195|3500", "100x195 - 3500"
      const m = str.match(/^(.+?)(?:\s*(?:=|:|\||-)\s*)(\d+(?:\.\d+)?)(?:\s*(?:\||,)\s*(\d+(?:\.\d+)?))?\s*$/);
      if (m) {
        return {
          label: m[1].trim(),
          price: Number(m[2]) || base,
          oldPrice: m[3] ? (Number(m[3]) || null) : null,
          qty: null
        };
      }
      return { label: str, price: base, oldPrice: baseOld, qty: null };
    }).filter(v => v && v.label);
  }
  function sizeQtyLabel(v){
    if (!v || v.qty === null || v.qty === undefined || v.qty === '') return '';
    const q = Number(v.qty);
    if (!Number.isFinite(q)) return '';
    if (q <= 0) return '<small class="size-qty-note">(غير متاح)</small>';
    if (q === 1) return '<small class="size-qty-note">(آخر قطعة)</small>';
    if (q <= 3) return '<small class="size-qty-note">(متبقي ' + q + ')</small>';
    return '';
  }
  function isVariantOut(v){ return !!(v && v.qty !== null && v.qty !== undefined && v.qty !== '' && Number(v.qty) <= 0); }

  function productMinPrice(p, variants) {
    const list = variants && variants.length ? variants : normalizeSizeVariants(p);
    const available = list.filter(v => !isVariantOut(v));
    const pool = (available.length ? available : list);
    const prices = pool.map(v => Number(v.price) || 0).filter(n => n > 0);
    if (prices.length) return Math.min(...prices);
    return Number(p.price) || 0;
  }
  function getRelatedProducts(p, limit){
    limit = limit || 3;
    const list = Array.isArray(PRODUCTS) ? PRODUCTS : [];
    const ids = Array.isArray(p && p.relatedIds) ? p.relatedIds : [];
    const byId = new Map(list.map(x=>[x.id,x]));
    const picked = [];
    ids.forEach(id=>{ const x=byId.get(id); if(x && x.id !== p.id && String(x.stockStatus||'in_stock')!=='out_of_stock' && !allVariantsOut(x)) picked.push(x); });
    if(picked.length < limit){
      list.forEach(x=>{
        if(picked.length>=limit) return;
        if(!x || x.id===p.id) return;
        if(picked.find(y=>y.id===x.id)) return;
        if(String(x.stockStatus||'in_stock')==='out_of_stock' || allVariantsOut(x)) return;
        if((x.category||'') === (p.category||'')) picked.push(x);
      });
    }
    return picked.slice(0,limit).map(x=>{
      const vs = normalizeSizeVariants(x);
      return { id:x.id, name:x.name, image:x.image, minPrice: vs.length?productMinPrice(x,vs):(Number(x.price)||0), hasVariants: vs.length>0, category:x.category };
    });
  }
  function allVariantsOut(p){
    const vs = normalizeSizeVariants(p);
    return vs.length > 0 && vs.every(isVariantOut);
  }

function formatPrice(n) {
    return Number(n || 0).toLocaleString('ar-EG');
  }

  function productCardHTML(p) {
    const badge = p.badge ? '<div class="product-badge ' + esc(p.badgeClass || '') + '">' + esc(p.badge) + '</div>' : '';
    const variants = normalizeSizeVariants(p);
    const hasVariants = variants.length > 0;
    const displayPrice = hasVariants ? productMinPrice(p, variants) : (Number(p.price) || 0);
    const oldPrice = !hasVariants && p.oldPrice ? Number(p.oldPrice) : null;
    const discountPct = (oldPrice && displayPrice && oldPrice > displayPrice) ? Math.round(((oldPrice - displayPrice) / oldPrice) * 100) : 0;
    const out = String(p.stockStatus || 'in_stock') === 'out_of_stock' || allVariantsOut(p);
    const pricePrefix = hasVariants ? 'يبدأ من' : 'السعر';
    const sizeButtons = variants.map(function(v){
      const vOut = isVariantOut(v);
      return '<button type="button" class="size-btn' + (vOut ? ' is-unavailable' : '') + '" data-size-for="' + esc(p.id) + '" data-size-value="' + esc(v.label) + '" data-size-price="' + esc(String(v.price)) + '" data-size-old-price="' + esc(v.oldPrice != null ? String(v.oldPrice) : '') + '" aria-pressed="false"' + (vOut ? ' disabled aria-disabled="true"' : '') + '>' + esc(v.label) + sizeQtyLabel(v) + '</button>';
    }).join('');
    const sizeSelect = hasVariants
      ? '<div class="product-size" data-size-group="' + esc(p.id) + '"><div class="size-options" role="radiogroup" aria-label="اختر المقاس">' + sizeButtons + '</div></div>'
      : '<div class="product-size product-size-empty"></div>';

    const gallery = (Array.isArray(p.gallery) && p.gallery.length ? p.gallery : (p.image ? [{type:'image', url:p.image}] : [])).filter(function(x){ return x && x.url; });
    const slides = gallery.length ? gallery : [{type:'image', url: p.image || ''}];
    const hasVideo = slides.some(function(m){ return m.type === 'video'; });
    const slidesHtml = slides.map(function(m, i){
      const inner = m.type === 'video'
        ? videoSlideHtml(m.url, (slides.find(function(x){return x.type==='image';})||{}).url || p.image || '', p.id, i)
        : '<img src="' + esc(m.url) + '" alt="' + esc(p.name) + ' - ' + (i+1) + '" loading="' + (i===0 ? 'eager' : 'lazy') + '" decoding="async" data-lightbox-trigger="' + esc(p.id) + '" data-slide-index="' + i + '">';
      return '<div class="media-slide' + (m.type === 'video' ? ' is-video-slide' : '') + (i===0 ? ' is-active' : '') + '" data-slide="' + i + '">' + inner + '</div>';
    }).join('');
    const dotsHtml = slides.length > 1 ? '<div class="media-dots">' + slides.map(function(m,i){ return '<button type="button" class="media-dot' + (i===0?' is-active':'') + '" data-media-dot="' + i + '" data-media-for="' + esc(p.id) + '" aria-label="' + (m.type==='video'?'فيديو':'صورة') + ' ' + (i+1) + '"></button>'; }).join('') + '</div>' : '';
    const navHtml = slides.length > 1 ? '<button type="button" class="media-nav prev" data-media-nav="-1" data-media-for="' + esc(p.id) + '" aria-label="السابق">&#10094;</button><button type="button" class="media-nav next" data-media-nav="1" data-media-for="' + esc(p.id) + '" aria-label="التالي">&#10095;</button>' : '';
    const stockBadge = out ? '<div class="stock-badge out">غير متاح حالياً</div>' : '';
    const tag = String(p.tagline || '').trim();
    const longTag = tag.length > 90 || tag.indexOf('\n') !== -1;
    const taglineHtml = !tag ? '<p class="product-tagline"></p>' : ('<div class="product-tagline-wrap' + (longTag ? ' is-collapsed' : '') + '"><p class="product-tagline">' + esc(tag) + '</p>' + (longTag ? '<button type="button" class="tagline-toggle" data-tagline-toggle aria-expanded="false">عرض المزيد</button>' : '') + '</div>');

    return ''
      + '<article class="product-card reveal' + (hasVideo ? ' has-video' : '') + (out ? ' is-out' : '') + '" data-category="' + esc(p.category || 'all') + '" data-id="' + esc(p.id) + '">'
      +   '<div class="product-media product-media-slider' + (slides[0] && slides[0].type === 'video' ? ' video-active' : '') + '" data-media-slider data-active="0">'
      +     badge
      +     '<button type="button" class="fav-btn' + (wishlist.indexOf(p.id) >= 0 ? ' is-fav' : '') + '" data-fav-id="' + esc(p.id) + '" aria-label="إضافة أو إزالة من المفضلة" aria-pressed="' + (wishlist.indexOf(p.id) >= 0 ? 'true' : 'false') + '"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/></svg></button>'
      +     '<div class="media-slides">' + (slidesHtml || '<div class="media-slide is-active"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '"></div>') + '</div>'
      +     navHtml + dotsHtml
      +   '</div>'
      +   '<div class="product-body">'
      +     '<p class="product-category">' + esc(p.categoryLabel || '') + '</p>'
      +     '<h3 class="product-name"><button type="button" class="product-name-btn" data-open-product="' + esc(p.id) + '">' + esc(p.name) + '</button></h3>'
      +     (reviewsFor(p.id).length ? '<div class="rating-line">' + ratingStarsHtml(p.id) + '</div>' : '')
      +     stockBadge
      +     taglineHtml
      +     '<div class="product-meta">'
      +       '<span class="product-price" id="price-' + esc(p.id) + '">'
      +         '<span class="price-prefix">' + pricePrefix + '</span> '
      +         '<strong class="price-amount">' + formatPrice(displayPrice) + '</strong> '
      +         '<span class="price-currency">' + esc(CONFIG.currency || 'ج.م') + '</span>'
      +         ((oldPrice && oldPrice > displayPrice) ? ' <span class="price-old">' + formatPrice(oldPrice) + ' ' + esc(CONFIG.currency || 'ج.م') + '</span>' : '')
      +         (discountPct ? ' <span class="price-save">خصم ' + discountPct + '%</span>' : '')
      +       '</span>'
      +     '</div>'
      +     '<div class="product-actions">'
      +       sizeSelect
      +       '<button type="button" class="btn btn-primary product-add" data-add="' + esc(p.id) + '"' + (out ? ' disabled aria-disabled="true"' : '') + '>'
      +         '<span>' + (out ? 'غير متوفر حالياً' : 'أضف للسلة') + '</span>'
      +         '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8z"/></svg>'
      +       '</button>'
      +       '<button type="button" class="btn btn-outline quick-view-btn" data-open-product="' + esc(p.id) + '">تفاصيل</button>'
      +       '<button type="button" class="compare-toggle-btn" data-compare-id="' + esc(p.id) + '" aria-pressed="false">قارن</button>'
      +     '</div>'
      +   '</div>'
      + '</article>';
  }

  function setActiveSlide(slider, index) {
    if (!slider) return;
    const slides = Array.from(slider.querySelectorAll('.media-slide'));
    if (!slides.length) return;
    const total = slides.length;
    const next = ((index % total) + total) % total;
    slides.forEach((el, i) => el.classList.toggle('is-active', i === next));
    slider.querySelectorAll('[data-media-dot]').forEach((d) => {
      const on = Number(d.getAttribute('data-media-dot')) === next;
      d.classList.toggle('is-active', on);
      d.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    slider.setAttribute('data-active', String(next));
    const isVideoSlide = !!slides[next].querySelector('.video-embed-wrap, .video-direct-wrap, video');
    slider.classList.toggle('video-active', isVideoSlide);
    const modalMedia = slider.closest('.product-modal-media');
    if (modalMedia) modalMedia.classList.toggle('video-active', isVideoSlide);
    // pause videos in inactive slides
    slides.forEach((el, i) => {
      if (i !== next) {
        const v = el.querySelector('video'); if (v && !v.paused) try { v.pause(); } catch {}
        const f = el.querySelector('iframe.video-embed'); if (f) f.removeAttribute('src');
        const pb = el.querySelector('[data-video-play]'); if (pb) pb.style.display = '';
      }
    });
  }

  function bindMediaSliders() {
    if (!productsGrid) return;
    $$('.product-media-slider', productsGrid).forEach((slider) => {
      if (slider._bound) return;
      slider._bound = true;
      slider.addEventListener('click', (e) => {
        const nav = e.target.closest('[data-media-nav]');
        const dot = e.target.closest('[data-media-dot]');
        if (!nav && !dot) return;
        e.preventDefault();
        const slides = slider.querySelectorAll('.media-slide');
        const active = Number(slider.getAttribute('data-active') || 0);
        if (dot) { setActiveSlide(slider, Number(dot.getAttribute('data-media-dot') || 0)); return; }
        const dir = Number(nav.getAttribute('data-media-nav') || 1);
        setActiveSlide(slider, active + dir);
      });
    });
  }
  // tagline expand/collapse (delegated)
  if (productsGrid && !productsGrid._taglineBound) {
    productsGrid._taglineBound = true;
    productsGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tagline-toggle]');
      if (!btn || !productsGrid.contains(btn)) return;
      const wrap = btn.closest('.product-tagline-wrap');
      if (!wrap) return;
      const collapsed = wrap.classList.toggle('is-collapsed');
      btn.textContent = collapsed ? 'عرض المزيد' : 'عرض أقل';
      btn.setAttribute('aria-expanded', String(!collapsed));
    });
  }

  let searchQuery = '';
  let sortMode = 'featured';

  function productDisplayPrice(p){
    const variants = normalizeSizeVariants(p);
    return variants.length ? productMinPrice(p, variants) : (Number(p.price)||0);
  }

  function getVisibleProducts(){
    let list = PRODUCTS.slice();
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p => [p.name,p.tagline,p.categoryLabel,p.category].some(v => String(v||'').toLowerCase().includes(q)));
    }
    if (sortMode === 'price_asc') list.sort((a,b)=>productDisplayPrice(a)-productDisplayPrice(b));
    else if (sortMode === 'price_desc') list.sort((a,b)=>productDisplayPrice(b)-productDisplayPrice(a));
    else if (sortMode === 'name') list.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''), 'ar'));
    return list;
  }

  function renderProducts() {
    if (!productsGrid) return;
    const list = getVisibleProducts();
    if (!PRODUCTS.length) {
      productsGrid.innerHTML = '<p class="empty-products">لا توجد منتجات حالياً.</p>';
      return;
    }
    if (!list.length) {
      productsGrid.innerHTML = '<p class="empty-products">لا توجد منتجات مطابقة للبحث.</p>';
      return;
    }
    productsGrid.innerHTML = list.map(productCardHTML).join('');
    initReveal(productsGrid);
    bindProductActions();
    applyFilter(activeFilter);
  }

  function cssEscape(v) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(v);
    return String(v).replace(/[^a-zA-Z0-9_\-]/g, '\\$&');
  }
  function getSelectedSize(productId) {
    const active = document.querySelector(`.size-btn[data-size-for="${cssEscape(productId)}"].is-selected`);
    return active ? (active.getAttribute('data-size-value') || '') : '';
  }
  function getProductById(id){ return (Array.isArray(PRODUCTS)?PRODUCTS:[]).find(p=>p && p.id===id) || null; }
  function getSelectedVariantPrice(productId) {
    const active = document.querySelector(`.size-btn[data-size-for="${cssEscape(productId)}"].is-selected`);
    if (!active) return null;
    const raw = active.getAttribute('data-size-price');
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function updateProductPriceDisplay(productId, root) {
    const product = PRODUCTS.find(p => p.id === productId);
    if (!product) return;
    const scope = root || document;
    const priceEls = [];
    const a = scope.querySelector('#price-' + cssEscape(productId));
    const b = scope.querySelector('#price-' + cssEscape(productId) + '-modal');
    const c = document.getElementById('price-' + productId);
    const d = document.getElementById('price-' + productId + '-modal');
    [a,b,c,d].forEach(function(el){ if(el && priceEls.indexOf(el)===-1) priceEls.push(el); });
    const selectedBtn = (scope.querySelector('.size-btn[data-size-for="' + cssEscape(productId) + '"].is-selected') || document.querySelector('.size-btn[data-size-for="' + cssEscape(productId) + '"].is-selected'));
    const selectedPrice = selectedBtn ? Number(selectedBtn.getAttribute('data-size-price')) : null;
    const variants = normalizeSizeVariants(product);
    const hasVariants = variants.length > 0;
    const price = (selectedPrice != null && !Number.isNaN(selectedPrice)) ? selectedPrice : (hasVariants ? productMinPrice(product, variants) : (Number(product.price) || 0));
    priceEls.forEach(function(priceEl){
      const amountEl = priceEl.querySelector('.price-amount');
      const prefixEl = priceEl.querySelector('.price-prefix');
      if (amountEl) amountEl.textContent = formatPrice(price);
      if (prefixEl) prefixEl.textContent = (hasVariants && !(selectedPrice != null && !Number.isNaN(selectedPrice))) ? 'يبدأ من' : 'السعر';
    });
  }

  function bindProductActions() {
    if (!productsGrid) return;
    bindMediaSliders();
    $$('[data-fav-id]', productsGrid).forEach((btn) => {
      if (btn._favBound) return;
      btn._favBound = true;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleWishlist(btn.getAttribute('data-fav-id'));
      });
    });
    // size buttons (single-select per product) + price update
    $$('.size-btn[data-size-for]', productsGrid).forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-size-for');
        if (!id) return;
        $$(`.size-btn[data-size-for="${cssEscape(id)}"]`, productsGrid).forEach((b) => {
          const on = b === btn;
          b.classList.toggle('is-selected', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        const group = btn.closest('.product-size');
        if (group) group.classList.remove('field-error');
        updateProductPriceDisplay(id);
      });
    });

    $$('.product-add', productsGrid).forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-add');
        const product = PRODUCTS.find((p) => p.id === id);
        if (!product) return;
        if (String(product.stockStatus || 'in_stock') === 'out_of_stock') { showToast('هذا المنتج غير متاح حالياً'); return; }
        const variants = normalizeSizeVariants(product);
        let size = getSelectedSize(id);
        if (variants.length && !size) {
          const group = document.querySelector(`[data-size-group="${cssEscape(id)}"]`);
          if (group) {
            group.classList.add('field-error');
            group.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            setTimeout(() => group.classList.remove('field-error'), 900);
          }
          showToast('من فضلك اختر المقاس أولاً');
          return;
        }
        const selectedPrice = getSelectedVariantPrice(id);
        const finalPrice = (selectedPrice != null) ? selectedPrice : (Number(product.price) || 0);
        addToCart(product, size, finalPrice);
      });
    });
  }


  function applyProductSchema(){
    try {
      const old = document.getElementById('products-jsonld');
      if (old) old.remove();
      const items = (PRODUCTS||[]).slice(0,20).map((p, idx) => {
        const revs = reviewsFor(p.id);
        const rating = revs.length ? {
          '@type': 'AggregateRating',
          ratingValue: String((revs.reduce((s,r)=>s+(Number(r.rating)||0),0)/revs.length).toFixed(1)),
          reviewCount: String(revs.length)
        } : undefined;
        return {
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Product',
          name: p.name,
          description: (p.tagline||'').slice(0, 300),
          image: (Array.isArray(p.gallery) ? p.gallery.filter(x=>x&&x.type==='image').map(x=>x.url) : []).concat(p.image?[p.image]:[]).slice(0,5),
          ...(rating ? { aggregateRating: rating } : {}),
          offers: {
            '@type': 'Offer',
            priceCurrency: 'EGP',
            price: String(Number(p.price)||0),
            availability: (p.stockStatus==='out_of_stock') ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock'
          }
        }
        };
      });
      if (!items.length) return;
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.id = 'products-jsonld';
      script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: items });
      document.head.appendChild(script);
    } catch (e) { console.warn('Product schema skipped', e); }
  }
  // -----------------------------
  // Filters
  // -----------------------------
  const filterTabs = $$('.filter-tab');
  let activeFilter = 'all';

  function applyFilter(filter) {
    activeFilter = filter;
    $$('.product-card[data-category]', productsGrid).forEach((card) => {
      const category = card.getAttribute('data-category');
      const match = filter === 'all' || category === filter;
      card.classList.toggle('is-hidden', !match);
    });
  }

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const filter = tab.getAttribute('data-filter') || 'all';
      filterTabs.forEach((t) => {
        const isActive = t === tab;
        t.classList.toggle('active', isActive);
        t.setAttribute('aria-selected', String(isActive));
      });
      applyFilter(filter);
    });
  });

  const productSearch = $('productSearch');
  const productSort = $('productSort');
  if (productSearch) {
    let t=null;
    productSearch.addEventListener('input', (e) => {
      clearTimeout(t);
      t=setTimeout(()=>{ searchQuery = (e.target.value||'').trim(); renderProducts(); }, 180);
    });
  }
  if (productSort) {
    productSort.addEventListener('change', (e)=>{ sortMode = e.target.value || 'featured'; renderProducts(); });
  }
  // -----------------------------
  // Cart (localStorage)
  // -----------------------------
  const CART_KEY = 'royal_sleep_cart_v1';
  let cart = [];

  function loadCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      cart = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(cart)) cart = [];
    } catch { cart = []; }
  }
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* ignore */ }
  }

  function cartCount() {
    return cart.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  }
  function cartPricing(){
    const subtotal = cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
    let discount = 0;
    const hasMattress = cart.some(item => {
      const p = getProductById(item.id); const cat = (p && p.category) || '';
      return /mattress|medical|connected|pillowtop|pocket/i.test(cat) || /مرتب[ةه]/.test(String(p&&p.name||''));
    });
    const accessoryCats = /pillow|protector|topper|accessor/i;
    if (hasMattress) {
      cart.forEach(item => {
        const p = getProductById(item.id); const cat = (p && p.category) || '';
        const n = String(p&&p.name||''); const isAccessory = accessoryCats.test(cat) || n.includes('مخدة') || n.includes('مخده') || n.includes('واقي') || n.includes('لباد') || n.includes('توب');
        if (isAccessory) discount += (Number(item.price)||0) * (Number(item.qty)||0) * 0.10;
      });
    }
    discount = Math.round(discount);
    return { subtotal, discount, total: Math.max(0, subtotal - discount) };
  }
  function cartTotal() { return cartPricing().total; }

  function updateCartBadge() {
    const badge = $('cartCount');
    if (!badge) return;
    const count = cartCount();
    badge.textContent = String(count);
    badge.classList.toggle('has-items', count > 0);
  }

  function addToCart(product, size, priceOverride) {
    const variants = normalizeSizeVariants(product);
    const chosen = variants.find(v => v.label === (size || ''));
    if (chosen && isVariantOut(chosen)) { showToast('هذا المقاس غير متاح حالياً'); return; }
    const finalPrice = (priceOverride !== undefined && priceOverride !== null && priceOverride !== '')
      ? (Number(priceOverride) || 0)
      : (Number(product.price) || 0);
    const key = product.id + '::' + (size || '') + '::' + finalPrice;
    const existing = cart.find((i) => i.key === key);
    if (existing) {
      if (chosen && chosen.qty !== null && existing.qty >= chosen.qty) { showToast('الكمية المتاحة من هذا المقاس محدودة'); return; }
      existing.qty += 1;
    } else {
      if (chosen && chosen.qty !== null && chosen.qty < 1) { showToast('هذا المقاس غير متاح حالياً'); return; }
      cart.push({
        key,
        id: product.id,
        name: product.name,
        price: finalPrice,
        size: size || '',
        image: product.image || '',
        qty: 1
      });
    }
    saveCart();
    updateCartBadge();
    renderCart();
    openCart();
    showToast('تمت إضافة المنتج إلى السلة');
  }

  function setQty(key, delta) {
    const item = cart.find((i) => i.key === key);
    if (!item) return;
    if (delta > 0) {
      const p = getProductById(item.id);
      const v = p ? normalizeSizeVariants(p).find(x => x.label === (item.size || '')) : null;
      if (v && v.qty !== null && item.qty >= v.qty) { showToast('الكمية المتاحة من هذا المقاس محدودة'); return; }
    }
    item.qty += delta;
    if (item.qty <= 0) cart = cart.filter((i) => i.key !== key);
    saveCart();
    updateCartBadge();
    renderCart();
  }

  function removeItem(key) {
    cart = cart.filter((i) => i.key !== key);
    saveCart();
    updateCartBadge();
    renderCart();
  }

  function renderCartUpsell(){
    const el = $('cartUpsell');
    if(!el) return;
    const ids = new Set(cart.map(i=>i.id));
    const candidates = [];
    cart.forEach(item=>{
      const p = getProductById(item.id); if(!p) return;
      getRelatedProducts(p,2).forEach(r=>{ if(!ids.has(r.id) && !candidates.find(x=>x.id===r.id)) candidates.push(r); });
    });
    if(!candidates.length){ el.innerHTML=''; el.style.display='none'; return; }
    const r=candidates[0];
    el.style.display='';
    el.innerHTML = '<div class="cart-bundle-note"><strong>يتناسب مع طلبك:</strong> '+esc(r.name)+' — '+(r.hasVariants?'يبدأ من ':'')+formatPrice(r.minPrice)+' '+esc(CONFIG.currency||'ج.م')+' <button type="button" class="btn btn-light upsell-add" data-upsell-add="'+esc(r.id)+'" style="margin-inline-start:8px;padding:6px 10px">أضف</button></div>';
    el.querySelectorAll('[data-upsell-add]').forEach(btn=>{
      btn.addEventListener('click', function(){ const rp=getProductById(btn.getAttribute('data-upsell-add')); if(!rp) return; const v=normalizeSizeVariants(rp); const pick=v.find(x=>!isVariantOut(x))||v[0]; addToCart(rp, pick?pick.label:'', pick?pick.price:(Number(rp.price)||0)); });
    });
  }
  function renderCart() {
    const wrap = $('cartItems');
    const totalEl = $('cartTotal');
    if (!wrap) return;

    if (!cart.length) {
      wrap.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty-icon" aria-hidden="true">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8z"/></svg>
          </div>
          <p class="cart-empty-title">سلتك فارغة</p>
          <p class="cart-empty-text">أضف المرتبة المناسبة لك وابدأ طلبك بسهولة.</p>
          <a href="#mattresses" class="btn btn-outline" id="emptyCartShop">تصفح المراتب</a>
        </div>`;
      const emptyShop = $('emptyCartShop');
      if (emptyShop) emptyShop.addEventListener('click', () => closeCart());
    } else {
      wrap.innerHTML = cart.map((item) => `
        <div class="cart-item">
          <div class="cart-item-media">
            ${item.image ? `<img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy">` : ''}
          </div>
          <div class="cart-item-body">
            <div class="cart-item-top">
              <div>
                <p class="cart-item-name">${esc(item.name)}</p>
                ${item.size ? `<p class="cart-item-size">المقاس: ${esc(item.size)}</p>` : ''}
              </div>
              <button class="cart-item-remove" data-remove="${esc(item.key)}" aria-label="حذف ${esc(item.name)}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 6l12 12M18 6 6 18"/></svg>
              </button>
            </div>
            <div class="cart-item-bottom">
              <div class="qty-control">
                <button class="qty-btn" data-qty="${esc(item.key)}" data-delta="-1" aria-label="تقليل الكمية">−</button>
                <span class="qty-val">${item.qty}</span>
                <button class="qty-btn" data-qty="${esc(item.key)}" data-delta="1" aria-label="زيادة الكمية">+</button>
              </div>
              <span class="cart-item-price">${money(item.price * item.qty)}</span>
            </div>
          </div>
        </div>`).join('');

      $$('.qty-btn', wrap).forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-qty');
          const delta = Number(btn.getAttribute('data-delta'));
          setQty(key, delta);
        });
      });
      $$('.cart-item-remove', wrap).forEach((btn) => {
        btn.addEventListener('click', () => removeItem(btn.getAttribute('data-remove')));
      });
    }

    const pr = cartPricing();
    if (totalEl) totalEl.textContent = money(pr.total);
    const discEl = $('cartDiscountRow');
    if (discEl) { discEl.style.display = pr.discount>0 ? '' : 'none'; const v=$('cartDiscountValue'); if(v) v.textContent = '- ' + money(pr.discount); }
    const cd = $('checkoutDiscountRow');
    if (cd) { cd.style.display = pr.discount>0 ? '' : 'none'; const v=$('checkoutDiscountValue'); if(v) v.textContent='- '+money(pr.discount); }
    renderCartUpsell();
    syncCheckoutSummary();
  }

  // -----------------------------
  // Cart drawer open/close
  // -----------------------------
  const cartOverlay = $('cartOverlay');
  const cartTrigger = $('cartTrigger');
  const cartClose = $('cartClose');
  const cartContinue = $('cartContinue');

  function openCart() {
    if (!cartOverlay) return;
    cartOverlay.classList.add('open');
    cartOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }
  function closeCart() {
    if (!cartOverlay) return;
    cartOverlay.classList.remove('open');
    cartOverlay.setAttribute('aria-hidden', 'true');
    if (!checkoutOverlay || !checkoutOverlay.classList.contains('open')) {
      document.body.classList.remove('modal-open');
    }
  }

  if (cartTrigger) cartTrigger.addEventListener('click', openCart);
  if (cartClose) cartClose.addEventListener('click', closeCart);
  if (cartContinue) cartContinue.addEventListener('click', closeCart);
  if (cartOverlay) {
    cartOverlay.addEventListener('click', (e) => {
      if (e.target === cartOverlay) closeCart();
    });
  }

  // -----------------------------
  // Checkout
  // -----------------------------
  const checkoutOverlay = $('checkoutOverlay');
  const checkoutBtn = $('checkoutBtn');
  const checkoutClose = $('checkoutClose');
  const checkoutForm = $('checkoutForm');
  const checkoutNote = $('checkoutNote');

  function openCheckout() {
    if (!cart.length) {
      showToast('أضف منتجًا إلى السلة أولاً');
      openCart();
      return;
    }
    syncCheckoutSummary();
    const successCard = $('orderSuccessCard'); if (successCard) successCard.hidden = true;
    if (checkoutOverlay) {
      checkoutOverlay.classList.add('open');
      checkoutOverlay.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
    }
    closeCart();
    // keep modal-open
    document.body.classList.add('modal-open');
  }
  function closeCheckout() {
    if (!checkoutOverlay) return;
    checkoutOverlay.classList.remove('open');
    checkoutOverlay.setAttribute('aria-hidden', 'true');
    if (!cartOverlay || !cartOverlay.classList.contains('open')) {
      document.body.classList.remove('modal-open');
    }
  }

  function syncCheckoutSummary() {
    const wrap = $('checkoutSummaryItems');
    const totalEl = $('checkoutSummaryTotal');
    if (wrap) {
      if (!cart.length) {
        wrap.innerHTML = '<p class="checkout-empty">السلة فارغة.</p>';
      } else {
        wrap.innerHTML = cart.map((item) => `
          <div class="checkout-summary-item">
            <span class="checkout-summary-name">${esc(item.name)}${item.size ? ` <small>(${esc(item.size)})</small>` : ''} × ${item.qty}</span>
            <span class="checkout-summary-price">${money(item.price * item.qty)}</span>
          </div>`).join('');
      }
    }
    const pr = cartPricing();
    if (totalEl) totalEl.textContent = money(pr.total);
    const cd = $('checkoutDiscountRow');
    if (cd) { cd.style.display = pr.discount>0 ? '' : 'none'; const v=$('checkoutDiscountValue'); if(v) v.textContent='- '+money(pr.discount); }
  }

  if (checkoutBtn) checkoutBtn.addEventListener('click', openCheckout);
  if (checkoutClose) checkoutClose.addEventListener('click', closeCheckout);
  if (checkoutOverlay) {
    checkoutOverlay.addEventListener('click', (e) => {
      if (e.target === checkoutOverlay) closeCheckout();
    });
  }

  function buildOrderMessage(data) {
    const lines = [];
    lines.push('طلب جديد من موقع ' + (CONFIG.brandName || 'رويال سليب'));
    lines.push('--------------------------');
    lines.push('الاسم: ' + data.fullName);
    lines.push('الهاتف: ' + data.phone);
    lines.push('المحافظة: ' + data.city);
    lines.push('العنوان: ' + data.address);
    if (data.notes) lines.push('ملاحظات: ' + data.notes);
    lines.push('--------------------------');
    lines.push('المنتجات:');
    cart.forEach((item, idx) => {
      lines.push(`${idx + 1}- ${item.name}${item.size ? ' (مقاس: ' + item.size + ')' : ''} x ${item.qty} = ${money(item.price * item.qty)}`);
    });
    lines.push('--------------------------');
    lines.push('الإجمالي: ' + money(cartTotal()));
    lines.push('الدفع: عند الاستلام');
    return lines.join('\n');
  }

  const CUSTOMER_KEY = 'rs_customer_v1';
  function loadSavedCustomer(){
    try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || 'null'); } catch { return null; }
  }
  function saveCustomerDetails(d){
    try { localStorage.setItem(CUSTOMER_KEY, JSON.stringify({fullName:d.fullName, phone:d.phone, email:d.email||'', city:d.city, address:d.address})); } catch {}
  }
  function prefillCheckoutForm(){
    if(!checkoutForm) return;
    const d = loadSavedCustomer(); if(!d) return;
    if(checkoutForm.elements.namedItem('fullName') && !checkoutForm.elements.namedItem('fullName').value) checkoutForm.elements.namedItem('fullName').value = d.fullName || '';
    if(checkoutForm.elements.namedItem('phone') && !checkoutForm.elements.namedItem('phone').value) checkoutForm.elements.namedItem('phone').value = d.phone || '';
    if(checkoutForm.elements.namedItem('email') && !checkoutForm.elements.namedItem('email').value) checkoutForm.elements.namedItem('email').value = d.email || '';
    if(checkoutForm.elements.namedItem('address') && !checkoutForm.elements.namedItem('address').value) checkoutForm.elements.namedItem('address').value = d.address || '';
    const city = checkoutForm.elements.namedItem('city');
    if(city && !city.value && d.city){
      const has = Array.from(city.options||[]).some(function(o){ return o.value===d.city || o.textContent===d.city; });
      if(!has){ const opt = document.createElement('option'); opt.value=d.city; opt.textContent=d.city; city.appendChild(opt); }
      city.value = d.city;
    }
  }
  function estimateShipping(city){
    const c = String(city||'').trim();
    if(!c) return null;
    const cairoGiza = ['القاهرة','الجيزة'];
    const near = ['القليوبية','الإسكندرية','الشرقية','الدقهلية','المنوفية','الغربية','البحيرة','الفيوم','بني سويف','الإسماعيلية','السويس'];
    if(cairoGiza.indexOf(c) > -1) return {label:'القاهرة والجيزة', fee: 150};
    if(near.indexOf(c) > -1) return {label:'محافظات قريبة', fee: 250};
    return {label:'محافظات أخرى', fee: 350};
  }
  function updateShippingHint(){
    const el = document.getElementById('checkoutShippingHint');
    if(!el || !checkoutForm) return;
    const city = (checkoutForm.elements.namedItem('city')||{}).value || '';
    const est = estimateShipping(city);
    if(!est){ el.textContent = 'الشحن يتم حسب المحافظة ويتم تأكيده معك قبل التنفيذ.'; return; }
    el.textContent = 'شحن تقديري لـ ' + est.label + ': ' + formatPrice(est.fee) + ' ' + (CONFIG.currency||'ج.م') + ' (يتم التأكيد نهائياً هاتفياً).';
  }

  function newUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    const b = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(b) : b.forEach((_, i) => { b[i] = Math.floor(Math.random() * 256); });
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
  }

    async function submitOrder(data) {
    if (!supabase) return { ok: false, reason: 'no-supabase' };
    const orderId = newUuid();
    const trackingToken = newUuid().replace(/-/g, '');
    const items = cart.map(item => ({
        id: item.id,
        name: item.name,
        size: item.size || '',
        price: item.price,
        qty: item.qty,
        image: item.image || ''
      }));
    const payload = {
      id: orderId,
      tracking_token: trackingToken,
      customer_email: data.email || '',
      customer_name: data.fullName,
      phone: data.phone,
      city: data.city,
      address: data.address,
      notes: data.notes || '',
      items,
      total: cartTotal(),
      status: 'new'
    };
    // Prefer atomic RPC (stock decrement) if upgrade-3 is installed
    let error = null;
    const rpcRes = await supabase.rpc('place_order', {
      p_id: orderId,
      p_tracking_token: trackingToken,
      p_customer_name: data.fullName,
      p_phone: data.phone,
      p_customer_email: data.email || '',
      p_city: data.city,
      p_address: data.address,
      p_notes: data.notes || '',
      p_items: items,
      p_total: cartTotal()
    });
    error = rpcRes.error;
    if (error && /place_order|schema cache|Could not find the function/i.test(error.message || '')) {
      const ins = await supabase.from('orders').insert(payload);
      error = ins.error;
    }
    if (error) return { ok: false, reason: 'insert-error', error };
    return { ok: true, order: { id: orderId, token: trackingToken } };
  }

  if (checkoutForm) {
    const cityField = checkoutForm.elements.namedItem('city');
    if (cityField) cityField.addEventListener('change', updateShippingHint);
    const ORDER_COOLDOWN_MS = 30000;
    const LAST_ORDER_KEY = 'rs_last_order_ts';
    checkoutForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!cart.length) { showToast('السلة فارغة'); return; }

      const fd = new FormData(checkoutForm);
      const honey = String(fd.get('company_website') || '').trim();
      if (honey) { checkoutNote.textContent = 'تم استلام الطلب.'; checkoutNote.className = 'form-note success'; checkoutForm.reset(); return; }
      const data = {
        fullName: String(fd.get('fullName') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        city: String(fd.get('city') || '').trim(),
        address: String(fd.get('address') || '').trim(),
        notes: String(fd.get('notes') || '').trim()
      };
      if (data.city === 'other') data.city = 'محافظة أخرى';

      const errors = [];
      if (data.fullName.length < 2) errors.push('الاسم');
      if (data.phone.replace(/\D/g, '').length < 8) errors.push('رقم الهاتف');
      if (!data.city) errors.push('المحافظة');
      if (data.address.length < 5) errors.push('العنوان');

      if (errors.length) {
        checkoutNote.textContent = 'من فضلك أكمل: ' + errors.join('، ');
        checkoutNote.className = 'form-note error';
        return;
      }

      try {
        const last = Number(localStorage.getItem(LAST_ORDER_KEY) || 0);
        if (last && Date.now() - last < ORDER_COOLDOWN_MS) {
          checkoutNote.textContent = 'تم إرسال طلب منذ لحظات. انتظر قليلاً قبل إرسال طلب آخر.';
          checkoutNote.className = 'form-note error';
          return;
        }
      } catch {}

      checkoutNote.textContent = 'جاري إرسال الطلب...';
      checkoutNote.className = 'form-note';
      const submitBtn = checkoutForm.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      const result = await submitOrder(data);
      if (result.ok) {
        try { localStorage.setItem(LAST_ORDER_KEY, String(Date.now())); } catch {}
        saveCustomerDetails(data);
        const rawId = result.order && result.order.id ? String(result.order.id) : '';
        const orderId = orderCode(rawId);
        checkoutNote.textContent = 'سنتواصل معك لتأكيد التفاصيل. يمكنك متابعة الطلب في أي وقت باستخدام رقم الطلب.';
        checkoutNote.className = 'form-note success';
        const successCard = $('orderSuccessCard');
        if (successCard) {
          const codeEl = $('successOrderCode');
          if (codeEl) codeEl.textContent = orderId || '—';
          const waBtn = $('successWhatsappBtn');
          if (waBtn) waBtn.href = whatsappInquiryLink('استفسار عن الطلب رقم ' + (orderId || rawId));
          successCard.hidden = false;
        }
        const placedToken = (result.order && result.order.token) || '';
        rememberPlacedOrder({ id: rawId || newUuid(), token: placedToken, phone: data.phone, total: cartTotal(), name: data.fullName, createdAt: new Date().toISOString(), status: 'new' });
        const trackLinkBtn = $('successTrackLinkBtn');
        if (trackLinkBtn) {
          trackLinkBtn.hidden = !placedToken;
          trackLinkBtn.href = placedToken ? (location.href.split('?')[0].split('#')[0] + '?track=' + encodeURIComponent(placedToken)) : '#';
        }
        cart = [];
        saveCart();
        renderCart();
        checkoutForm.reset();
        prefillCheckoutForm();
        showToast(orderId ? ('تم إرسال الطلب #' + orderId) : 'تم إرسال الطلب بنجاح');
      } else if (result.reason === 'no-supabase') {
        checkoutNote.textContent = 'النظام غير متصل حالياً. تواصل معنا هاتفياً لإتمام الطلب.';
        checkoutNote.className = 'form-note error';
      } else {
        console.error('Order submit error:', result.error);
        const msg = String(result.error?.message || '');
        if (/insufficient_stock/.test(msg)) checkoutNote.textContent = 'الكمية المتاحة من أحد المقاسات نفدت أثناء تأكيد الطلب. حدّث السلة وحاول مرة أخرى.';
        else if (/product_out_of_stock|product_unavailable/.test(msg)) checkoutNote.textContent = 'أحد المنتجات لم يعد متاحاً. حدّث السلة وحاول مرة أخرى.';
        else checkoutNote.textContent = 'حدث خطأ أثناء إرسال الطلب. حاول مرة أخرى.';
        checkoutNote.className = 'form-note error';
      }

      if (submitBtn) submitBtn.disabled = false;
    });
  }
  // -----------------------------
  // Inquiry form (WhatsApp - inquiries only)
  // -----------------------------
  const inquiryForm = $('inquiryForm');
  const inquiryNote = $('inquiryNote');

  if (inquiryForm) {
    inquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = (inquiryForm.elements.namedItem('name').value || '').trim();
      const phone = (inquiryForm.elements.namedItem('phone').value || '').trim();
      const interest = (inquiryForm.elements.namedItem('interest').value || '').trim();

      if (!name || !phone) {
        inquiryNote.textContent = 'من فضلك اكتب الاسم ورقم الهاتف حتى نتمكن من التواصل معك.';
        inquiryNote.className = 'form-note error';
        return;
      }
      const phoneClean = phone.replace(/\s+/g, '');
      if (!/^[0-9+\-]{8,15}$/.test(phoneClean)) {
        inquiryNote.textContent = 'من فضلك أدخل رقم هاتف صحيح.';
        inquiryNote.className = 'form-note error';
        return;
      }

      const message =
        'مرحبًا ' + (CONFIG.brandName || 'رويال سليب') + '،\n' +
        'لدي استفسار.\n\n' +
        'الاسم: ' + name + '\n' +
        'رقم الهاتف: ' + phoneClean + '\n' +
        'الاستفسار عن: ' + interest;

      const waDigits = (CONFIG.whatsappInquiry || '').replace(/[^\d]/g, '');
      const waUrl = 'https://wa.me/' + waDigits + '?text=' + encodeURIComponent(message);

      inquiryNote.textContent = 'جارٍ فتح واتساب لإرسال استفسارك...';
      inquiryNote.className = 'form-note success';
      window.open(waUrl, '_blank', 'noopener');

      setTimeout(() => {
        inquiryForm.reset();
        inquiryNote.textContent = 'تم تجهيز رسالتك. إذا لم يفتح واتساب، يمكنك الاتصال بنا مباشرة.';
        inquiryNote.className = 'form-note success';
      }, 600);
    });
  }

  // -----------------------------
  // Global escape / overlay behaviors
  // -----------------------------
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (checkoutOverlay && checkoutOverlay.classList.contains('open')) { closeCheckout(); return; }
      if (cartOverlay && cartOverlay.classList.contains('open')) { closeCart(); return; }
    }
  });


  // -----------------------------
  // Lightbox / Product modal / Global UI
  // -----------------------------
  let lightboxItems = [];
  let lightboxIndex = 0;
  let lightboxTitle = '';

  function openLightbox(items, index, title) {
    lightboxItems = Array.isArray(items) ? items.filter(function(x){return x && x.url;}) : [];
    lightboxIndex = Math.max(0, Math.min(index||0, Math.max(0, lightboxItems.length-1)));
    lightboxTitle = title || '';
    const lb = $('lightbox'); if (!lb) return;
    renderLightbox(lightboxTitle);
    lb.classList.add('open');
    lb.setAttribute('aria-hidden','false');
    document.body.classList.add('modal-open');
  }
  function closeLightbox() {
    const lb=$('lightbox'); if(!lb) return;
    const v = lb.querySelector('video'); if(v){ try{v.pause();}catch(e){} }
    lb.classList.remove('open'); lb.setAttribute('aria-hidden','true');
    if(!document.querySelector('.product-modal.open') && !(cartOverlay&&cartOverlay.classList.contains('open')) && !(checkoutOverlay&&checkoutOverlay.classList.contains('open'))) document.body.classList.remove('modal-open');
  }
  function renderLightbox(title){
    const media = $('lightboxMedia'); const cap=$('lightboxCaption');
    const item = lightboxItems[lightboxIndex];
    if(!media||!item) return;
    media.innerHTML = item.type==='video'
      ? (videoEmbedInfo(item.url)
        ? '<iframe class="video-embed" src="'+esc(videoEmbedInfo(item.url).embed)+'" title="فيديو المنتج" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>'
        : '<video src="'+esc(item.url)+'" controls autoplay playsinline></video>')
      : '<img src="'+esc(item.url)+'" alt="'+esc(title||'صورة المنتج')+'">';
    if(cap) cap.textContent = (title?title+' - ':'') + (lightboxIndex+1) + ' / ' + lightboxItems.length;
  }
  function stepLightbox(dir){
    if(!lightboxItems.length) return;
    lightboxIndex = (lightboxIndex + dir + lightboxItems.length) % lightboxItems.length;
    renderLightbox(lightboxTitle);
  }

  function openProductModal(productId){
    const p = PRODUCTS.find(function(x){return x.id===productId;});
    if(!p) return;
    const modal = $('productModal'); const media = $('productModalMedia'); const body=$('productModalBody');
    if(!modal||!media||!body) return;
    const gallery = (Array.isArray(p.gallery) && p.gallery.length ? p.gallery : (p.image ? [{type:'image',url:p.image}] : [])).filter(function(x){return x&&x.url;});
    const slides = gallery.length ? gallery : [{type:'image',url:p.image||''}];
    const isVideoFirst = slides[0] && slides[0].type === 'video';
    const slidesHtml = slides.map(function(m,i){
      const inner = m.type==='video'
        ? videoSlideHtml(m.url, (slides.find(function(x){return x.type==='image';})||{}).url||p.image||'', p.id, i)
        : '<img src="'+esc(m.url)+'" alt="'+esc(p.name)+'" loading="'+(i===0?'eager':'lazy')+'" decoding="async" data-lightbox-trigger="'+esc(p.id)+'" data-slide-index="'+i+'">';
      return '<div class="media-slide'+(m.type==='video'?' is-video-slide':'')+(i===0?' is-active':'')+'" data-slide="'+i+'">'+inner+'</div>';
    }).join('');
    const dotsHtml = slides.length>1 ? '<div class="media-dots">'+slides.map(function(m,i){return '<button type="button" class="media-dot'+(i===0?' is-active':'')+'" data-media-dot="'+i+'" aria-label="'+(i+1)+'"></button>';}).join('')+'</div>' : '';
    const navHtml = slides.length>1 ? '<button type="button" class="media-nav prev" data-media-nav="-1" aria-label="السابق">&#10094;</button><button type="button" class="media-nav next" data-media-nav="1" aria-label="التالي">&#10095;</button>' : '';
    media.classList.toggle('video-active', !!isVideoFirst);
    const modalGrid = modal.querySelector('.product-modal-grid');
    if (modalGrid) modalGrid.classList.toggle('has-video', slides.some(function(m){return m.type==='video';}));
    media.innerHTML = '<div class="product-media product-media-slider'+(isVideoFirst?' video-active':'')+'" data-media-slider data-active="0"><div class="media-slides">'+slidesHtml+'</div>'+navHtml+dotsHtml+'</div>';

    const variants = normalizeSizeVariants(p);
    const hasVariants = variants.length>0;
    const displayPrice = hasVariants ? productMinPrice(p, variants) : (Number(p.price)||0);
    const out = String(p.stockStatus||'in_stock')==='out_of_stock' || allVariantsOut(p);
    const sizeButtons = variants.map(function(v){ const vOut=isVariantOut(v); return '<button type="button" class="size-btn'+(vOut?' is-unavailable':'')+'" data-size-for="'+esc(p.id)+'" data-size-value="'+esc(v.label)+'" data-size-price="'+esc(String(v.price))+'" data-size-old-price="'+esc(v.oldPrice!=null?String(v.oldPrice):'')+'" aria-pressed="false"'+(vOut?' disabled aria-disabled="true"':'')+'>'+esc(v.label)+sizeQtyLabel(v)+'</button>'; }).join('');
    const sizeSelect = hasVariants ? '<div class="product-size" data-size-group="'+esc(p.id)+'"><div class="size-options" role="radiogroup" aria-label="اختر المقاس">'+sizeButtons+'</div></div>' : '';
    body.innerHTML = ''
      + '<p class="product-category">'+esc(p.categoryLabel||'')+'</p>'
      + '<h2 class="product-name">'+esc(p.name)+'</h2>'
      + (out?'<div class="stock-badge out">غير متاح حالياً</div>':'')
      + '<p class="product-tagline" style="white-space:pre-line">'+esc(p.tagline||'')+'</p>'
      + '<div class="product-meta" style="margin:14px 0"><span class="product-price" id="price-'+esc(p.id)+'-modal"><span class="price-prefix">'+(hasVariants?'يبدأ من':'السعر')+'</span> <strong class="price-amount">'+formatPrice(displayPrice)+'</strong> <span class="price-currency">'+esc(CONFIG.currency||'ج.م')+'</span></span></div>'
      + '<div class="product-actions">'+sizeSelect
      + '<button type="button" class="btn btn-primary product-add" data-add="'+esc(p.id)+'" '+(out?'disabled':'')+'><span>'+(out?'غير متوفر حالياً':'أضف للسلة')+'</span></button>'
      + '<button type="button" class="btn btn-light" id="modalCompareBtn">'+(inCompare(p.id)?'ضمن المقارنة':'أضف للمقارنة')+'</button>'
      + '</div>'
      + (function(){ const rel=getRelatedProducts(p,3); if(!rel.length) return ''; return '<div class="upsell-box"><h4 class="upsell-title">يتناسب معاه</h4><div class="upsell-list">'+rel.map(function(r){ return '<div class="upsell-item"><div class="upsell-item-main"><img src="'+esc(r.image||'')+'" alt="'+esc(r.name||'')+'" loading="lazy" decoding="async"><div><div class="upsell-item-name">'+esc(r.name||'')+'</div><div class="upsell-item-price">'+(r.hasVariants?'يبدأ من ':'')+formatPrice(r.minPrice)+' '+esc(CONFIG.currency||'ج.م')+'</div></div></div><button type="button" class="btn btn-primary upsell-add" data-upsell-add="'+esc(r.id)+'">إضافة سريعة</button></div>'; }).join('')+'</div><div class="bundle-note">عند طلب مرتبة مع أي ملحق، يُخصم 10% تلقائياً من الملحقات في السلة.</div></div>'; })()
      + renderReviewsBlock(p);

    modal.classList.add('open');
    modal.setAttribute('aria-hidden','false');
    modal.setAttribute('data-product-id', p.id);
    document.body.classList.add('modal-open');
    bindProductActionsWithin(modal);
  }
  function closeProductModal(){
    const modal=$('productModal'); if(!modal) return;
    modal.querySelectorAll('video').forEach(function(v){try{v.pause();}catch(e){}});
    modal.classList.remove('open'); modal.setAttribute('aria-hidden','true');
    if(!document.querySelector('.lightbox.open') && !(cartOverlay&&cartOverlay.classList.contains('open')) && !(checkoutOverlay&&checkoutOverlay.classList.contains('open'))) document.body.classList.remove('modal-open');
  }

  function bindProductActionsWithin(root){
    const reviewForm = root.querySelector('.review-form');
    if (reviewForm && !reviewForm._bound) {
      reviewForm._bound = true;
      reviewForm.addEventListener('submit', (e) => { e.preventDefault(); submitReview(reviewForm); });
    }
    const compareBtn = root.querySelector('#modalCompareBtn');
    if (compareBtn && !compareBtn._bound) {
      compareBtn._bound = true;
      compareBtn.addEventListener('click', function(){
        const modal = $('productModal');
        const pid = modal ? (modal.getAttribute('data-product-id')||'') : '';
        const id = pid || compareBtn.getAttribute('data-id') || '';
        // fallback: infer from add button
        const add = root.querySelector('[data-add]');
        const realId = id || (add ? add.getAttribute('data-add') : '');
        if(!realId) return;
        toggleCompare(realId);
        compareBtn.textContent = inCompare(realId)?'ضمن المقارنة':'أضف للمقارنة';
      });
    }
    root.querySelectorAll('[data-upsell-add]').forEach(function(btn){
      if(btn._bound) return; btn._bound=true;
      btn.addEventListener('click', function(){
        const rp = getProductById(btn.getAttribute('data-upsell-add'));
        if(!rp) return;
        const v = normalizeSizeVariants(rp); const pick = v.find(x=>!isVariantOut(x)) || v[0];
        addToCart(rp, pick ? pick.label : '', pick ? pick.price : (Number(rp.price)||0));
      });
    });
    $$('.product-media-slider', root).forEach(function(slider){
      if(slider._bound) return; slider._bound=true;
      slider.addEventListener('click', function(e){
        const nav=e.target.closest('[data-media-nav]');
        const dot=e.target.closest('[data-media-dot]');
        const play=e.target.closest('[data-video-play]');
        const img=e.target.closest('[data-lightbox-trigger]');
        if(play){ startSlideVideo(play); return; }
        if(img){
          const cardId = img.getAttribute('data-lightbox-trigger');
          const p = PRODUCTS.find(function(x){return x.id===cardId;});
          const items = (p && Array.isArray(p.gallery) && p.gallery.length ? p.gallery : (p? [{type:'image',url:p.image}] : [])).filter(function(x){return x&&x.url;});
          openLightbox(items.length?items:[{type:'image',url:img.getAttribute('src')}], Number(img.getAttribute('data-slide-index')||0), p?p.name:'');
          return;
        }
        if(!nav && !dot) return;
        e.preventDefault();
        const slides = slider.querySelectorAll('.media-slide');
        const active = Number(slider.getAttribute('data-active')||0);
        if(dot){ setActiveSlide(slider, Number(dot.getAttribute('data-media-dot')||0)); return; }
        setActiveSlide(slider, active + Number(nav.getAttribute('data-media-nav')||1));
      });
    });
    $$('.size-btn[data-size-for]', root).forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.preventDefault();
        const id = btn.getAttribute('data-size-for'); if(!id) return;
        $$('.size-btn[data-size-for="'+cssEscape(id)+'"]', root).forEach(function(b){ const on=b===btn; b.classList.toggle('is-selected',on); b.setAttribute('aria-pressed', on?'true':'false'); });
        updateProductPriceDisplay(id, root);
      });
    });
    $$('.product-add', root).forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.preventDefault();
        const id = btn.getAttribute('data-add');
        const product = PRODUCTS.find(function(p){return p.id===id;});
        if(!product) return;
        if(String(product.stockStatus||'in_stock')==='out_of_stock'){ showToast('هذا المنتج غير متاح حالياً'); return; }
        const variants = normalizeSizeVariants(product);
        let size = (function(){ const a=root.querySelector('.size-btn[data-size-for="'+cssEscape(id)+'"].is-selected'); return a?(a.getAttribute('data-size-value')||''):''; })();
        if(variants.length && !size){ showToast('من فضلك اختر المقاس أولاً'); return; }
        const active = root.querySelector('.size-btn[data-size-for="'+cssEscape(id)+'"].is-selected');
        const selectedPrice = active ? Number(active.getAttribute('data-size-price')) : null;
        addToCart(product, size, (selectedPrice!=null && !Number.isNaN(selectedPrice)) ? selectedPrice : (Number(product.price)||0));
        closeProductModal();
      });
    });
  }

  function bindGlobalUi(){
    const wa = $('floatWhatsapp'); if(wa) wa.href = 'https://wa.me/' + ((CONFIG.whatsappInquiry||'').replace(/[^\d]/g,''));
    const call = $('floatCall'); if(call) call.href = 'tel:' + String(CONFIG.phoneTel||'').replace(/\s+/g,'');

    const lb = $('lightbox');
    if(lb && !lb._bound){
      lb._bound=true;
      $('lightboxClose')?.addEventListener('click', closeLightbox);
      $('lightboxPrev')?.addEventListener('click', function(){ stepLightbox(1); });
      $('lightboxNext')?.addEventListener('click', function(){ stepLightbox(-1); });
      lb.addEventListener('click', function(e){ if(e.target===lb) closeLightbox(); });
    }
    const pm = $('productModal');
    if(pm && !pm._bound){
      pm._bound=true;
      $('productModalClose')?.addEventListener('click', closeProductModal);
      pm.addEventListener('click', function(e){ if(e.target===pm) closeProductModal(); });
    }

    if(productsGrid && !productsGrid._uiBound){
      productsGrid._uiBound=true;
      productsGrid.addEventListener('click', function(e){
        const openBtn = e.target.closest('[data-open-product]');
        const play = e.target.closest('[data-video-play]');
        const img = e.target.closest('[data-lightbox-trigger]');
        if(play){ startSlideVideo(play); return; }
        if(img && !e.target.closest('[data-media-nav]') && !e.target.closest('[data-media-dot]')){
          const cardId = img.getAttribute('data-lightbox-trigger');
          const p = PRODUCTS.find(function(x){return x.id===cardId;});
          const items = (p && Array.isArray(p.gallery) && p.gallery.length ? p.gallery : (p?[{type:'image',url:p.image}]:[])).filter(function(x){return x&&x.url;});
          openLightbox(items.length?items:[{type:'image',url:img.getAttribute('src')}], Number(img.getAttribute('data-slide-index')||0), p?p.name:'');
          return;
        }
        if(openBtn){ openProductModal(openBtn.getAttribute('data-open-product')); return; }
        const cmpBtn = e.target.closest('[data-compare-id]');
        if(cmpBtn){ toggleCompare(cmpBtn.getAttribute('data-compare-id')); }
      });
    }

    // Compare bar / modal
    $('compareClearBtn')?.addEventListener('click', clearCompare);
    $('compareOpenBtn')?.addEventListener('click', openCompare);
    $('compareClose')?.addEventListener('click', closeCompare);
    $('compareOverlay')?.addEventListener('click', closeCompare);

    // Order tracking modal
    const trackTrigger = $('trackTrigger'); if (trackTrigger) trackTrigger.addEventListener('click', () => openTrack());
    const footerTrack = $('footerTrackLink');
    if (footerTrack) footerTrack.addEventListener('click', (e) => { e.preventDefault(); openTrack(); });
    const trackClose = $('trackClose'); if (trackClose) trackClose.addEventListener('click', closeTrack);
    if (trackOverlay) trackOverlay.addEventListener('click', (e) => { if (e.target === trackOverlay) closeTrack(); });
    const trackForm = $('trackForm');
    if (trackForm) trackForm.addEventListener('submit', (e) => { e.preventDefault(); runTrack(); });
    const refreshSaved = $('refreshMyOrdersBtn');
    if (refreshSaved) refreshSaved.addEventListener('click', () => refreshMyOrders(true));
    const copyOrderBtn = $('copyOrderCodeBtn');
    if (copyOrderBtn) copyOrderBtn.addEventListener('click', async () => {
      const ok = await copyText(($('successOrderCode') || {}).textContent || '');
      showToast(ok ? 'تم نسخ رقم الطلب' : 'تعذر النسخ، انسخ الرقم يدوياً');
    });
    const successTrack = $('successTrackBtn');
    if (successTrack) successTrack.addEventListener('click', () => {
      const code = ($('successOrderCode') || {}).textContent || '';
      const phone = (checkoutForm && checkoutForm.elements.namedItem('phone')) ? checkoutForm.elements.namedItem('phone').value : '';
      const latest = myOrders[0];
      closeCheckout();
      openTrack((latest && latest.token) || code, (latest && latest.token) ? '' : phone);
    });
    const successTrackLink = $('successTrackLinkBtn');
    if (successTrackLink) successTrackLink.addEventListener('click', async (e) => {
      e.preventDefault();
      const ok = await copyText(successTrackLink.href);
      showToast(ok ? 'تم نسخ رابط التتبع' : 'تعذر النسخ، افتح الرابط من الشريط');
    });

    // Wishlist modal
    const wlTrigger = $('wishlistTrigger'); if (wlTrigger) wlTrigger.addEventListener('click', openWishlist);
    const footerWl = $('footerWishlistLink');
    if (footerWl) footerWl.addEventListener('click', (e) => { e.preventDefault(); openWishlist(); });
    const wlClose = $('wishlistClose'); if (wlClose) wlClose.addEventListener('click', closeWishlist);
    if (wishlistOverlay) wishlistOverlay.addEventListener('click', (e) => { if (e.target === wishlistOverlay) closeWishlist(); });
    updateWishlistCount();

    document.addEventListener('keydown', function(e){
      if(e.key==='Escape'){ closeLightbox(); closeProductModal(); closeCompare(); closeTrack(); closeWishlist(); }
      if($('lightbox') && $('lightbox').classList.contains('open')){
        if(e.key==='ArrowRight') stepLightbox(1);
        if(e.key==='ArrowLeft') stepLightbox(-1);
      }
    });
  }
  // -----------------------------
  // Init
  // -----------------------------
  function renderSkeleton() {
    if (!productsGrid) return;
    productsGrid.innerHTML = Array.from({length:4}).map(function(){
      return '<div class="skeleton-card" aria-hidden="true">'
        + '<div class="skeleton-box skeleton-media"></div>'
        + '<div class="skeleton-body">'
        + '<div class="skeleton-line w40"></div>'
        + '<div class="skeleton-line w70 h20"></div>'
        + '<div class="skeleton-line w90"></div>'
        + '<div class="skeleton-line w40"></div>'
        + '</div></div>';
    }).join('');
  }

  async function init() {
    try { if (typeof loadCachedData === 'function') loadCachedData(); } catch (e) { console.warn('loadCachedData failed', e); }
    try { hydrateConfig(); } catch (e) { console.warn('hydrateConfig failed', e); }
    try { loadCart(); } catch (e) { console.warn('loadCart failed', e); }
    try { loadCompare(); } catch (e) { console.warn('loadCompare failed', e); }
    try {
      if (!PRODUCTS.length) renderSkeleton(); else renderProducts();
      syncCompareUI();
      updateCartBadge();
      renderCart();
      initReveal(document);
      bindGlobalUi();
    } catch (e) {
      console.error('Initial render failed', e);
      if (productsGrid && !productsGrid.children.length) {
        productsGrid.innerHTML = '<p class="empty-products">حدث خطأ أثناء تحميل الصفحة. <button type="button" class="btn btn-outline" id="retryProducts" style="margin-top:10px;">إعادة المحاولة</button></p>';
        var r0=$('retryProducts'); if(r0) r0.addEventListener('click', function(){ location.reload(); });
      }
    }

    if (supabase) {
      try {
        await Promise.all([loadRemoteSettings(), loadRemoteProducts(), loadApprovedReviews()]);
        hydrateConfig();
        renderProducts();
        syncCompareUI();
        applyProductSchema();
      } catch (e) {
        console.warn('Supabase live load failed, using local/cached data.', e);
        if (!PRODUCTS.length && productsGrid) {
          productsGrid.innerHTML = '<p class="empty-products">تعذر تحميل المنتجات الآن. <button type="button" class="btn btn-outline" id="retryProducts" style="margin-top:10px;">إعادة المحاولة</button></p>';
          var r=$('retryProducts'); if(r) r.addEventListener('click', function(){ location.reload(); });
        }
      }
    } else {
      try { renderProducts(); syncCompareUI(); applyProductSchema(); } catch (e) { console.error('Render failed', e); }
    }
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('track');
      if (code) openTrack(code, params.get('phone') || '');
    } catch (e) { console.warn('Track link param failed', e); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();








