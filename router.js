// ============================================================
// router.js — Layout, Navigation, and Page Views
// ============================================================
import { DB, SETTINGS, SESSION } from './app.js';
import { syncDB, login, logout, adjustStock, saveSettings } from './db.js';
import { 
  $, $$, esc, rs, fmtNum, fmtDate, txDate, txDT, todayStr,
  logoHtml, partyStats, computeRating, supplierTotals, nextInvoiceNo,
  productDisplay, isLowStock, isOutOfStock, stockBadge, lineDeductBaseQty, checkStock,
  openModal, closeModal, confirmDlg, dateTimeFieldHTML, readDateTime,
  searchSelectHTML, mountSearchSelect, partyToOption, productToOption,
  toast, initGlobalSearch, toggleCalc
} from './ui.js';

const NAV_LINKS = [
  { group:'Main', items:[
    {href:'#/', icon:'📊', label:'Dashboard'},
    {href:'#/analytics', icon:'📈', label:'Analytics'},
    {href:'#/shop-health', icon:'🏥', label:'Shop Health'}
  ]},
  { group:'Parties', items:[
    {href:'#/farmers', icon:'👨‍🌾', label:'Farmers'},
    {href:'#/retailers', icon:'🏪', label:'Retailers'},
    {href:'#/companies', icon:'🏢', label:'Companies'},
    {href:'#/suppliers', icon:'🚚', label:'Suppliers'}
  ]},
  { group:'Inventory', items:[
    {href:'#/products', icon:'📦', label:'Products'},
    {href:'#/purchases', icon:'🛒', label:'Purchases'}
  ]},
  { group:'Transactions', items:[
    {href:'#/invoices', icon:'📄', label:'Invoices'},
    {href:'#/returns', icon:'↩️', label:'Returns'},
    {href:'#/expenses', icon:'💸', label:'Expenses'}
  ]},
  { group:'Reports', items:[
    {href:'#/pnl', icon:'💹', label:'Profit & Loss'},
    {href:'#/reports', icon:'📋', label:'Reports'}
  ]},
  { group:'Settings', items:[
    {href:'#/myshop', icon:'⚙️', label:'My Shop'},
    {href:'#/backup', icon:'💾', label:'Backup'}
  ]}
];

export function currentPageTitle(){
  const hash = location.hash || '#/';
  for(const g of NAV_LINKS) for(const it of g.items){
    if(it.href === hash) return it.label;
  }
  if(hash.startsWith('#/farmer/')) return 'Farmer Profile';
  if(hash.startsWith('#/retailer/')) return 'Retailer Profile';
  if(hash.startsWith('#/company/')) return 'Company Profile';
  if(hash.startsWith('#/supplier/')) return 'Supplier Profile';
  if(hash.startsWith('#/invoice/')) return 'Invoice';
  if(hash.startsWith('#/new-invoice/')) return 'New Invoice';
  return 'Dashboard';
}

