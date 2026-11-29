// ============================================================
// CONFIGURATION — replace with your Supabase project values
// after creating the project at https://supabase.com
// ============================================================
const SUPABASE_URL  = 'https://pzyaiqncrqglqomvswft.supabase.co';
const SUPABASE_ANON = 'sb_publishable_i-eOeDtzU6OVzskesff3-Q_2VMfPT3g';

// Admin password — change this to something private
const ADMIN_PASSWORD = 'qisti2024';

// ============================================================
// Supabase helper (no npm needed — uses the REST API directly)
// ============================================================
async function sbInsert(table, row) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON,
      'Authorization': `Bearer ${SUPABASE_ANON}`,
      'Prefer': 'return=representation',
    },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function sbSelect(table, options = {}) {
  let url = `${SUPABASE_URL}/rest/v1/${table}?order=created_at.desc`;
  if (options.limit) url += `&limit=${options.limit}`;
  const res = await fetch(url, {
    headers: {
      'apikey': SUPABASE_ANON,
      'Authorization': `Bearer ${SUPABASE_ANON}`,
    },
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function sbUpdate(table, id, patch) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON,
      'Authorization': `Bearer ${SUPABASE_ANON}`,
      'Prefer': 'return=representation',
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ============================================================
// Landing page — order modal
// ============================================================
function openOrderModal() {
  document.getElementById('orderModal').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeOrderModal() {
  document.getElementById('orderModal').classList.remove('open');
  document.body.style.overflow = '';
  // reset form
  const form = document.getElementById('orderForm');
  if (form) form.reset();
  showFormView();
}

function closeModalOnBg(e) {
  if (e.target.id === 'orderModal') closeOrderModal();
}

function showFormView() {
  const fv = document.getElementById('formView');
  const sv = document.getElementById('successView');
  if (fv) fv.style.display = 'block';
  if (sv) sv.style.display = 'none';
}

async function submitOrder(e) {
  e.preventDefault();
  const btn  = document.getElementById('submitBtn');
  const errEl = document.getElementById('formError');
  const form = e.target;

  btn.disabled = true;
  btn.textContent = 'جاري الإرسال…';
  errEl.style.display = 'none';

  const row = {
    name:    form.name.value.trim(),
    phone:   form.phone.value.trim(),
    wilaya:  form.wilaya.value,
    address: form.address.value.trim(),
    notes:   form.notes.value.trim(),
    status:  'new',
  };

  try {
    await sbInsert('orders', row);
    document.getElementById('formView').style.display = 'none';
    document.getElementById('successView').style.display = 'block';
  } catch (err) {
    errEl.textContent = 'حدث خطأ أثناء الإرسال. تواصل معنا مباشرة على 0563902002';
    errEl.style.display = 'block';
    console.error(err);
  } finally {
    btn.disabled = false;
    btn.textContent = 'إرسال الطلب';
  }
}

// ============================================================
// Admin panel
// ============================================================
let allOrders = [];

function initAdmin() {
  const page = document.getElementById('dashboardPage');
  if (!page) return; // not on admin page
  const session = sessionStorage.getItem('qisti_admin');
  if (session === 'ok') showDashboard();
}

function adminLogin(e) {
  e.preventDefault();
  const pass = document.getElementById('adminPass').value;
  const err  = document.getElementById('loginError');
  if (pass === ADMIN_PASSWORD) {
    sessionStorage.setItem('qisti_admin', 'ok');
    err.style.display = 'none';
    showDashboard();
  } else {
    err.style.display = 'block';
  }
}

function adminLogout() {
  sessionStorage.removeItem('qisti_admin');
  document.getElementById('dashboardPage').style.display = 'none';
  document.getElementById('loginPage').style.display    = 'flex';
}

function showDashboard() {
  document.getElementById('loginPage').style.display    = 'none';
  document.getElementById('dashboardPage').style.display = 'block';
  loadOrders();
}

async function loadDownloads() {
  const el = document.getElementById('statDownloads');
  try {
    const res = await fetch('https://api.github.com/repos/cakezap0-ship-it/qisti-landing/releases');
    if (!res.ok) throw new Error(res.status);
    const releases = await res.json();
    el.textContent = releases
      .flatMap(r => r.assets)
      .filter(a => a.name.endsWith('.zip'))
      .reduce((sum, a) => sum + a.download_count, 0);
  } catch (err) {
    el.textContent = '؟';
    console.error(err);
  }
}

async function loadOrders() {
  loadDownloads();
  document.getElementById('loadingMsg').style.display = 'block';
  document.getElementById('ordersTable').style.display = 'none';
  document.getElementById('emptyMsg').style.display   = 'none';
  try {
    allOrders = await sbSelect('orders');
    updateStats();
    renderTable();
  } catch (err) {
    document.getElementById('loadingMsg').textContent = 'فشل تحميل الطلبات. تحقق من إعدادات Supabase.';
    console.error(err);
  }
}

function updateStats() {
  document.getElementById('statTotal').textContent = allOrders.length;
  document.getElementById('statNew').textContent   = allOrders.filter(o => o.status === 'new').length;
  document.getElementById('statDone').textContent  = allOrders.filter(o => o.status === 'delivered').length;
  document.getElementById('orderCount').textContent = `${allOrders.length} طلب`;
}

function renderTable() {
  const statusFilter = document.getElementById('filterStatus')?.value || '';
  const search       = (document.getElementById('searchInput')?.value || '').toLowerCase();

  const filtered = allOrders.filter(o => {
    const matchStatus = !statusFilter || o.status === statusFilter;
    const matchSearch = !search ||
      (o.name  || '').toLowerCase().includes(search) ||
      (o.phone || '').toLowerCase().includes(search);
    return matchStatus && matchSearch;
  });

  const tbody = document.getElementById('ordersBody');
  document.getElementById('loadingMsg').style.display = 'none';

  if (filtered.length === 0) {
    document.getElementById('ordersTable').style.display = 'none';
    document.getElementById('emptyMsg').style.display   = 'block';
    return;
  }

  document.getElementById('emptyMsg').style.display   = 'none';
  document.getElementById('ordersTable').style.display = 'table';

  tbody.innerHTML = filtered.map((o, i) => {
    const date = new Date(o.created_at).toLocaleDateString('ar-DZ', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
    });
    return `
      <tr>
        <td>${allOrders.length - allOrders.indexOf(o)}</td>
        <td style="white-space:nowrap; font-size:0.85rem">${date}</td>
        <td><strong>${esc(o.name)}</strong></td>
        <td dir="ltr" style="text-align:right"><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a></td>
        <td>${esc(o.wilaya)}</td>
        <td style="font-size:0.9rem; max-width:200px">${esc(o.address)}</td>
        <td style="font-size:0.85rem; color:var(--text-muted)">${esc(o.notes || '')}</td>
        <td><span class="status-badge status-${o.status}">${statusLabel(o.status)}</span></td>
        <td>
          <select class="status-select" onchange="changeStatus('${o.id}', this.value)">
            <option value="new"       ${o.status==='new'       ?'selected':''}>جديد</option>
            <option value="confirmed" ${o.status==='confirmed' ?'selected':''}>مؤكد</option>
            <option value="delivered" ${o.status==='delivered' ?'selected':''}>تم التوصيل</option>
            <option value="cancelled" ${o.status==='cancelled' ?'selected':''}>ملغي</option>
          </select>
        </td>
      </tr>`;
  }).join('');
}

function statusLabel(s) {
  return { new: 'جديد', confirmed: 'مؤكد', delivered: 'تم التوصيل', cancelled: 'ملغي' }[s] || s;
}

function esc(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

async function changeStatus(id, newStatus) {
  try {
    await sbUpdate('orders', id, { status: newStatus });
    const o = allOrders.find(x => x.id == id);
    if (o) o.status = newStatus;
    updateStats();
    renderTable();
  } catch (err) {
    alert('فشل تحديث الحالة');
    console.error(err);
  }
}

function exportCSV() {
  const rows = [['#','التاريخ','الاسم','الهاتف','الولاية','العنوان','الملاحظات','الحالة']];
  allOrders.forEach((o, i) => {
    rows.push([
      i + 1,
      new Date(o.created_at).toLocaleString('ar-DZ'),
      o.name, o.phone, o.wilaya, o.address, o.notes || '', statusLabel(o.status),
    ]);
  });
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = 'qisti-orders.csv'; a.click();
  URL.revokeObjectURL(url);
}
