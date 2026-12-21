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
  // Supabase (optional - online mode)
  // -----------------------------
  const sbCfg = window.SUPABASE_CONFIG || {};
  const supabaseReady = !!(window.supabase && window.supabase.createClient &&
    sbCfg.url && sbCfg.anonKey &&
    !String(sbCfg.url).includes('PUT-YOUR') &&
    !String(sbCfg.anonKey).includes('PUT-YOUR'));
  const supabase = supabaseReady ? window.supabase.createClient(sbCfg.url, sbCfg.anonKey) : null;

  function normalizeGallery(row) {
    let g = row.gallery;
    if (typeof g === 'string') { try { g = JSON.parse(g); } catch { g = []; } }
    if (!Array.isArray(g)) g = [];
    const out = [];
    const push = (item) => {
      if (!item) return;
      if (typeof item === 'string') { const url = item.trim(); if (url) out.push({ type: /\.(mp4|webm|ogg)(\?|#|$)/i.test(url) ? 'video' : 'image', url }); return; }
      const url = String(item.url || item.src || '').trim();
      if (!url) return;
      const type = String(item.type || '').toLowerCase() === 'video' || /\.(mp4|webm|ogg)(\?|#|$)/i.test(url) ? 'video' : 'image';
      out.push({ type, url });
    };
    g.forEach(push);
    const main = String(row.image_url || row.image || '').trim();
    if (main && !out.some(x => x.url === main)) out.unshift({ type: 'image', url: main });
    const video = String(row.video_url || '').trim();
    if (video && !out.some(x => x.url === video)) out.push({ type: /\.(mp4|webm|ogg)(\?|#|$)/i.test(video) ? 'video' : 'video', url: video });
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
      stockStatus: row.stock_status || row.stockStatus || 'in_stock'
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
    const fullSelect = baseSelect + ',gallery,video_url,stock_status';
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
    return raw.map((entry) => {
      if (entry && typeof entry === 'object') {
        const label = String(entry.label || entry.size || entry.name || '').trim();
        const price = Number(entry.price ?? entry.value ?? base) || base;
        const oldPrice = (entry.oldPrice !== undefined && entry.oldPrice !== null && entry.oldPrice !== '') ? Number(entry.oldPrice) : null;
        return { label, price, oldPrice };
      }
      const str = String(entry || '').trim();
      if (!str) return null;
      // supports: "100x195=3500", "100x195:3500", "100x195|3500", "100x195 - 3500"
      const m = str.match(/^(.+?)(?:\s*(?:=|:|\||-)\s*)(\d+(?:\.\d+)?)(?:\s*(?:\||,)\s*(\d+(?:\.\d+)?))?\s*$/);
      if (m) {
        return {
          label: m[1].trim(),
          price: Number(m[2]) || base,
          oldPrice: m[3] ? (Number(m[3]) || null) : null
        };
      }
      return { label: str, price: base, oldPrice: baseOld };
    }).filter(v => v && v.label);
  }

  function productMinPrice(p, variants) {
    const list = variants && variants.length ? variants : normalizeSizeVariants(p);
    const prices = list.map(v => Number(v.price) || 0).filter(n => n > 0);
    if (prices.length) return Math.min(...prices);
    return Number(p.price) || 0;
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
    const out = String(p.stockStatus || 'in_stock') === 'out_of_stock';
    const pricePrefix = hasVariants ? 'يبدأ من' : 'السعر';
    const sizeButtons = variants.map(function(v){
      return '<button type="button" class="size-btn" data-size-for="' + esc(p.id) + '" data-size-value="' + esc(v.label) + '" data-size-price="' + esc(String(v.price)) + '" data-size-old-price="' + esc(v.oldPrice != null ? String(v.oldPrice) : '') + '" aria-pressed="false">' + esc(v.label) + '</button>';
    }).join('');
    const sizeSelect = hasVariants
      ? '<div class="product-size" data-size-group="' + esc(p.id) + '"><div class="size-options" role="radiogroup" aria-label="اختر المقاس">' + sizeButtons + '</div></div>'
      : '<div class="product-size product-size-empty"></div>';

    const gallery = (Array.isArray(p.gallery) && p.gallery.length ? p.gallery : (p.image ? [{type:'image', url:p.image}] : [])).filter(function(x){ return x && x.url; });
    const slides = gallery.length ? gallery : [{type:'image', url: p.image || ''}];
    const slidesHtml = slides.map(function(m, i){
      const inner = m.type === 'video'
        ? '<video data-src="' + esc(m.url) + '" controls playsinline preload="none" poster="' + esc((slides.find(function(x){return x.type==='image';})||{}).url || p.image || '') + '"></video><button type="button" class="video-play" data-video-play aria-label="تشغيل الفيديو">▶</button>'
        : '<img src="' + esc(m.url) + '" alt="' + esc(p.name) + ' - ' + (i+1) + '" loading="' + (i===0 ? 'eager' : 'lazy') + '" decoding="async" data-lightbox-trigger="' + esc(p.id) + '" data-slide-index="' + i + '">';
      return '<div class="media-slide' + (i===0 ? ' is-active' : '') + '" data-slide="' + i + '">' + inner + '</div>';
    }).join('');
    const dotsHtml = slides.length > 1 ? '<div class="media-dots">' + slides.map(function(m,i){ return '<button type="button" class="media-dot' + (i===0?' is-active':'') + '" data-media-dot="' + i + '" data-media-for="' + esc(p.id) + '" aria-label="' + (m.type==='video'?'فيديو':'صورة') + ' ' + (i+1) + '"></button>'; }).join('') + '</div>' : '';
    const navHtml = slides.length > 1 ? '<button type="button" class="media-nav prev" data-media-nav="-1" data-media-for="' + esc(p.id) + '" aria-label="السابق">&#10094;</button><button type="button" class="media-nav next" data-media-nav="1" data-media-for="' + esc(p.id) + '" aria-label="التالي">&#10095;</button>' : '';
    const stockBadge = out ? '<div class="stock-badge out">غير متاح حالياً</div>' : '';
    const tag = String(p.tagline || '').trim();
    const longTag = tag.length > 90 || tag.indexOf('\n') !== -1;
    const taglineHtml = !tag ? '<p class="product-tagline"></p>' : ('<div class="product-tagline-wrap' + (longTag ? ' is-collapsed' : '') + '"><p class="product-tagline">' + esc(tag) + '</p>' + (longTag ? '<button type="button" class="tagline-toggle" data-tagline-toggle aria-expanded="false">عرض المزيد</button>' : '') + '</div>');

    return ''
      + '<article class="product-card reveal ' + (out ? 'is-out' : '') + '" data-category="' + esc(p.category || 'all') + '" data-id="' + esc(p.id) + '">'
      +   '<div class="product-media product-media-slider" data-media-slider data-active="0">'
      +     badge
      +     '<div class="media-slides">' + (slidesHtml || '<div class="media-slide is-active"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '"></div>') + '</div>'
      +     navHtml + dotsHtml
      +   '</div>'
      +   '<div class="product-body">'
      +     '<p class="product-category">' + esc(p.categoryLabel || '') + '</p>'
      +     '<h3 class="product-name"><button type="button" class="product-name-btn" data-open-product="' + esc(p.id) + '">' + esc(p.name) + '</button></h3>'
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
      +         '<span>' + (out ? 'غير متاح حالياً' : 'أضف للسلة') + '</span>'
      +         '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8z"/></svg>'
      +       '</button>'
      +       '<button type="button" class="btn btn-outline quick-view-btn" data-open-product="' + esc(p.id) + '">تفاصيل</button>'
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
    // pause videos in inactive slides
    slides.forEach((el, i) => { if (i !== next) { const v = el.querySelector('video'); if (v && !v.paused) try { v.pause(); } catch {} } });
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
      const items = (PRODUCTS||[]).slice(0,20).map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Product',
          name: p.name,
          description: (p.tagline||'').slice(0, 300),
          image: (Array.isArray(p.gallery) ? p.gallery.filter(x=>x&&x.type==='image').map(x=>x.url) : []).concat(p.image?[p.image]:[]).slice(0,5),
          offers: {
            '@type': 'Offer',
            priceCurrency: 'EGP',
            price: String(Number(p.price)||0),
            availability: (p.stockStatus==='out_of_stock') ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock'
          }
        }
      }));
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
  function cartTotal() {
    return cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
  }

  function updateCartBadge() {
    const badge = $('cartCount');
    if (!badge) return;
    const count = cartCount();
    badge.textContent = String(count);
    badge.classList.toggle('has-items', count > 0);
  }

  function addToCart(product, size, priceOverride) {
    const finalPrice = (priceOverride !== undefined && priceOverride !== null && priceOverride !== '')
      ? (Number(priceOverride) || 0)
      : (Number(product.price) || 0);
    const key = product.id + '::' + (size || '') + '::' + finalPrice;
    const existing = cart.find((i) => i.key === key);
    if (existing) {
      existing.qty += 1;
    } else {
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

    if (totalEl) totalEl.textContent = money(cartTotal());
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
    if (totalEl) totalEl.textContent = money(cartTotal());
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
    try { localStorage.setItem(CUSTOMER_KEY, JSON.stringify({fullName:d.fullName, phone:d.phone, city:d.city, address:d.address})); } catch {}
  }
  function prefillCheckoutForm(){
    if(!checkoutForm) return;
    const d = loadSavedCustomer(); if(!d) return;
    if(checkoutForm.elements.namedItem('fullName') && !checkoutForm.elements.namedItem('fullName').value) checkoutForm.elements.namedItem('fullName').value = d.fullName || '';
    if(checkoutForm.elements.namedItem('phone') && !checkoutForm.elements.namedItem('phone').value) checkoutForm.elements.namedItem('phone').value = d.phone || '';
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
    const payload = {
      id: orderId,
      customer_name: data.fullName,
      phone: data.phone,
      city: data.city,
      address: data.address,
      notes: data.notes || '',
      items: cart.map(item => ({
        id: item.id,
        name: item.name,
        size: item.size || '',
        price: item.price,
        qty: item.qty,
        image: item.image || ''
      })),
      total: cartTotal(),
      status: 'new'
    };
    // بدون .select(): الزائر مسموح له بالإضافة فقط وليس القراءة (RLS)
    const { error } = await supabase.from('orders').insert(payload);
    if (error) return { ok: false, reason: 'insert-error', error };
    return { ok: true, order: { id: orderId } };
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
        const orderId = result.order && result.order.id ? String(result.order.id).slice(0,8).toUpperCase() : '';
        checkoutNote.textContent = (orderId ? ('تم استلام طلبك بنجاح. رقم الطلب: ' + orderId + '. ') : 'تم استلام طلبك بنجاح. ') + 'سنتواصل معك لتأكيد التفاصيل.';
        checkoutNote.className = 'form-note success';
        cart = [];
        saveCart();
        renderCart();
        checkoutForm.reset();
        prefillCheckoutForm();
        showToast(orderId ? ('تم إرسال الطلب #' + orderId) : 'تم إرسال الطلب بنجاح');
        setTimeout(() => {
          closeCheckout();
          closeCart();
          checkoutNote.textContent = '';
          checkoutNote.className = 'form-note';
        }, 2200);
      } else if (result.reason === 'no-supabase') {
        checkoutNote.textContent = 'النظام غير متصل حالياً. تواصل معنا هاتفياً لإتمام الطلب.';
        checkoutNote.className = 'form-note error';
      } else {
        console.error('Order submit error:', result.error);
        checkoutNote.textContent = 'حدث خطأ أثناء إرسال الطلب. حاول مرة أخرى.';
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
      ? '<video src="'+esc(item.url)+'" controls autoplay playsinline></video>'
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
    const slidesHtml = slides.map(function(m,i){
      const inner = m.type==='video'
        ? '<video data-src="'+esc(m.url)+'" controls playsinline preload="none" poster="'+esc((slides.find(function(x){return x.type==='image';})||{}).url||p.image||'')+'"></video><button type="button" class="video-play" data-video-play aria-label="تشغيل الفيديو">▶</button>'
        : '<img src="'+esc(m.url)+'" alt="'+esc(p.name)+'" loading="'+(i===0?'eager':'lazy')+'" decoding="async" data-lightbox-trigger="'+esc(p.id)+'" data-slide-index="'+i+'">';
      return '<div class="media-slide'+(i===0?' is-active':'')+'" data-slide="'+i+'">'+inner+'</div>';
    }).join('');
    const dotsHtml = slides.length>1 ? '<div class="media-dots">'+slides.map(function(m,i){return '<button type="button" class="media-dot'+(i===0?' is-active':'')+'" data-media-dot="'+i+'" aria-label="'+(i+1)+'"></button>';}).join('')+'</div>' : '';
    const navHtml = slides.length>1 ? '<button type="button" class="media-nav prev" data-media-nav="-1" aria-label="السابق">&#10094;</button><button type="button" class="media-nav next" data-media-nav="1" aria-label="التالي">&#10095;</button>' : '';
    media.innerHTML = '<div class="product-media product-media-slider" data-media-slider data-active="0"><div class="media-slides">'+slidesHtml+'</div>'+navHtml+dotsHtml+'</div>';

    const variants = normalizeSizeVariants(p);
    const hasVariants = variants.length>0;
    const displayPrice = hasVariants ? productMinPrice(p, variants) : (Number(p.price)||0);
    const out = String(p.stockStatus||'in_stock')==='out_of_stock';
    const sizeButtons = variants.map(function(v){ return '<button type="button" class="size-btn" data-size-for="'+esc(p.id)+'" data-size-value="'+esc(v.label)+'" data-size-price="'+esc(String(v.price))+'" data-size-old-price="'+esc(v.oldPrice!=null?String(v.oldPrice):'')+'" aria-pressed="false">'+esc(v.label)+'</button>'; }).join('');
    const sizeSelect = hasVariants ? '<div class="product-size" data-size-group="'+esc(p.id)+'"><div class="size-options" role="radiogroup" aria-label="اختر المقاس">'+sizeButtons+'</div></div>' : '';
    body.innerHTML = ''
      + '<p class="product-category">'+esc(p.categoryLabel||'')+'</p>'
      + '<h2 class="product-name">'+esc(p.name)+'</h2>'
      + (out?'<div class="stock-badge out">غير متاح حالياً</div>':'')
      + '<p class="product-tagline" style="white-space:pre-line">'+esc(p.tagline||'')+'</p>'
      + '<div class="product-meta" style="margin:14px 0"><span class="product-price" id="price-'+esc(p.id)+'-modal"><span class="price-prefix">'+(hasVariants?'يبدأ من':'السعر')+'</span> <strong class="price-amount">'+formatPrice(displayPrice)+'</strong> <span class="price-currency">'+esc(CONFIG.currency||'ج.م')+'</span></span></div>'
      + '<div class="product-actions">'+sizeSelect+'<button type="button" class="btn btn-primary product-add" data-add="'+esc(p.id)+'" '+(out?'disabled':'')+'><span>'+(out?'غير متاح حالياً':'أضف للسلة')+'</span></button></div>';

    modal.classList.add('open');
    modal.setAttribute('aria-hidden','false');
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
    $$('.product-media-slider', root).forEach(function(slider){
      if(slider._bound) return; slider._bound=true;
      slider.addEventListener('click', function(e){
        const nav=e.target.closest('[data-media-nav]');
        const dot=e.target.closest('[data-media-dot]');
        const play=e.target.closest('[data-video-play]');
        const img=e.target.closest('[data-lightbox-trigger]');
        if(play){ const v=play.parentElement.querySelector('video'); if(v){ if(!v.src) v.src=v.getAttribute('data-src')||''; v.play().catch(function(){}); play.style.display='none'; } return; }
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
        if(play){
          const v = play.parentElement.querySelector('video');
          if(v){ if(!v.src) v.src = v.getAttribute('data-src')||''; v.play().catch(function(){}); play.style.display='none'; }
          return;
        }
        if(img && !e.target.closest('[data-media-nav]') && !e.target.closest('[data-media-dot]')){
          const cardId = img.getAttribute('data-lightbox-trigger');
          const p = PRODUCTS.find(function(x){return x.id===cardId;});
          const items = (p && Array.isArray(p.gallery) && p.gallery.length ? p.gallery : (p?[{type:'image',url:p.image}]:[])).filter(function(x){return x&&x.url;});
          openLightbox(items.length?items:[{type:'image',url:img.getAttribute('src')}], Number(img.getAttribute('data-slide-index')||0), p?p.name:'');
          return;
        }
        if(openBtn){ openProductModal(openBtn.getAttribute('data-open-product')); }
      });
    }

    document.addEventListener('keydown', function(e){
      if(e.key==='Escape'){ closeLightbox(); closeProductModal(); }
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
    try {
      if (!PRODUCTS.length) renderSkeleton(); else renderProducts();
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
        await Promise.all([loadRemoteSettings(), loadRemoteProducts()]);
        hydrateConfig();
        renderProducts();
        applyProductSchema();
      } catch (e) {
        console.warn('Supabase live load failed, using local/cached data.', e);
        if (!PRODUCTS.length && productsGrid) {
          productsGrid.innerHTML = '<p class="empty-products">تعذر تحميل المنتجات الآن. <button type="button" class="btn btn-outline" id="retryProducts" style="margin-top:10px;">إعادة المحاولة</button></p>';
          var r=$('retryProducts'); if(r) r.addEventListener('click', function(){ location.reload(); });
        }
      }
    } else {
      try { renderProducts(); applyProductSchema(); } catch (e) { console.error('Render failed', e); }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();