export function renderLayout(){
  const hash = location.hash || '#/';

  const sidebarHTML = NAV_LINKS.map(g => `
    <div class="nav-group">
      <div class="nav-group-title">${g.group}</div>
      <nav class="nav">
        ${g.items.map(it=>{
          const active = hash === it.href || (it.href !== '#/' && hash.startsWith(it.href)) ? 'active' : '';
          return `<a href="${it.href}" class="${active}"><span class="icon">${it.icon}</span>${it.label}</a>`;
        }).join('')}
      </nav>
    </div>
  `).join('');

  const mobileNavHTML = [
    {href:'#/', icon:'📊', label:'Home'},
    {href:'#/farmers', icon:'👨‍🌾', label:'Farmers'},
    {href:'#/retailers', icon:'🏪', label:'Retailers'},
    {href:'#/invoices', icon:'📄', label:'Invoices'},
    {href:'#/products', icon:'📦', label:'Products'},
    {href:'#/companies', icon:'🏢', label:'Companies'}
  ].map(it=>{
    const active = hash === it.href ? 'active' : '';
    return `<a href="${it.href}" class="${active}"><span class="mn-icon">${it.icon}</span>${it.label}</a>`;
  }).join('');

  $('#app').innerHTML = `
    <div class="layout">
      <aside class="sidebar" id="sidebar">
        <div class="brand">
          <div class="brand-logo">${logoHtml(36)}</div>
          <div class="brand-text">${esc(SETTINGS.shop_name)}<small>DISTRIBUTOR</small></div>
        </div>
        ${sidebarHTML}
        <div style="margin-top:auto;padding-top:12px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:4px">
          <button id="btn-calc" class="btn btn-ghost" style="justify-content:flex-start">🧮 Calculator</button>
          <button id="btn-logout" class="btn btn-ghost" style="justify-content:flex-start;color:var(--red)">🚪 Sign Out</button>
        </div>
      </aside>
      <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
      <div class="main-wrap">
        <div class="mobile-header">
          <button class="hamburger" id="btn-hamburger">☰</button>
          <div style="flex:1;font-weight:600">${esc(SETTINGS.shop_name)}</div>
          <button id="btn-calc-m" class="btn btn-ghost btn-sm">🧮</button>
        </div>
        <header class="topbar">
          <div class="topbar-title" id="topbar-title">${currentPageTitle()}</div>
          <div class="topbar-search">
            <input class="input" id="global-search-input" placeholder="Search anything..." autocomplete="off">
            <div id="global-search-dropdown" class="global-search-dropdown"></div>
          </div>
          <button class="btn btn-ghost btn-sm">📅 ${fmtDate(todayStr())}</button>
          <button class="btn btn-ghost btn-icon" title="Notifications">🔔</button>
          <div style="width:36px;height:36px;border-radius:50%;background:var(--blue-100);color:var(--blue-700);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px">${esc((SETTINGS.owner_name||'O').slice(0,1).toUpperCase())}</div>
        </header>
        <main id="content" class="main"></main>
      </div>
    </div>
    <nav id="mobile-nav">${mobileNavHTML}</nav>
  `;

  $('#btn-calc').onclick = toggleCalc;
  $('#btn-calc-m').onclick = toggleCalc;
  $('#btn-logout').onclick = ()=>{ if(confirm('Sign out?')) logout(); };
  $('#btn-hamburger').onclick = ()=>{
    $('#sidebar').classList.toggle('open');
    $('#sidebar-backdrop').classList.toggle('show');
  };
  $('#sidebar-backdrop').onclick = ()=>{
    $('#sidebar').classList.remove('open');
    $('#sidebar-backdrop').classList.remove('show');
  };

  initGlobalSearch();
}

export async function route() {
  const hash = location.hash || '#/';
  const content = $('#content');
  
  if (!SESSION) {
    renderLogin();
    return;
  }

  // Render layout shell if not present
  if (!document.getElementById('content')) {
    renderLayout();
  } else {
    // Update active nav states & title without full re-render
    $('#topbar-title').textContent = currentPageTitle();
    $$('.nav a, #mobile-nav a').forEach(a => {
      const isActive = a.getAttribute('href') === hash || (a.getAttribute('href') !== '#/' && hash.startsWith(a.getAttribute('href')));
      a.classList.toggle('active', isActive);
    });
  }

  // Route matching
  if (hash === '#/') renderDashboard(content);
  else if (hash === '#/farmers') renderFarmers(content);
  else if (hash === '#/retailers') renderRetailers(content);
  else if (hash.startsWith('#/farmer/')) renderPartyProfile(content, hash.split('/')[2], 'farmer');
  else if (hash.startsWith('#/retailer/')) renderPartyProfile(content, hash.split('/')[2], 'retailer');
  else if (hash === '#/products') renderProducts(content);
  else if (hash === '#/companies' || hash === '#/suppliers') renderSuppliers(content);
  else if (hash.startsWith('#/new-invoice/')) {
    const type = hash.split('/')[2].split('?')[0];
    const urlParams = new URLSearchParams(hash.split('?')[1]);
    renderNewInvoice(content, type, urlParams.get('party'));
  }
  else if (hash.startsWith('#/invoice/')) renderInvoiceView(content, hash.split('/')[2]);
  else if (hash === '#/myshop') renderMyShop(content);
  else {
    content.innerHTML = '<div class="empty"><h3>Page not found</h3><p>This module is coming soon.</p></div>';
  }
}

/* ============================================================
   VIEWS
   ============================================================ */

