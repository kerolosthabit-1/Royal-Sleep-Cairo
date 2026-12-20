/**
 * Royal Sleep - Admin Dashboard
 * Requires: supabase-js v2, supabase-config.js
 */
(() => {
  'use strict';

  const cfg = window.SUPABASE_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const state = {
    supabase: null,
    user: null,
    products: [],
    orders: [],
    editingProductId: null,
    settings: null,
  };

  // -----------------------------
  // Helpers
  // -----------------------------
  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function showAlert(msg, type = 'info') {
    const el = $('adminAlert');
    if (!el) return;
    el.textContent = msg;
    el.className = 'alert ' + type;
    el.style.display = 'block';
  }
  function hideAlert() {
    const el = $('adminAlert');
    if (el) { el.style.display = 'none'; el.textContent = ''; }
  }

  function setNote(id, msg, type = '') {
    const el = $(id);
    if (!el) return;
    el.textContent = msg;
    el.className = 'form-note' + (type ? ' ' + type : '');
  }

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtMoney(n) {
    const num = Number(n) || 0;
    return num.toLocaleString('ar-EG') + ' ج.م';
  }

  function fmtDate(iso) {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return d.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
    } catch { return iso; }
  }

  function isConfigured() {
    return cfg.url && cfg.anonKey &&
      !cfg.url.includes('PUT-YOUR') &&
      !cfg.anonKey.includes('PUT-YOUR');
  }

  function getCategoryLabel(value) {
    const map = {
      connected: 'سوست متصلة',
      pocket: 'سوست منفصلة',
      medical: 'مراتب طبية',
      pillows: 'مخدات',
      bedding: 'مفروشات',
    };
    return map[value] || value || '-';
  }

  function parseSizes(input) {
    // Supports:
    // 1) JSON array: [{"label":"100×195","price":4475}, ...]
    // 2) Lines or comma-separated: "100×195=4475, 120×195=5200"
    // 3) Simple labels: "100×195, 120×195" (keeps compatibility)
    const raw = String(input || '').trim();
    if (!raw) return [];
    if (raw.startsWith('[')) {
      try {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          return arr.map(item => {
            if (item && typeof item === 'object') {
              const label = String(item.label || item.size || item.name || '').trim();
              const price = item.price === '' || item.price === undefined || item.price === null ? undefined : Number(item.price);
              const oldPrice = item.oldPrice === '' || item.oldPrice === undefined || item.oldPrice === null ? undefined : Number(item.oldPrice);
              const out = { label };
              if (Number.isFinite(price)) out.price = price;
              if (Number.isFinite(oldPrice)) out.oldPrice = oldPrice;
              return label ? out : null;
            }
            const label = String(item || '').trim();
            return label ? label : null;
          }).filter(Boolean);
        }
      } catch (_) { /* fall back */ }
    }
    return raw
      .split(/\n|,/)
      .map(s => s.trim())
      .filter(Boolean)
      .map(token => {
        const m = token.match(/^(.+?)(?:\s*(?:=|:|\||-)\s*)(\d+(?:\.\d+)?)(?:\s*(?:\||,)\s*(\d+(?:\.\d+)?))?\s*$/);
        if (m) {
          const label = m[1].trim();
          const price = Number(m[2]);
          const oldPrice = m[3] ? Number(m[3]) : undefined;
          const out = { label };
          if (Number.isFinite(price)) out.price = price;
          if (Number.isFinite(oldPrice)) out.oldPrice = oldPrice;
          return out;
        }
        return token;
      });
  }

  function normalizeProduct(row) {
    return {
      ...row,
      price: row.price === null || row.price === undefined ? 0 : Number(row.price),
      old_price: row.old_price === null || row.old_price === undefined || row.old_price === '' ? null : Number(row.old_price),
      sizes: Array.isArray(row.sizes) ? row.sizes : [],
      sort_order: Number(row.sort_order || 100),
      is_active: row.is_active !== false,
      stock_status: row.stock_status || 'in_stock',
    };
  }

  // -----------------------------
  // Auth
  // -----------------------------
  async function initAuth() {
    const { data: { session } } = await state.supabase.auth.getSession();
    handleSession(session);
    state.supabase.auth.onAuthStateChange((_event, session2) => {
      handleSession(session2);
    });
  }

  function handleSession(session) {
    state.user = session?.user || null;
    const overlay = $('loginOverlay');
    if (state.user) {
      overlay.classList.remove('open');
      hideAlert();
      loadAll();
    } else {
      overlay.classList.add('open');
    }
  }

  async function login(email, password) {
    const { error } = await state.supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async function logout() {
    await state.supabase.auth.signOut();
  }

  // -----------------------------
  // Tabs
  // -----------------------------
  function switchTab(tab) {
    $$('.nav-item[data-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tab);
    });
    $$('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === 'tab-' + tab);
    });
    const titles = { products: 'المنتجات', orders: 'الطلبات', settings: 'إعدادات الموقع' };
    $('pageTitle').textContent = titles[tab] || 'لوحة التحكم';
    $('addProductBtn').style.display = tab === 'products' ? '' : 'none';
  }

  // -----------------------------
  // Products
  // -----------------------------
  async function loadProducts() {
    const tbody = $('productsTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="table-empty">جاري التحميل...</td></tr>';
    const { data, error } = await state.supabase
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) {
      tbody.innerHTML = `<tr><td colspan="6" class="table-empty">تعذر تحميل المنتجات: ${esc(error.message)}</td></tr>`;
      return;
    }
    state.products = (data || []).map(normalizeProduct);
    renderProducts();
    renderDashboardStats();
  }

  function renderProducts() {
    const tbody = $('productsTableBody');
    const q = ($('productSearch').value || '').trim().toLowerCase();
    const list = state.products.filter(p => {
      if (!q) return true;
      return (p.name || '').toLowerCase().includes(q) ||
             (p.category_label || '').toLowerCase().includes(q) ||
             (p.tagline || '').toLowerCase().includes(q);
    });

    $('productsCount').textContent = state.products.length + ' منتج';

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="table-empty">لا توجد منتجات. اضغط "إضافة منتج" لإضافة أول منتج.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(p => {
      const img = p.image_url
        ? `<img class="product-thumb" src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">`
        : `<div class="product-thumb placeholder" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg></div>`;
      const status = p.is_active
        ? '<span class="badge badge-green">ظاهر</span>'
        : '<span class="badge badge-gray">مخفي</span>';
      const stock = (p.stock_status === 'out_of_stock')
        ? '<span class="badge badge-red" style="margin-inline-start:6px">غير متاح</span>'
        : '<span class="badge" style="margin-inline-start:6px;background:#eef6ef;color:#2f6a3a">متوفر</span>';
      const oldPrice = p.old_price ? `<span class="price-old">${fmtMoney(p.old_price)}</span>` : '';
      const hasOffer = p.old_price && Number(p.old_price) > Number(p.price);
      const offerBadge = hasOffer ? '<span class="badge badge-gold">عرض</span>' : '<span style="color:#999">-</span>';
      const draggable = !q;

      return `
        <tr data-product-row="${esc(p.id)}" draggable="${draggable ? 'true' : 'false'}" title="${draggable ? 'اسحب لإعادة الترتيب' : ''}">
          <td>
            <div class="product-cell">
              ${img}
              <div>
                <p class="product-cell-name">${esc(p.name)}</p>
                <p class="product-cell-sub">${esc(p.tagline || 'بدون وصف')}</p>
              </div>
            </div>
          </td>
          <td>${esc(p.category_label || getCategoryLabel(p.category))}</td>
          <td><span class="price-main">${fmtMoney(p.price)}</span>${oldPrice}</td>
          <td>${offerBadge}</td>
          <td>${status}${stock}</td>
          <td>
            <div class="actions">
              <button class="action-btn" data-edit-product="${esc(p.id)}">تعديل</button>
              <button class="action-btn" data-toggle-product="${esc(p.id)}">${p.is_active ? 'إخفاء' : 'إظهار'}</button>
            </div>
          </td>
        </tr>`;
    }).join('');

    $$('.action-btn[data-edit-product]').forEach(btn => {
      btn.addEventListener('click', () => openProductModal(btn.getAttribute('data-edit-product')));
    });
    $$('.action-btn[data-toggle-product]').forEach(btn => {
      btn.addEventListener('click', () => toggleProductActive(btn.getAttribute('data-toggle-product')));
    });

    // Drag/drop reorder (only when not filtering)
    if (!q) bindProductDragReorder();
  }

  let dragProductId = null;
  function bindProductDragReorder(){
    const tbody = $('productsTableBody');
    $$('#productsTableBody tr[data-product-row]').forEach(row => {
      row.addEventListener('dragstart', (e) => {
        dragProductId = row.getAttribute('data-product-row');
        row.style.opacity = '0.45';
        try { e.dataTransfer.effectAllowed = 'move'; } catch {}
      });
      row.addEventListener('dragend', () => { row.style.opacity = ''; dragProductId = null; });
      row.addEventListener('dragover', (e) => { e.preventDefault(); try { e.dataTransfer.dropEffect='move'; } catch {} });
      row.addEventListener('drop', async (e) => {
        e.preventDefault();
        const toId = row.getAttribute('data-product-row');
        const fromId = dragProductId;
        if (!fromId || !toId || fromId === toId) return;
        const ids = state.products.map(p=>p.id);
        const from = ids.indexOf(fromId);
        const to = ids.indexOf(toId);
        if (from < 0 || to < 0) return;
        const [moved] = state.products.splice(from, 1);
        state.products.splice(to, 0, moved);
        // reassign sort_order
        state.products.forEach((p, idx) => { p.sort_order = (idx + 1) * 10; });
        renderProducts();
        await persistProductsOrder();
      });
    });
  }

  async function persistProductsOrder(){
    try {
      const updates = state.products.map((p, idx) => ({ id: p.id, sort_order: (idx+1)*10 }));
      // update sequentially to avoid API limits; small list
      for (const u of updates) {
        const { error } = await state.supabase.from('products').update({ sort_order: u.sort_order }).eq('id', u.id);
        if (error) throw error;
      }
      showToast('تم حفظ ترتيب المنتجات');
    } catch (err) {
      console.error(err);
      showToast('تعذر حفظ ترتيب المنتجات');
    }
  }

  function normalizeSizeItems(rawSizes) {
    const arr = Array.isArray(rawSizes) ? rawSizes : parseSizes(rawSizes);
    return arr.map(item => {
      if (item && typeof item === 'object') {
        return {
          label: String(item.label || item.size || item.name || '').trim(),
          price: (item.price === undefined || item.price === null || item.price === '') ? '' : Number(item.price),
          oldPrice: (item.oldPrice === undefined || item.oldPrice === null || item.oldPrice === '') ? '' : Number(item.oldPrice),
        };
      }
      const str = String(item || '').trim();
      if (!str) return null;
      const m = str.match(/^(.+?)(?:\s*(?:=|:|\||-)\s*)(\d+(?:\.\d+)?)(?:\s*(?:\||,)\s*(\d+(?:\.\d+)?))?\s*$/);
      if (m) return { label: m[1].trim(), price: Number(m[2]), oldPrice: m[3] ? Number(m[3]) : '' };
      return { label: str, price: '', oldPrice: '' };
    }).filter(x => x && (x.label !== '' || x.price !== '' || x.oldPrice !== ''));
  }

  function readSizeRows() {
    const wrap = $('sizesEditor');
    if (!wrap) return [];
    return $$('.size-row', wrap).map(row => ({
      label: row.querySelector('[data-size-label]')?.value.trim() || '',
      price: row.querySelector('[data-size-price]')?.value ?? '',
      oldPrice: row.querySelector('[data-size-old-price]')?.value ?? ''
    }));
  }

  function renderSizeRows(items) {
    const wrap = $('sizesEditor');
    if (!wrap) return;
    const normalized = (items && items.length)
      ? items.map(it => {
          if (it && typeof it === 'object') {
            return {
              label: String(it.label || '').trim(),
              price: (it.price === undefined || it.price === null) ? '' : it.price,
              oldPrice: (it.oldPrice === undefined || it.oldPrice === null) ? '' : it.oldPrice
            };
          }
          // string token
          const n = normalizeSizeItems([it]);
          return n[0] || { label: String(it || ''), price: '', oldPrice: '' };
        })
      : [{ label: '', price: '', oldPrice: '' }];
    const list = normalized.length ? normalized : [{ label: '', price: '', oldPrice: '' }];

    wrap.innerHTML = list.map((item) =>
      '<div class="size-row" data-size-row>' +
        '<div><span class="field-label">المقاس</span><input class="field-input" data-size-label placeholder="مثال: 100 × 195" value="' + esc(item.label || '') + '"></div>' +
        '<div><span class="field-label">السعر (ج.م)</span><input class="field-input" data-size-price type="number" min="0" step="0.01" placeholder="0" value="' + (item.price === '' || item.price === undefined ? '' : esc(item.price)) + '"></div>' +
        '<div><span class="field-label">قبل الخصم (اختياري)</span><input class="field-input" data-size-old-price type="number" min="0" step="0.01" placeholder="—" value="' + (item.oldPrice === '' || item.oldPrice === undefined ? '' : esc(item.oldPrice)) + '"></div>' +
        '<button type="button" class="size-row-remove" data-remove-size-row>حذف</button>' +
      '</div>'
    ).join('');

    $$('.size-row-remove', wrap).forEach(btn => {
      btn.addEventListener('click', () => {
        const rows = $$('.size-row', wrap);
        if (rows.length <= 1) {
          rows[0].querySelectorAll('input').forEach(i => i.value = '');
          syncSizesHidden();
          return;
        }
        btn.closest('.size-row')?.remove();
        syncSizesHidden();
      });
    });
    $$('[data-size-label],[data-size-price],[data-size-old-price]', wrap).forEach(inp => {
      inp.addEventListener('input', syncSizesHidden);
    });
    syncSizesHidden();
  }

  function collectSizeItems() {
    const rows = readSizeRows();
    const items = [];
    rows.forEach(row => {
      const label = String(row.label || '').trim();
      const priceRaw = row.price;
      const oldRaw = row.oldPrice;
      if (!label) return; // only save rows with a label
      const hasPrice = priceRaw !== '' && priceRaw !== null && priceRaw !== undefined && Number.isFinite(Number(priceRaw));
      const hasOld = oldRaw !== '' && oldRaw !== null && oldRaw !== undefined && Number.isFinite(Number(oldRaw));
      if (hasPrice && hasOld) items.push(label + '=' + Number(priceRaw) + '|' + Number(oldRaw));
      else if (hasPrice) items.push(label + '=' + Number(priceRaw));
      else items.push(label);
    });
    return items;
  }

  function syncSizesHidden() {
    const hidden = $('p_sizes');
    if (!hidden) return;
    hidden.value = JSON.stringify(collectSizeItems());
  }

  function addSizeRow() {
    const wrap = $('sizesEditor');
    if (!wrap) return;
    // preserve current in-progress values (including rows without label)
    const current = readSizeRows();
    current.push({ label: '', price: '', oldPrice: '' });
    renderSizeRows(current);
    const last = wrap.querySelector('.size-row:last-child input[data-size-label]');
    if (last) last.focus();
  }

  function openProductModal(productId = null) {
    state.editingProductId = productId;
    const modal = $('productModal');
    const form = $('productForm');
    const deleteBtn = $('deleteProductBtn');
    setNote('productFormNote', '');

    if (productId) {
      const p = state.products.find(x => x.id === productId);
      if (!p) return;
      $('productModalTitle').textContent = 'تعديل المنتج';
      $('productId').value = p.id;
      $('p_name').value = p.name || '';
      $('p_category').value = p.category || 'connected';
      $('p_category_label').value = p.category_label || '';
      $('p_tagline').value = p.tagline || '';
      $('p_price').value = p.price ?? '';
      $('p_old_price').value = p.old_price ?? '';
      renderSizeRows(normalizeSizeItems(p.sizes || []));
      $('p_badge').value = p.badge || '';
      $('p_sort_order').value = p.sort_order ?? 100;
      $('p_is_active').value = String(p.is_active !== false);
      $('p_image_url').value = p.image_url || '';
      setGalleryItems(Array.isArray(p.gallery) && p.gallery.length ? p.gallery : (p.image_url ? [{type:'image', url:p.image_url}] : []));
      if ($('p_video_url')) $('p_video_url').value = p.video_url || '';
      deleteBtn.style.display = '';
    } else {
      $('productModalTitle').textContent = 'إضافة منتج';
      form.reset();
      $('productId').value = '';
      $('p_category').value = 'connected';
      $('p_category_label').value = 'سوست متصل';
      $('p_sort_order').value = 100;
      $('p_is_active').value = 'true';
      $('p_image_url').value = '';
      if ($('p_video_url')) $('p_video_url').value = '';
      if ($('p_gallery_json')) $('p_gallery_json').value = '[]';
      renderSizeRows([]);
      deleteBtn.style.display = 'none';
      renderMediaGallery();
    }

    modal.classList.add('open');
  }

  function closeProductModal() {
    $('productModal').classList.remove('open');
    state.editingProductId = null;
    $('productForm').reset();
    setNote('productFormNote', '');
    setGalleryItems([]);
  }

  function normalizeGalleryInput(items) {
    const out = [];
    (Array.isArray(items) ? items : []).forEach((item) => {
      if (!item) return;
      const url = String(item.url || '').trim();
      if (!url) return;
      const isVideo = item.type === 'video' || /\.(mp4|webm|ogg)(\?|#|$)/i.test(url);
      out.push({ type: isVideo ? 'video' : 'image', url });
    });
    return out;
  }

  function getGalleryItems() {
    try { return normalizeGalleryInput(JSON.parse($('p_gallery_json')?.value || '[]')); }
    catch { return []; }
  }

  function setGalleryItems(items) {
    const normalized = normalizeGalleryInput(items);
    const firstImage = (normalized.find(x => x.type === 'image') || {}).url || '';
    const firstVideo = (normalized.find(x => x.type === 'video') || {}).url || '';
    const g = $('p_gallery_json'); if (g) g.value = JSON.stringify(normalized);
    const img = $('p_image_url'); if (img) img.value = firstImage || (normalized[0]?.url || '');
    const vid = $('p_video_url'); if (vid) vid.value = firstVideo;
    renderMediaGallery();
  }

  let galleryDragIndex=null;
  function renderMediaGallery() {
    const wrap = $('mediaGallery') || $('productMediaGallery');
    if (!wrap) return;
    const items = getGalleryItems();
    if (!items.length) {
      wrap.innerHTML = '<div class="media-empty">لا توجد صور/فيديو بعد. ارفع ملفات أو أضف رابط.</div>';
      return;
    }
    wrap.innerHTML = items.map((m, i) => {
      const thumb = m.type === 'video'
        ? `<div class="media-thumb media-thumb-video"><video src="${esc(m.url)}" muted playsinline preload="metadata"></video><span class="media-badge">فيديو</span></div>`
        : `<div class="media-thumb"><img src="${esc(m.url)}" alt="media ${i+1}" loading="lazy"></div>`;
      return `<div class="media-card" data-media-index="${i}">
        ${thumb}
        <div class="media-card-body">
          <div class="media-card-url" title="${esc(m.url)}">${i === 0 ? '<strong>غلاف</strong> · ' : ''}${m.type === 'video' ? 'فيديو' : 'صورة'}</div>
          <div class="media-card-actions">
            <button type="button" class="btn-mini" data-media-up="${i}">↑</button>
            <button type="button" class="btn-mini" data-media-down="${i}">↓</button>
            <button type="button" class="btn-mini danger" data-media-remove="${i}">حذف</button>
          </div>
        </div>
      </div>`;
    }).join('');

    $('[data-media-remove]', wrap).forEach(btn => btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-media-remove'));
      const arr = getGalleryItems(); arr.splice(i,1); setGalleryItems(arr);
    }));
    $('[data-media-up]', wrap).forEach(btn => btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-media-up')); if (i <= 0) return;
      const arr = getGalleryItems(); [arr[i-1], arr[i]] = [arr[i], arr[i-1]]; setGalleryItems(arr);
    }));
    $('[data-media-down]', wrap).forEach(btn => btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-media-down'));
      const arr = getGalleryItems(); if (i >= arr.length-1) return;
      [arr[i+1], arr[i]] = [arr[i], arr[i+1]]; setGalleryItems(arr);
    }));
  }

  function renderImagePreview(url) {
    if (url && !getGalleryItems().length) setGalleryItems([{type:'image', url}]);
    else renderMediaGallery();
  }

  function collectProductForm() {
    const category = $('p_category').value;
    const categoryLabelInput = $('p_category_label').value.trim();
    const oldPriceRaw = $('p_old_price').value;
    return {
      name: $('p_name').value.trim(),
      category,
      category_label: categoryLabelInput || getCategoryLabel(category),
      tagline: $('p_tagline').value.trim(),
      price: Number($('p_price').value || 0),
      old_price: oldPriceRaw === '' ? null : Number(oldPriceRaw),
      sizes: collectSizeItems(),
      badge: $('p_badge').value.trim(),
      sort_order: parseInt($('p_sort_order').value || '100', 10),
      stock_status: ($('p_stock_status') ? $('p_stock_status').value : 'in_stock'),
      is_active: $('p_is_active').value === 'true',
      image_url: $('p_image_url').value.trim(),
      gallery: getGalleryItems(),
      video_url: $('p_video_url')?.value.trim() || '',
    };
  }

  async function saveProduct(e) {
    e.preventDefault();
    const payload = collectProductForm();
    if (!payload.name) { setNote('productFormNote', 'اسم المنتج مطلوب.', 'error'); return; }
    if (!Number.isFinite(payload.price) || payload.price < 0) { setNote('productFormNote', 'السعر غير صحيح.', 'error'); return; }

    const btn = $('saveProductBtn');
    btn.disabled = true;
    setNote('productFormNote', 'جارٍ الحفظ...');

    try {
      const savePayload = async (tablePayload) => {
        if (state.editingProductId) {
          return await state.supabase.from('products').update(tablePayload).eq('id', state.editingProductId);
        }
        return await state.supabase.from('products').insert(tablePayload);
      };

      let { error } = await savePayload(payload);
      // Backward compatibility if DB migration (gallery/video_url) not run yet
      if (error && /gallery|video_url|stock_status|column/i.test(error.message || '') && (payload.gallery || payload.video_url !== undefined || payload.stock_status !== undefined)) {
        const { gallery, video_url, stock_status, ...legacy } = payload;
        ({ error } = await savePayload(legacy));
      }
      if (error) throw error;
      showToast(state.editingProductId ? 'تم تحديث المنتج' : 'تمت إضافة المنتج');
      closeProductModal();
      await loadProducts();
    } catch (err) {
      console.error(err);
      setNote('productFormNote', 'فشل الحفظ: ' + (err.message || err), 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function duplicateCurrentProduct(){
    const p = state.products.find(x => x.id === state.editingProductId);
    if (!p) return;
    if (!confirm('إنشاء نسخة من هذا المنتج؟')) return;
    const payload = collectProductForm();
    payload.name = (payload.name || p.name || 'منتج') + ' - نسخة';
    payload.is_active = false;
    const btn = $('duplicateProductBtn'); if (btn) btn.disabled = true;
    setNote('productFormNote', 'جاري نسخ المنتج...');
    const { error } = await state.supabase.from('products').insert(payload);
    if (btn) btn.disabled = false;
    if (error) { setNote('productFormNote', 'تعذر النسخ: ' + error.message, 'error'); return; }
    setNote('productFormNote', 'تم إنشاء نسخة (مخفية).', 'success');
    closeProductModal();
    await loadProducts();
  }

  async function deleteProduct() {
    if (!state.editingProductId) return;
    const p = state.products.find(x => x.id === state.editingProductId);
    const name = p ? p.name : 'هذا المنتج';
    if (!window.confirm(`هل أنت متأكد من حذف "${name}"؟`)) return;
    const btn = $('deleteProductBtn');
    btn.disabled = true;
    try {
      const { error } = await state.supabase.from('products').delete().eq('id', state.editingProductId);
      if (error) throw error;
      showToast('تم حذف المنتج');
      closeProductModal();
      await loadProducts();
    } catch (err) {
      console.error(err);
      setNote('productFormNote', 'فشل الحذف: ' + (err.message || err), 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function toggleProductActive(productId) {
    const p = state.products.find(x => x.id === productId);
    if (!p) return;
    const { error } = await state.supabase
      .from('products')
      .update({ is_active: !p.is_active })
      .eq('id', productId);
    if (error) {
      showToast('تعذر تحديث الحالة');
      console.error(error);
      return;
    }
    p.is_active = !p.is_active;
    renderProducts();
    showToast(p.is_active ? 'تم إظهار المنتج' : 'تم إخفاء المنتج');
  }

  // -----------------------------
  // Image / video upload (multi)
  // -----------------------------
  async function optimizeImageFile(file){ if(!(file.type||'').startsWith('image/')) return file; if(file.size < 350*1024) return file; try { const bitmap=await createImageBitmap(file); const maxDim=1600; const scale=Math.min(1,maxDim/Math.max(bitmap.width,bitmap.height)); const w=Math.max(1,Math.round(bitmap.width*scale)); const h=Math.max(1,Math.round(bitmap.height*scale)); const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h; canvas.getContext('2d').drawImage(bitmap,0,0,w,h); const blob=await new Promise(r=>canvas.toBlob(r,'image/webp',0.82)); if(!blob || blob.size >= file.size*0.95) return file; return new File([blob], (file.name||'image').replace(/\.[^.]+$/,'')+'.webp', {type:'image/webp', lastModified:Date.now()}); } catch { return file; } }
  async function uploadProductMedia(files) {
    const list = Array.from(files || []);
    if (!list.length) return;
    const status = $('uploadStatus') || $('uploadNote');
    const bucket = cfg.storageBucket || 'product-images';
    let ok = 0; let fail = 0;
    const items = getGalleryItems();

    for (let idx = 0; idx < list.length; idx++) {
      const file = list[idx];
      status.textContent = 'جاري رفع ' + (idx + 1) + '/' + list.length + '...';
      status.className = 'upload-status';
      try {
        // isVideo computed above
        const max = isVideo ? 40*1024*1024 : 8*1024*1024;
        if (file.size > max) throw new Error(isVideo ? 'video-too-large' : 'image-too-large');
        let uploadFile = file;
        if (!isVideo) { status.textContent = 'جاري تحسين الصورة ' + (idx + 1) + '/' + list.length + '...'; uploadFile = await optimizeImageFile(file); }
        const ext = ((uploadFile.name||file.name).split('.').pop() || (isVideo ? 'mp4' : 'jpg')).toLowerCase().replace(/[^a-z0-9]/g, '') || (isVideo ? 'mp4' : 'webp');
        const safeName = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
        const path = 'products/' + safeName;
        const { error: uploadError } = await state.supabase.storage.from(bucket).upload(path, uploadFile, { cacheControl: '3600', upsert: false, contentType: uploadFile.type || undefined });
        if (uploadError) throw uploadError;
        const { data } = state.supabase.storage.from(bucket).getPublicUrl(path);
        const isVideo = (file.type || '').startsWith('video/') || /\.(mp4|webm|ogg)$/i.test(file.name || '');
        items.push({ type: isVideo ? 'video' : 'image', url: data.publicUrl });
        ok++;
      } catch (err) {
        console.error(err);
        fail++;
      }
    }
    setGalleryItems(items);
    status.textContent = fail ? ('تم رفع ' + ok + ' وفشل ' + fail) : ('تم رفع ' + ok + ' ملف بنجاح');
    status.className = fail ? 'upload-status error' : 'upload-status success';
  }
  // -----------------------------
  // Orders
  // -----------------------------
  async function loadOrders() {
    const tbody = $('ordersTableBody');
    tbody.innerHTML = '<tr><td colspan="7" class="table-empty">جاري التحميل...</td></tr>';
    const { data, error } = await state.supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      tbody.innerHTML = `<tr><td colspan="7" class="table-empty">تعذر تحميل الطلبات: ${esc(error.message)}</td></tr>`;
      return;
    }
    state.orders = data || [];
    renderOrders();
    updateOrdersBadge();
    renderDashboardStats();
  }

  function statusLabel(status) {
    const map = {
      new: ['جديد', 'badge-gold'],
      confirmed: ['مؤكد', 'badge-blue'],
      shipped: ['تم الشحن', 'badge-blue'],
      delivered: ['تم التسليم', 'badge-green'],
      cancelled: ['ملغي', 'badge-red'],
    };
    return map[status] || [status || '-', 'badge-gray'];
  }

  function getFilteredOrders(){ 
    const f = ($('ordersFilterStatus') && $('ordersFilterStatus').value) || 'all';
    return (state.orders||[]).filter(o => f==='all' ? true : (o.status||'new')===f);
  }
  function renderDashboardStats(){
    const orders = state.orders || [];
    const newCount = orders.filter(o => (o.status||'new') === 'new').length;
    const sales = orders.filter(o => o.status !== 'cancelled').reduce((sum,o)=> sum + (Number(o.total)||0), 0);
    const activeProducts = (state.products||[]).filter(p => p.is_active !== false).length;
    const set=(id,v)=>{ const el=$(id); if(el) el.textContent = v; };
    set('statOrders', String(orders.length));
    set('statNewOrders', String(newCount));
    set('statSales', fmtMoney(sales));
    set('statProducts', String(activeProducts));
  }
  function exportOrdersCsv(){
    const rows = getFilteredOrders();
    const header = ['order_id','date','customer_name','phone','city','address','status','total','items'];
    const escCsv = (v)=> '"' + String(v ?? '').replace(/"/g,'""').replace(/\n/g,' ') + '"';
    const lines = [header.join(',')];
    rows.forEach(o => {
      const items = Array.isArray(o.items) ? o.items.map(i => (i.name||'') + (i.size?(' ['+i.size+']'):'') + ' x' + (i.qty||1)).join(' | ') : '';
      lines.push([o.id,o.created_at,o.customer_name,o.phone,o.city,o.address,o.status,o.total,items].map(escCsv).join(','));
    });
    const blob = new Blob(['\ufeff' + lines.join('\n')], {type:'text/csv;charset=utf-8;'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'orders-' + new Date().toISOString().slice(0,10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>{ try{ URL.revokeObjectURL(a.href); }catch{} }, 1000);
  }

  function updateOrdersBadge() {
    const count = state.orders.filter(o => o.status === 'new').length;
    const badge = $('ordersBadge');
    badge.textContent = String(count);
    badge.style.display = count > 0 ? '' : 'none';
  }

  function renderOrders() {
    const tbody = $('ordersTableBody');
    const list = getFilteredOrders();
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="table-empty">لا توجد طلبات مطابقة.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(o => {
      const [label, cls] = statusLabel(o.status);
      const shortId = String(o.id || '').slice(0, 8).toUpperCase();
      const itemsCount = Array.isArray(o.items) ? o.items.reduce((s,i)=>s + Number(i.qty||0), 0) : 0;
      return `
        <tr>
          <td>${esc(fmtDate(o.created_at))}</td>
          <td>
            <div style="font-weight:700;color:var(--ink)">${esc(o.customer_name || '-')}</div>
            <div style="font-size:12px;color:var(--ink-muted)"><span class="order-id-badge">#${esc(shortId)}</span></div>
          </td>
          <td dir="ltr" style="text-align:right">${esc(o.phone || '-')}</td>
          <td>${esc(o.city || '-')}</td>
          <td><span class="price-main">${fmtMoney(o.total)}</span> <span style="color:#999;font-size:11px">(${itemsCount})</span></td>
          <td><span class="badge ${cls}">${label}</span></td>
          <td><button class="action-btn" data-view-order="${esc(o.id)}">عرض</button></td>
        </tr>`;
    }).join('');

    $$('.action-btn[data-view-order]').forEach(btn => {
      btn.addEventListener('click', () => openOrderModal(btn.getAttribute('data-view-order')));
    });
  }

  function openOrderModal(orderId) {
    const o = state.orders.find(x => x.id === orderId);
    if (!o) return;
    $('orderIdLabel').textContent = String(o.id).slice(0, 8);
    const items = Array.isArray(o.items) ? o.items : [];
    const itemsHtml = items.length ? `
      <div class="order-items">
        <div class="order-items-head">المنتجات</div>
        ${items.map(item => `
          <div class="order-item-row">
            <span>${esc(item.name || 'منتج')}${item.size ? ` <span style="color:#777">(مقاس: ${esc(item.size)})</span>` : ''} × ${Number(item.qty || 1)}</span>
            <span style="font-weight:700;white-space:nowrap">${fmtMoney((Number(item.price)||0) * (Number(item.qty)||1))}</span>
          </div>`).join('')}
      </div>` : '<p style="color:#777">لا توجد عناصر.</p>';

    $('orderDetailsBody').innerHTML = `
      <div class="order-detail-grid">
        <div>
          <p class="order-detail-label">الاسم</p>
          <p class="order-detail-value">${esc(o.customer_name || '-')}</p>
        </div>
        <div>
          <p class="order-detail-label">الهاتف</p>
          <p class="order-detail-value" dir="ltr" style="text-align:right">${esc(o.phone || '-')}</p>
        </div>
        <div>
          <p class="order-detail-label">المدينة</p>
          <p class="order-detail-value">${esc(o.city || '-')}</p>
        </div>
        <div>
          <p class="order-detail-label">تاريخ الطلب</p>
          <p class="order-detail-value">${esc(fmtDate(o.created_at))}</p>
        </div>
        <div style="grid-column: span 2;">
          <p class="order-detail-label">العنوان</p>
          <p class="order-detail-value">${esc(o.address || '-')}</p>
        </div>
        <div style="grid-column: span 2;">
          <p class="order-detail-label">ملاحظات</p>
          <p class="order-detail-value">${esc(o.notes || '—')}</p>
        </div>
        <div>
          <p class="order-detail-label">حالة الطلب</p>
          <select class="order-status-select" id="orderStatusSelect" data-order-id="${esc(o.id)}">
            <option value="new" ${o.status==='new'?'selected':''}>جديد</option>
            <option value="confirmed" ${o.status==='confirmed'?'selected':''}>مؤكد</option>
            <option value="shipped" ${o.status==='shipped'?'selected':''}>تم الشحن</option>
            <option value="delivered" ${o.status==='delivered'?'selected':''}>تم التسليم</option>
            <option value="cancelled" ${o.status==='cancelled'?'selected':''}>ملغي</option>
          </select>
        </div>
      </div>
      ${itemsHtml}
      <div class="order-total-row">
        <span>الإجمالي</span>
        <span>${fmtMoney(o.total)}</span>
      </div>
    `;

    const statusSel = $('orderStatusSelect');
    if (statusSel) {
      statusSel.addEventListener('change', async (e) => {
        const newStatus = e.target.value;
        await updateOrderStatus(o.id, newStatus);
      });
    }

    $('orderModal').classList.add('open');
  }

  function closeOrderModal() {
    $('orderModal').classList.remove('open');
  }

  async function updateOrderStatus(orderId, status) {
    const { error } = await state.supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId);
    if (error) {
      console.error(error);
      showToast('تعذر تحديث حالة الطلب');
      return;
    }
    const o = state.orders.find(x => x.id === orderId);
    if (o) o.status = status;
    renderOrders();
    updateOrdersBadge();
    showToast('تم تحديث حالة الطلب');
  }

  // -----------------------------
  // Settings
  // -----------------------------
  async function loadSettings() {
    const { data, error } = await state.supabase
      .from('site_settings')
      .select('*')
      .eq('id', 1)
      .single();

    if (error) {
      console.error(error);
      showAlert('تعذر تحميل إعدادات الموقع: ' + error.message + '. تأكد أنك شغّلت ملف supabase-setup.sql.', 'error');
      return;
    }
    state.settings = data;
    fillSettingsForm(data);
  }

  function fillSettingsForm(s) {
    const form = $('settingsForm');
    if (!form || !s) return;
    const map = {
      brand_name: s.brand_name,
      phone_display: s.phone_display,
      phone_tel: s.phone_tel,
      whatsapp_inquiry: s.whatsapp_inquiry,
      whatsapp_display: s.whatsapp_display,
      email: s.email,
      address: s.address,
      announcement_text: s.announcement_text,
      warranty_text: s.warranty_text,
      hero_title: s.hero_title,
      hero_subtitle: s.hero_subtitle,
      facebook_url: s.facebook_url,
      instagram_url: s.instagram_url,
      tiktok_url: s.tiktok_url,
      currency: s.currency,
    };
    Object.keys(map).forEach((key) => {
      const el = form.elements.namedItem(key);
      if (el && map[key] !== undefined && map[key] !== null) el.value = map[key];
    });
  }

  function collectSettingsForm() {
    const form = $('settingsForm');
    return {
      id: 1,
      brand_name: form.elements.namedItem('brand_name').value.trim(),
      phone_display: form.elements.namedItem('phone_display').value.trim(),
      phone_tel: form.elements.namedItem('phone_tel').value.trim(),
      whatsapp_inquiry: form.elements.namedItem('whatsapp_inquiry').value.trim(),
      whatsapp_display: form.elements.namedItem('whatsapp_display').value.trim(),
      email: form.elements.namedItem('email').value.trim(),
      address: form.elements.namedItem('address').value.trim(),
      announcement_text: form.elements.namedItem('announcement_text').value.trim(),
      warranty_text: form.elements.namedItem('warranty_text').value.trim(),
      hero_title: form.elements.namedItem('hero_title').value.trim(),
      hero_subtitle: form.elements.namedItem('hero_subtitle').value.trim(),
      facebook_url: form.elements.namedItem('facebook_url').value.trim(),
      instagram_url: form.elements.namedItem('instagram_url').value.trim(),
      tiktok_url: form.elements.namedItem('tiktok_url').value.trim(),
      currency: form.elements.namedItem('currency').value.trim() || 'ج.م',
    };
  }

  async function saveSettings(e) {
    e.preventDefault();
    const btn = $('saveSettingsBtn');
    btn.disabled = true;
    setNote('settingsNote', 'جارٍ حفظ الإعدادات...');
    try {
      const payload = collectSettingsForm();
      const { error } = await state.supabase
        .from('site_settings')
        .upsert(payload, { onConflict: 'id' });
      if (error) throw error;
      setNote('settingsNote', 'تم حفظ إعدادات الموقع بنجاح. التغييرات ستظهر على الموقع.', 'success');
      showToast('تم حفظ الإعدادات');
    } catch (err) {
      console.error(err);
      setNote('settingsNote', 'فشل الحفظ: ' + (err.message || err), 'error');
    } finally {
      btn.disabled = false;
    }
  }

  // -----------------------------
  // Load all
  // -----------------------------
  async function loadAll() {
    hideAlert();
    await Promise.all([loadSettings(), loadProducts(), loadOrders()]);
  }

  // -----------------------------
  // Events
  // -----------------------------
  function bindEvents() {
    // Tabs
    $$('.nav-item[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    // Login
    $('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const email = form.elements.namedItem('email').value.trim();
      const password = form.elements.namedItem('password').value;
      const btn = $('loginBtn');
      btn.disabled = true;
      setNote('loginNote', 'جارٍ تسجيل الدخول...');
      try {
        await login(email, password);
        setNote('loginNote', '');
        form.reset();
      } catch (err) {
        console.error(err);
        setNote('loginNote', 'فشل تسجيل الدخول: تأكد من البريد وكلمة المرور.', 'error');
      } finally {
        btn.disabled = false;
      }
    });

    $('logoutBtn').addEventListener('click', async () => {
      await logout();
      showToast('تم تسجيل الخروج');
    });

    // Products
    $('addProductBtn').addEventListener('click', () => openProductModal(null));
    $('closeProductModal').addEventListener('click', closeProductModal);
    $('cancelProductBtn').addEventListener('click', closeProductModal);
    const addSizeRowBtn = $('addSizeRowBtn');
    if (addSizeRowBtn) addSizeRowBtn.addEventListener('click', addSizeRow);
    const clearSizeRowsBtn = $('clearSizeRowsBtn');
    if (clearSizeRowsBtn) clearSizeRowsBtn.addEventListener('click', () => { renderSizeRows([]); });
    $('productForm').addEventListener('submit', saveProduct);
    $('deleteProductBtn').addEventListener('click', deleteProduct);
    $('productSearch').addEventListener('input', renderProducts);

    $('p_category').addEventListener('change', (e) => {
      const label = getCategoryLabel(e.target.value);
      const labelInput = $('p_category_label');
      if (!labelInput.value.trim() || Object.values({connected:'سوست متصلة',pocket:'سوست منفصلة',medical:'مراتب طبية',pillows:'مخدات',bedding:'مفروشات'}).includes(labelInput.value.trim())) {
        labelInput.value = label;
      }
    });

    const addMediaUrlBtn = $('addMediaUrlBtn');
    if (addMediaUrlBtn) addMediaUrlBtn.addEventListener('click', () => {
      const row = $('mediaUrlRow'); if (!row) return; row.style.display = row.style.display === 'none' ? 'flex' : 'none';
    });
    const confirmMediaUrlBtn = $('confirmMediaUrlBtn');
    if (confirmMediaUrlBtn) confirmMediaUrlBtn.addEventListener('click', () => {
      const url = ($('mediaUrlInput')?.value || '').trim();
      if (!url) return;
      let type = $('mediaUrlType')?.value || 'auto';
      if (type === 'auto') type = /\.(mp4|webm|ogg)(\?|#|$)/i.test(url) ? 'video' : 'image';
      const arr = getGalleryItems(); arr.push({ type, url }); setGalleryItems(arr);
      $('mediaUrlInput').value = '';
      const row = $('mediaUrlRow'); if (row) row.style.display = 'none';
    });
    const _imgIn = $('imageFileInput') || $('productImageFile') || $('p_image_file');
    if (_imgIn) _imgIn.addEventListener('change', async (e) => {
      const files = Array.from((e.target.files) || []);
      if (files.length) await uploadProductMedia(files);
      e.target.value = '';
    });

    // Orders
    $('refreshOrdersBtn').addEventListener('click', loadOrders);
    const of=$('ordersFilterStatus'); if(of) of.addEventListener('change', renderOrders);
    const ex=$('exportOrdersBtn'); if(ex) ex.addEventListener('click', exportOrdersCsv);
    const dup=$('duplicateProductBtn'); if(dup) dup.addEventListener('click', duplicateCurrentProduct);
    $('closeOrderModal').addEventListener('click', closeOrderModal);

    // Settings
    $('settingsForm').addEventListener('submit', saveSettings);

    // Close modals on backdrop/escape
    $('productModal').addEventListener('click', (e) => { if (e.target === $('productModal')) closeProductModal(); });
    $('orderModal').addEventListener('click', (e) => { if (e.target === $('orderModal')) closeOrderModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeProductModal();
        closeOrderModal();
      }
    });
  }

  // -----------------------------
  // Init
  // -----------------------------
  async function init() {
    bindEvents();
    switchTab('products');

    if (!window.supabase || !window.supabase.createClient) {
      showAlert('لم يتم تحميل مكتبة Supabase. تأكد من اتصال الإنترنت.', 'error');
      $('loginOverlay').classList.add('open');
      return;
    }

    if (!isConfigured()) {
      showAlert('يجب ضبط ملف supabase-config.js أولاً (ضع رابط المشروع و anon key). افتح ملف SUPABASE-SETUP.md للتعليمات.', 'error');
      $('loginOverlay').classList.add('open');
      // Still create client? no.
      // But allow UI to show.
      $('loginForm').addEventListener('submit', (e) => {
        e.preventDefault();
        setNote('loginNote', 'اضبط supabase-config.js أولاً.', 'error');
      }, { once: true });
      return;
    }

    state.supabase = window.supabase.createClient(cfg.url, cfg.anonKey);
    await initAuth();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
