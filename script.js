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
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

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
      type: row.type || 'mattress'
    };
  }

  async function loadRemoteSettings() {
    if (!supabase) return;
    const { data, error } = await supabase.from('site_settings').select('*').eq('id', 1).single();
    if (error || !data) { console.warn('Settings load skipped:', error?.message); return; }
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
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) { console.warn('Products load skipped:', error?.message); return; }
    if (Array.isArray(data)) {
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
    if (ship) ship.textContent = CONFIG.shippingNote ? (CONFIG.shippingNote + '. يتم تأكيد التفاصيل بعد الطلب.') : 'يتم تأكيد تفاصيل الشحن والدفع بعد استلام الطلب.';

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
    if (list.length) return Math.min(...list.map(v => Number(v.price) || 0).filter(n => n > 0));
    return Number(p.price) || 0;
  }

  function formatPrice(n) {
    return Number(n || 0).toLocaleString('ar-EG');
  }

  function productCardHTML(p) {
    const badge = p.badge ? `<div class="product-badge ${esc(p.badgeClass || '')}">${esc(p.badge)}</div>` : '';
    const variants = normalizeSizeVariants(p);
    const hasVariants = variants.length > 0;
    const displayPrice = hasVariants ? productMinPrice(p, variants) : (Number(p.price) || 0);
    const pricePrefix = hasVariants ? 'يبدأ من' : 'السعر';
    const sizeButtons = variants.map((v) => `
             <button type="button" class="size-btn" data-size-for="${esc(p.id)}" data-size-value="${esc(v.label)}" data-size-price="${esc(String(v.price))}" data-size-old-price="${esc(v.oldPrice != null ? String(v.oldPrice) : '')}" aria-pressed="false">${esc(v.label)}</button>`).join('');
    const sizeSelect = hasVariants
      ? `<div class="product-size" data-size-group="${esc(p.id)}">
           <div class="size-options" role="radiogroup" aria-label="اختر المقاس">
             ${sizeButtons}
           </div>
         </div>`
      : `<div class="product-size product-size-empty"></div>`;

    const gallery = (Array.isArray(p.gallery) && p.gallery.length ? p.gallery : (p.image ? [{type:'image', url:p.image}] : [])).filter(x=>x && x.url);
    const slides = gallery.length ? gallery : [{type:'image', url: p.image || ''}];
    const slidesHtml = slides.map((m, i) => `<div class="media-slide${i===0?' is-active':''}" data-slide="${i}">${m.type === 'video'
      ? `<video src="${esc(m.url)}" controls playsinline preload="metadata"></video>`
      : `<img src="${esc(m.url)}" alt="${esc(p.name)} - ${i+1}" loading="lazy" decoding="async">`}</div>`).join('');
    const dotsHtml = slides.length > 1 ? `<div class="media-dots">${slides.map((m,i)=>`<button type="button" class="media-dot${i===0?' is-active':''}" data-media-dot="${i}" data-media-for="${esc(p.id)}" aria-label="${m.type==='video'?'فيديو':'صورة'} ${i+1}"></button>`).join('')}</div>` : '';
    const navHtml = slides.length > 1 ? `<button type="button" class="media-nav prev" data-media-nav="-1" data-media-for="${esc(p.id)}" aria-label="السابق">&#10094;</button><button type="button" class="media-nav next" data-media-nav="1" data-media-for="${esc(p.id)}" aria-label="التالي">&#10095;</button>` : '';

    return `
      <article class="product-card reveal" data-category="${esc(p.category || 'all')}" data-id="${esc(p.id)}">
        <div class="product-media product-media-slider" data-media-slider data-active="0">
          ${badge}
          <div class="media-slides">${slidesHtml || `<div class="media-slide is-active"><img src="${esc(p.image)}" alt="${esc(p.name)}"></div>`}</div>
          ${navHtml}
          ${dotsHtml}
        </div>
        <div class="product-body">
          <p class="product-category">${esc(p.categoryLabel || '')}</p>
          <h3 class="product-name">${esc(p.name)}</h3>
          ${(() => { const t = String(p.tagline || '').trim(); const long = t.length > 90 || t.includes('\n'); if (!t) return '<p class="product-tagline"></p>'; return '<div class="product-tagline-wrap' + (long ? ' is-collapsed' : '') + '"><p class="product-tagline">' + esc(t) + '</p>' + (long ? '<button type="button" class="tagline-toggle" data-tagline-toggle aria-expanded="false">عرض المزيد</button>' : '') + '</div>'; })()}
          <div class="product-meta">
            <span class="product-price" id="price-${esc(p.id)}"><span class="price-prefix">${pricePrefix}</span> <strong class="price-amount">${formatPrice(displayPrice)}</strong> <span class="price-currency">${esc(CONFIG.currency || 'ج.م')}</span></span>
          </div>
          <div class="product-actions">
            ${sizeSelect}
            <button type="button" class="btn btn-primary product-add" data-add="${esc(p.id)}">
              <span>أضف للسلة</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M6 8V6a6 6 0 1 1 12 0v2"/><path d="M3 8h18l-1 13H4L3 8z"/></svg>
            </button>
          </div>
        </div>
      </article>`;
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

  function renderProducts() {
    if (!productsGrid) return;
    if (!PRODUCTS.length) {
      productsGrid.innerHTML = '<p class="empty-products">لا توجد منتجات حالياً.</p>';
      return;
    }
    productsGrid.innerHTML = PRODUCTS.map(productCardHTML).join('');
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

  function updateProductPriceDisplay(productId) {
    const product = PRODUCTS.find(p => p.id === productId);
    if (!product) return;
    const priceEl = document.getElementById('price-' + productId);
    if (!priceEl) return;
    const amountEl = priceEl.querySelector('.price-amount');
    const prefixEl = priceEl.querySelector('.price-prefix');
    const selectedPrice = getSelectedVariantPrice(productId);
    const variants = normalizeSizeVariants(product);
    const hasVariants = variants.length > 0;
    const price = selectedPrice != null ? selectedPrice : (hasVariants ? productMinPrice(product, variants) : (Number(product.price) || 0));
    if (amountEl) amountEl.textContent = formatPrice(price);
    if (prefixEl) prefixEl.textContent = (hasVariants && selectedPrice == null) ? 'يبدأ من' : 'السعر';
  }

  function bindProductActions() {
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
    lines.push('المدينة: ' + data.city);
    lines.push('العنوان: ' + data.address);
    if (data.notes) lines.push('ملاحظات: ' + data.notes);
    lines.push('--------------------------');
    lines.push('المنتجات:');
    cart.forEach((item, idx) => {
      lines.push(`${idx + 1}- ${item.name}${item.size ? ' (مقاس: ' + item.size + ')' : ''} × ${item.qty} = ${money(item.price * item.qty)}`);
    });
    lines.push('--------------------------');
    lines.push('الإجمالي: ' + money(cartTotal()));
    return lines.join('\n');
  }

  async function submitOrder(data) {
    const payload = {
      customer_name: data.fullName,
      phone: data.phone,
      city: data.city,
      address: data.address,
      notes: data.notes || '',
      items: cart.map(item => ({
        id: item.id,
        name: item.name,
        size: item.size || '',
        price: Number(item.price) || 0,
        qty: Number(item.qty) || 1,
        image: item.image || ''
      })),
      total: cartTotal(),
      status: 'new'
    };

    // 1) Supabase (recommended / online)
    if (supabase) {
      const { error } = await supabase.from('orders').insert(payload);
      if (error) throw error;
      return { ok: true, via: 'supabase' };
    }

    // 2) Optional endpoint fallback
    if (CONFIG.orderEndpoint) {
      const res = await fetch(CONFIG.orderEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ ...payload, currency: CONFIG.currency || 'ج.م', source: window.location.href, createdAt: new Date().toISOString() })
      });
      return { ok: res.ok, via: 'endpoint' };
    }

    return { ok: false, via: 'none' };
  }

  if (checkoutForm) {
    checkoutForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!cart.length) {
        checkoutNote.textContent = 'السلة فارغة. أضف منتجات أولاً.';
        checkoutNote.className = 'form-note error';
        return;
      }
      const data = {
        fullName: (checkoutForm.elements.namedItem('fullName').value || '').trim(),
        phone: (checkoutForm.elements.namedItem('phone').value || '').trim(),
        city: (checkoutForm.elements.namedItem('city').value || '').trim(),
        address: (checkoutForm.elements.namedItem('address').value || '').trim(),
        notes: (checkoutForm.elements.namedItem('notes').value || '').trim()
      };
      if (!data.fullName || !data.phone || !data.city || !data.address) {
        checkoutNote.textContent = 'من فضلك أكمل جميع البيانات المطلوبة.';
        checkoutNote.className = 'form-note error';
        return;
      }
      const phoneClean = data.phone.replace(/\s+/g, '');
      if (!/^[0-9+\-]{8,15}$/.test(phoneClean)) {
        checkoutNote.textContent = 'من فضلك أدخل رقم هاتف صحيح.';
        checkoutNote.className = 'form-note error';
        return;
      }
      data.phone = phoneClean;

      const placeBtn = $('placeOrderBtn');
      if (placeBtn) { placeBtn.disabled = true; placeBtn.classList.add('is-loading'); }
      checkoutNote.textContent = 'جارٍ إرسال الطلب...';
      checkoutNote.className = 'form-note';

      try {
        const result = await submitOrder(data);
        if (result.ok) {
          checkoutNote.textContent = 'تم استلام طلبك بنجاح. سنتواصل معك قريبًا لتأكيد التفاصيل.';
          checkoutNote.className = 'form-note success';
          cart = [];
          saveCart();
          updateCartBadge();
          renderCart();
          checkoutForm.reset();
          showToast('تم استلام طلبك بنجاح');
        } else {
          // No backend configured
          console.warn('Order not sent: configure Supabase in supabase-config.js');
          checkoutNote.textContent = 'لم يتم إرسال الطلب لأن نظام الاستقبال غير مُفعّل بعد. فعّل Supabase من ملف supabase-config.js (راجع ملف التعليمات).';
          checkoutNote.className = 'form-note error';
        }
      } catch (err) {
        console.error(err);
        checkoutNote.textContent = 'حدث خطأ أثناء إرسال الطلب. حاول مرة أخرى أو تواصل معنا هاتفياً.';
        checkoutNote.className = 'form-note error';
      } finally {
        if (placeBtn) { placeBtn.disabled = false; placeBtn.classList.remove('is-loading'); }
      }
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
  // Init
  // -----------------------------
  async function init() {
    hydrateConfig();
    loadCart();
    renderProducts();
    updateCartBadge();
    renderCart();
    initReveal(document);

    // Load live data from Supabase (if configured)
    if (supabase) {
      try {
        await Promise.all([loadRemoteSettings(), loadRemoteProducts()]);
        hydrateConfig();
        renderProducts();
      } catch (e) {
        console.warn('Supabase live load failed, using local data.', e);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();