export function renderLogin(){
  const shopLogo = SETTINGS.logo ? `<img src="${SETTINGS.logo}" alt="Logo">` : '🌾';
  const shopName = SETTINGS.shop_name || 'AgriDist';

  $('#app').innerHTML = `
    <div class="login-split">
      <div class="login-brand-side">
        <div class="login-brand-content">
          <div class="login-big-logo">${shopLogo}</div>
          <h2 class="login-big-name">${esc(shopName)}</h2>
          <p class="login-quote">"Empowering your business with smarter tools, one invoice at a time."</p>
        </div>
        <div class="login-brand-footer">Owner Portal · ${new Date().getFullYear()}</div>
      </div>
      <div class="login-form-side">
        <div class="login-form-inner">
          <div class="login-mobile-brand">${esc(shopName)}</div>
          <h1 class="login-title">Welcome back</h1>
          <p class="login-subtitle">Sign in to manage your shop</p>
          <form id="login-form">
            <div class="login-field">
              <label>Email address</label>
              <input type="email" id="l-email" required autocomplete="username" placeholder="you@example.com">
            </div>
            <div class="login-field">
              <label>Password</label>
              <input type="password" id="l-pwd" required autocomplete="current-password" placeholder="••••••••">
            </div>
            <div id="l-err" class="login-error" style="display:none"></div>
            <button class="login-btn" type="submit" id="l-btn">Sign In</button>
          </form>
        </div>
      </div>
    </div>`;

  $('#login-form').onsubmit = async e => {
    e.preventDefault();
    const errEl = $('#l-err'); errEl.style.display = 'none';
    const btn = $('#l-btn'); btn.disabled = true; btn.textContent = 'Signing in...';
    try {
      await login($('#l-email').value.trim(), $('#l-pwd').value);
      await syncDB();
      location.hash = '#/';
      location.reload(); // Reload to boot app properly
    } catch(err) {
      errEl.textContent = err.message; errEl.style.display = 'block';
      btn.disabled = false; btn.textContent = 'Sign In';
    }
  };
}

function renderDashboard(content) {
  const inv = DB.invoices;
  const totalSales = inv.reduce((s,i)=>s+Number(i.total||0),0);
  const today = todayStr();
  const todaySales = inv.filter(i=>txDate(i,'invoice_date')===today).reduce((s,i)=>s+Number(i.total||0),0);

  let farmerDue = 0; DB.farmers.forEach(f => farmerDue += partyStats(f.id,'farmer').due);
  let retailerDue = 0; DB.retailers.forEach(r => retailerDue += partyStats(r.id,'retailer').due);
  const supDue = DB.suppliers.reduce((s,x)=>s+supplierTotals(x.id).total_due,0);
  const stockValue = DB.products.reduce((s,p)=>s + (Number(p.stock)||0) * (Number(p.cost)||0), 0);
  const low = DB.products.filter(p=>isLowStock(p));

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Dashboard</h1><p>Welcome back, ${esc(SETTINGS.owner_name)}</p></div>
      <div class="page-actions">
        <button class="btn btn-ghost" onclick="location.hash='#/reports'">📄 Reports</button>
        <button class="btn btn-primary" onclick="location.hash='#/new-invoice/farmer'" style="box-shadow: 0 4px 12px rgba(37,99,235,0.35); transform: scale(1.02);">➕ New Invoice</button>
      </div>
    </div>

    <div class="grid-4" style="margin-bottom:20px">
      <div class="kpi">
        <div class="kpi-head"><div class="kpi-label">Total Sales</div><div class="kpi-icon" style="background:var(--blue-50);color:var(--blue-600)">💰</div></div>
        <div class="kpi-value">${rs(totalSales)}</div>
        <div class="kpi-trend">${inv.length} invoices</div>
      </div>
      <div class="kpi">
        <div class="kpi-head"><div class="kpi-label">Today's Sales</div><div class="kpi-icon" style="background:var(--green-bg);color:var(--green)">📈</div></div>
        <div class="kpi-value">${rs(todaySales)}</div>
        <div class="kpi-trend"><span class="trend-up">▲</span> today</div>
      </div>
      <div class="kpi">
        <div class="kpi-head"><div class="kpi-label">Farmers Due</div><div class="kpi-icon" style="background:#dbeafe;color:#1d4ed8">👨‍🌾</div></div>
        <div class="kpi-value">${rs(farmerDue)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-head"><div class="kpi-label">Retailers Due</div><div class="kpi-icon" style="background:#fce7f3;color:#be185d">🏪</div></div>
        <div class="kpi-value">${rs(retailerDue)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-head"><div class="kpi-label">Payable (Companies)</div><div class="kpi-icon" style="background:var(--amber-bg);color:var(--amber)">🏢</div></div>
        <div class="kpi-value">${rs(supDue)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-head"><div class="kpi-label">Stock Value</div><div class="kpi-icon" style="background:var(--purple-bg);color:var(--purple)">📦</div></div>
        <div class="kpi-value">${rs(stockValue)}</div>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:20px;align-items:stretch">
      <div class="card">
        <div class="card-title">Sales Trend <small>Last 30 days</small></div>
        <div style="position:relative;height:260px"><canvas id="dash-chart"></canvas></div>
      </div>
      <div class="card">
        <div class="card-title">Parties Overview</div>
        <div style="display:flex;flex-direction:column;gap:12px">
          <div style="padding:14px;background:var(--blue-50);border-radius:10px;border:1px solid var(--blue-100)">
            <div style="font-size:11px;color:var(--blue-700);font-weight:600;text-transform:uppercase">Retailers</div>
            <div style="font-size:24px;font-weight:700;margin-top:4px">${DB.retailers.length}</div>
          </div>
          <div style="padding:14px;background:#f0fdf4;border-radius:10px;border:1px solid #bbf7d0">
            <div style="font-size:11px;color:#15803d;font-weight:600;text-transform:uppercase">Farmers</div>
            <div style="font-size:24px;font-weight:700;margin-top:4px">${DB.farmers.length}</div>
          </div>
          <div style="padding:14px;background:var(--amber-bg);border-radius:10px;border:1px solid #fde68a">
            <div style="font-size:11px;color:#b45309;font-weight:600;text-transform:uppercase">Companies</div>
            <div style="font-size:24px;font-weight:700;margin-top:4px">${DB.suppliers.length}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const map = {};
  DB.invoices.forEach(i=>{
    const d = txDate(i,'invoice_date');
    if(!d) return;
    map[d] = map[d] || { date:d, sales:0 };
    map[d].sales += Number(i.total||0);
  });
  const arr = Object.values(map).sort((a,b)=>a.date.localeCompare(b.date)).slice(-30);
  const ctx = $('#dash-chart');
  if(ctx && window.Chart) {
    new Chart(ctx,{
      type:'line',
      data:{ labels: arr.map(d=>d.date.slice(5)), datasets:[{ label:'Sales', data: arr.map(d=>d.sales), borderColor:'#2563eb', backgroundColor:'rgba(37,99,235,.08)', tension:.35, fill:true, borderWidth:2, pointRadius:0 }] },
      options:{ responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true}} }
    });
  }
}

function renderFarmers(content) {
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Farmers</h1><p>${DB.farmers.length} farmers</p></div>
      <div class="page-actions"><button class="btn btn-primary" id="add-farmer">+ Add Farmer</button></div>
    </div>
    <div class="card"><div class="tbl-wrap"><table>
      <thead><tr><th>Name</th><th>Phone</th><th>Rating</th><th style="text-align:right">Due</th><th></th></tr></thead>
      <tbody>${DB.farmers.map(f=>{
        const st = partyStats(f.id,'farmer');
        return `<tr>
          <td><a href="#/farmer/${f.id}" style="font-weight:600">${esc(f.name)}</a></td>
          <td>${f.phone || '—'}</td>
          <td><span class="chip chip-amber">${computeRating(st)} ★</span></td>
          <td style="text-align:right;font-weight:600;color:${st.due>0?'var(--red)':'var(--text-2)'}">${rs(st.due)}</td>
          <td style="text-align:right"><button class="btn btn-ghost btn-sm" onclick="location.hash='#/farmer/${f.id}'">View</button></td>
        </tr>`;
      }).join('')}</tbody>
    </table></div></div>
  `;
  $('#add-farmer').onclick = () => openPartyForm('farmer');
}

function renderRetailers(content) {
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Retailers</h1><p>${DB.retailers.length} shops</p></div>
      <div class="page-actions"><button class="btn btn-primary" id="add-retailer">+ Add Retailer</button></div>
    </div>
    <div class="card"><div class="tbl-wrap"><table>
      <thead><tr><th>Shop Name</th><th>Phone</th><th>Rating</th><th style="text-align:right">Due</th><th></th></tr></thead>
      <tbody>${DB.retailers.map(r=>{
        const st = partyStats(r.id,'retailer');
        return `<tr>
          <td><a href="#/retailer/${r.id}" style="font-weight:600">${esc(r.name)}</a></td>
          <td>${r.phone || '—'}</td>
          <td><span class="chip chip-amber">${computeRating(st)} ★</span></td>
          <td style="text-align:right;font-weight:600;color:${st.due>0?'var(--red)':'var(--text-2)'}">${rs(st.due)}</td>
          <td style="text-align:right"><button class="btn btn-ghost btn-sm" onclick="location.hash='#/retailer/${r.id}'">View</button></td>
        </tr>`;
      }).join('')}</tbody>
    </table></div></div>
  `;
  $('#add-retailer').onclick = () => openPartyForm('retailer');
}

function openPartyForm(type, existing) {
  const isRetailer = type === 'retailer';
  const p = existing || { name:'', phone:'', address:'', joined_date:todayStr(), tx_time:'' };
  openModal(`
    <h2 style="font-size:16px;font-weight:600;margin-bottom:16px">${existing?'Edit':'New'} ${isRetailer?'Retailer':'Farmer'}</h2>
    <form id="pf" style="display:flex;flex-direction:column;gap:12px">
      <div><label class="label">Name *</label><input class="input" name="name" required value="${esc(p.name)}"></div>
      <div><label class="label">Phone</label><input class="input" name="phone" value="${esc(p.phone)}"></div>
      <div><label class="label">Address</label><input class="input" name="address" value="${esc(p.address)}"></div>
      ${dateTimeFieldHTML(p.joined_date, p.tx_time, 'Joined Date')}
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" id="pf-save">Save</button>
      </div>
    </form>`, root => {
      root.querySelector('#pf').onsubmit = async e => {
        e.preventDefault();
        const dt = readDateTime(e.target); if(!dt) return;
        const fd = new FormData(e.target);
        const data = { name: fd.get('name'), phone: fd.get('phone'), address: fd.get('address'), joined_date: dt.date, tx_time: dt.time };
        
        const btn = root.querySelector('#pf-save'); btn.disabled = true; btn.textContent = 'Saving...';
        const table = isRetailer ? 'retailers' : 'farmers';
        
        const res = existing 
          ? await import('./app.js').then(m => m.sb.from(table).update(data).eq('id', existing.id))
          : await import('./app.js').then(m => m.sb.from(table).insert([data]));
          
        if(res.error) { toast(res.error.message, 'error'); btn.disabled = false; btn.textContent = 'Save'; return; }
        await syncDB(); closeModal(); toast('Saved', 'success'); route();
      };
    });
}

async function renderPartyProfile(content, id, type) {
  const isRetailer = type === 'retailer';
  const party = (isRetailer ? DB.retailers : DB.farmers).find(x=>x.id===id);
  if(!party){ content.innerHTML = '<div class="empty"><h3>Not found</h3></div>'; return; }

  const st = partyStats(id, type);
  const invs = DB.invoices.filter(i=>i.party_id===id && i.party_type===type).sort((a,b)=>txDate(b,'invoice_date').localeCompare(txDate(a,'invoice_date')));
  const pays = DB.payments.filter(p=>p.party_id===id && p.party_type===type).sort((a,b)=>txDate(b,'payment_date').localeCompare(txDate(a,'payment_date')));

  content.innerHTML = `
    <a href="#/${isRetailer?'retailers':'farmers'}" style="color:var(--text-2);font-size:13px">← Back</a>
    <div class="page-head" style="margin-top:8px">
      <div><h1>${esc(party.name)}</h1><p>${party.phone ? '📞 '+esc(party.phone) : ''} Joined ${fmtDate(party.joined_date)}</p></div>
      <div class="page-actions">
        <button class="btn btn-ghost" id="btn-edit">Edit</button>
        <button class="btn btn-ghost" id="btn-pay">+ Payment</button>
        <button class="btn btn-primary" id="btn-new-inv">📄 New Invoice</button>
      </div>
    </div>
    <div class="grid-3" style="margin-bottom:16px">
      <div class="mini-stat"><div class="lbl">Billed</div><div class="val">${rs(st.total_bought)}</div></div>
      <div class="mini-stat"><div class="lbl">Paid</div><div class="val" style="color:var(--green)">${rs(st.total_paid)}</div></div>
      <div class="mini-stat"><div class="lbl">Due</div><div class="val" style="color:${st.due>0?'var(--red)':'var(--text)'}">${rs(st.due)}</div></div>
    </div>
    <div class="card">
      <div class="card-title">Statement</div>
      <div class="tbl-wrap"><table>
        <thead><tr><th>Date</th><th>Type</th><th style="text-align:right">Debit</th><th style="text-align:right">Credit</th></tr></thead>
        <tbody>${[
          ...invs.map(i=>({date:txDate(i,'invoice_date'), type:'Invoice', ref:i.invoice_no, debit:i.total, credit:0, url:`#/invoice/${i.id}`})),
          ...pays.map(p=>({date:txDate(p,'payment_date'), type:'Payment', ref:p.mode, debit:0, credit:p.amount, url:''}))
        ].sort((a,b)=>a.date.localeCompare(b.date)).map(x=>`<tr>
          <td>${fmtDate(x.date)}</td>
          <td>${x.url ? `<a href="${x.url}">${esc(x.ref)}</a>` : esc(x.ref)}</td>
          <td style="text-align:right">${x.debit ? rs(x.debit) : '—'}</td>
          <td style="text-align:right;color:var(--green)">${x.credit ? rs(x.credit) : '—'}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </div>
  `;
  $('#btn-edit').onclick = () => openPartyForm(type, party);
  $('#btn-new-inv').onclick = () => location.hash = `#/new-invoice/${type}?party=${id}`;
  $('#btn-pay').onclick = () => openPaymentForm(id, type);
}

function openPaymentForm(partyId, partyType) {
  openModal(`
    <h2 style="font-size:16px;font-weight:600;margin-bottom:14px">Record Payment</h2>
    <form id="payf" style="display:flex;flex-direction:column;gap:12px">
      ${dateTimeFieldHTML(null,'','Payment Date')}
      <div><label class="label">Amount (₹) *</label><input class="input" type="number" name="amount" required></div>
      <div><label class="label">Mode</label><select class="input" name="mode"><option>cash</option><option>upi</option><option>bank</option><option>cheque</option></select></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" id="pay-save">Save</button>
      </div>
    </form>`, root => {
      root.querySelector('#payf').onsubmit = async e => {
        e.preventDefault();
        const dt = readDateTime(e.target); if(!dt) return;
        const fd = new FormData(e.target);
        const data = { party_id: partyId, party_type: partyType, amount: Number(fd.get('amount')), mode: fd.get('mode'), payment_date: dt.date, tx_time: dt.time };
        const res = await import('./app.js').then(m => m.sb.from('payments').insert([data]));
        if(res.error) { toast(res.error.message, 'error'); return; }
        await syncDB(); closeModal(); toast('Payment saved', 'success'); route();
      };
    });
}

function renderNewInvoice(content, partyType, preselectPartyId) {
  const isRetailer = partyType === 'retailer';
  const parties = isRetailer ? DB.retailers : DB.farmers;
  const partyLabel = isRetailer ? 'Retailer' : 'Farmer';
  let lines = [];

  content.innerHTML = `
    <div class="page-head"><div><h1>New Invoice — ${partyLabel}</h1></div></div>
    <div class="card" style="display:flex;flex-direction:column;gap:16px">
      ${dateTimeFieldHTML(null,'','Invoice Date')}
      <div><label class="label">${partyLabel} *</label>${searchSelectHTML('ni-party','Search...')}</div>
      <div><label class="label">Add Item</label>${searchSelectHTML('ni-prod','Search product...')}</div>
      <div id="ni-lines"></div>
      <div class="grid-3">
        <div><label class="label">Discount (₹)</label><input class="input" type="number" id="ni-disc" value="0"></div>
        <div><label class="label">Paid Now (₹)</label><input class="input" type="number" id="ni-paid" value="0"></div>
      </div>
      <div id="ni-summary" style="background:#f8fafc;padding:14px;border-radius:10px;font-weight:500"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn btn-primary" id="ni-save">Save Invoice</button>
      </div>
    </div>
  `;

  const partySS = $('#ni-party');
  mountSearchSelect(partySS, { items: parties.map(p=>partyToOption(p, partyType)) });
  if(preselectPartyId) partySS.setValue(preselectPartyId);

  mountSearchSelect($('#ni-prod'), {
    items: DB.products.map(productToOption),
    onSelect: (opt) => {
      if(!opt) return;
      const p = DB.products.find(x=>x.id===opt.id);
      if(!p) return;
      lines.push({
        product_id:p.id, product_name:p.name, dual:p.dual,
        base_unit:p.base_unit, pack_unit:p.pack_unit, pack_size:Number(p.pack_size)||1,
        unit: p.dual ? (p.primary_unit==='pack_unit'?p.pack_unit:p.base_unit) : p.unit,
        qty:1, price:0, total:0
      });
      renderLines(); setTimeout(()=>$('#ni-prod').reset(), 50);
    }
  });

  function renderLines() {
    const box = $('#ni-lines');
    box.innerHTML = lines.length ? `<div class="tbl-wrap"><table>
      <thead><tr><th>Item</th><th>Qty</th><th>Price ₹</th><th>Total</th><th></th></tr></thead>
      <tbody>${lines.map((l,i)=>`<tr>
        <td>${esc(l.product_name)}</td>
        <td><input class="input" type="number" data-i="${i}" data-f="qty" value="${l.qty}" style="width:70px"></td>
        <td><input class="input" type="number" data-i="${i}" data-f="price" value="${l.price}" style="width:90px"></td>
        <td style="font-weight:600">${rs(l.total)}</td>
        <td><button class="btn btn-ghost btn-sm" data-del="${i}">✕</button></td>
      </tr>`).join('')}</tbody>
    </table></div>` : '<p>No items added.</p>';

    $$('input[data-i]', box).forEach(inp => inp.oninput = e => {
      const i = +e.target.dataset.i; const f = e.target.dataset.f;
      lines[i][f] = Number(e.target.value)||0;
      lines[i].total = lines[i].qty * lines[i].price;
      renderLines();
    });
    $$('[data-del]', box).forEach(b => b.onclick = () => { lines.splice(+b.dataset.del,1); renderLines(); });
    updateSummary();
  }

  function updateSummary() {
    const sub = lines.reduce((s,l)=>s+l.total, 0);
    const disc = Number($('#ni-disc').value)||0;
    const total = Math.max(0, sub - disc);
    $('#ni-summary').innerHTML = `<div style="display:flex;justify-content:space-between"><span>Subtotal:</span> <b>${rs(sub)}</b></div>
      <div style="display:flex;justify-content:space-between"><span>Discount:</span> <b>${rs(disc)}</b></div>
      <div style="display:flex;justify-content:space-between;font-size:16px;margin-top:8px"><span>Total:</span> <b style="color:var(--blue-700)">${rs(total)}</b></div>`;
  }

  $('#ni-disc').oninput = updateSummary;
  renderLines();

  $('#ni-save').onclick = async () => {
    if(!lines.length) return toast('Add items', 'error');
    const partyId = partySS.getValue();
    if(!partyId) return toast('Select party', 'error');
    const d = document.querySelector('input[name="tx_date"]').value;
    const sub = lines.reduce((s,l)=>s+l.total, 0);
    const disc = Number($('#ni-disc').value)||0;
    const total = Math.max(0, sub - disc);
    const paid = Number($('#ni-paid').value)||0;
    const due = total - paid;

    const invData = { invoice_no: nextInvoiceNo(partyType), party_id: partyId, party_type: partyType, subtotal: sub, discount: disc, total, paid, due, invoice_date: d };
    const { data: inv, error } = await import('./app.js').then(m => m.sb.from('invoices').insert([invData]).select().single());
    if(error) return toast(error.message, 'error');

    const itemRows = lines.map(l => ({ invoice_id: inv.id, product_id: l.product_id, product_name: l.product_name, qty: l.qty, price: l.price, total: l.total, dual: l.dual, unit: l.unit }));
    await import('./app.js').then(m => m.sb.from('invoice_items').insert(itemRows));

    for(const l of lines) {
      const ded = lineDeductBaseQty(l);
      await adjustStock(l.product_id, -ded);
    }

    await syncDB(); toast('Invoice saved', 'success'); location.hash = `#/invoice/${inv.id}`;
  };
}

// Simple Invoice View (can be printed)
async function renderInvoiceView(content, id) {
  const inv = DB.invoices.find(i => i.id === id);
  if(!inv) return content.innerHTML = '<div class="empty">Invoice not found</div>';
  
  const party = inv.party_type === 'retailer' ? DB.retailers.find(r=>r.id===inv.party_id) : DB.farmers.find(f=>f.id===inv.party_id);
  const items = DB.invoice_items.filter(i => i.invoice_id === id);

  content.innerHTML = `
    <a href="#/${inv.party_type === 'retailer' ? 'retailers' : 'farmers'}" style="color:var(--text-2);font-size:13px">← Back</a>
    <div class="page-head" style="margin-top:8px">
      <div><h1>Invoice ${esc(inv.invoice_no)}</h1><p>${txDate(inv, 'invoice_date')}</p></div>
      <div class="page-actions"><button class="btn btn-primary" onclick="window.print()">Print / PDF</button></div>
    </div>
    <div class="card" id="print-area" style="max-width:800px;margin:0 auto;padding:40px">
      <div style="display:flex;justify-content:space-between;border-bottom:2px solid var(--border);padding-bottom:20px;margin-bottom:20px">
        <div><h2>${esc(SETTINGS.shop_name)}</h2><p>${esc(SETTINGS.address)}</p></div>
        <div style="text-align:right"><h3>INVOICE</h3><p>${esc(inv.invoice_no)}</p></div>
      </div>
      <div style="margin-bottom:20px"><b>Billed To:</b><br>${esc(party?.name || 'Unknown')}<br>${esc(party?.phone || '')}</div>
      <table style="margin-bottom:20px">
        <thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th style="text-align:right">Total</th></tr></thead>
        <tbody>${items.map(i=>`<tr>
          <td>${esc(i.product_name)}</td>
          <td>${i.qty} ${esc(i.unit || '')}</td>
          <td>${rs(i.price)}</td>
          <td style="text-align:right">${rs(i.total)}</td>
        </tr>`).join('')}</tbody>
      </table>
      <div style="text-align:right;font-size:16px;font-weight:600;margin-top:20px">Total: ${rs(inv.total)}</div>
    </div>
  `;
}

// Reconstructed Products View
function renderProducts(content) {
  content.innerHTML = `
    <div class="page-head"><div><h1>Products</h1><p>${DB.products.length} items</p></div></div>
    <div class="card"><div class="tbl-wrap"><table>
      <thead><tr><th>Name</th><th>Stock</th><th>Cost</th><th>Status</th></tr></thead>
      <tbody>${DB.products.map(p=>`<tr>
        <td><b>${esc(p.name)}</b></td>
        <td>${esc(productDisplay(p).stockLabel)}</td>
        <td>${rs(p.cost)}</td>
        <td>${stockBadge(p)}</td>
      </tr>`).join('')}</tbody>
    </table></div></div>
  `;
}

// Reconstructed Suppliers/Companies View
function renderSuppliers(content) {
  content.innerHTML = `
    <div class="page-head"><div><h1>Companies</h1></div></div>
    <div class="card"><div class="tbl-wrap"><table>
      <thead><tr><th>Name</th><th>Phone</th><th style="text-align:right">Due</th></tr></thead>
      <tbody>${DB.suppliers.map(s=>{
        const st = supplierTotals(s.id);
        return `<tr>
          <td><b>${esc(s.name)}</b></td>
          <td>${s.phone || '—'}</td>
          <td style="text-align:right">${rs(st.total_due)}</td>
        </tr>`;
      }).join('')}</tbody>
    </table></div></div>
  `;
}

// Reconstructed My Shop View
function renderMyShop(content) {
  content.innerHTML = `
    <div class="page-head"><div><h1>My Shop</h1></div></div>
    <div class="card">
      <form id="shop-form" style="display:flex;flex-direction:column;gap:12px;max-width:500px">
        <div><label class="label">Shop Name</label><input class="input" name="shop_name" value="${esc(SETTINGS.shop_name)}"></div>
        <div><label class="label">Owner Name</label><input class="input" name="owner_name" value="${esc(SETTINGS.owner_name)}"></div>
        <div><label class="label">Phone</label><input class="input" name="phone" value="${esc(SETTINGS.phone)}"></div>
        <button class="btn btn-primary" id="save-shop">Save Settings</button>
      </form>
    </div>
  `;
  $('#shop-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    SETTINGS.shop_name = fd.get('shop_name');
    SETTINGS.owner_name = fd.get('owner_name');
    SETTINGS.phone = fd.get('phone');
    const ok = await saveSettings();
    if(ok) { toast('Settings saved', 'success'); renderLayout(); route(); }
  };
}

// Mobile Hamburger setup (ensures mobile nav works)
document.addEventListener('DOMContentLoaded', () => {
  // Add global click listener for modals to close
  document.body.addEventListener('click', (e) => {
    if(e.target.classList.contains('modal-overlay')) {
      e.target.remove();
    }
  });
});
