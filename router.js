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

  // BUG FIX: Grab the content element AFTER the layout is rendered
  const content = $('#content');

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
      location.reload(); 
    } catch(err) {
      errEl.textContent = err.message; errEl.style.display = 'block';
      btn.disabled = false; btn.textContent = 'Sign In';
    }
  };
}

function renderDashboard(content) {
  const inv = DB.invoices || [];
  const totalSales = inv.reduce((s,i)=>s+Number(i.total||0),0);
  const today = todayStr();
  const todaySales = inv.filter(i=>txDate(i,'invoice_date')===today).reduce((s,i)=>s+Number(i.total||0),0);

  let farmerDue = 0; (DB.farmers||[]).forEach(f => farmerDue += partyStats(f.id,'farmer').due);
  let retailerDue = 0; (DB.retailers||[]).forEach(r => retailerDue += partyStats(r.id,'retailer').due);
  const supDue = (DB.suppliers||[]).reduce((s,x)=>s+supplierTotals(x.id).total_due,0);
  const stockValue = (DB.products||[]).reduce((s,p)=>s + (Number(p.stock)||0) * (Number(p.cost)||0), 0);
  const low = (DB.products||[]).filter(p=>isLowStock(p));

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
            <div style="font-size:24px;font-weight:700;margin-top:4px">${(DB.retailers||[]).length}</div>
          </div>
          <div style="padding:14px;background:#f0fdf4;border-radius:10px;border:1px solid #bbf7d0">
            <div style="font-size:11px;color:#15803d;font-weight:600;text-transform:uppercase">Farmers</div>
            <div style="font-size:24px;font-weight:700;margin-top:4px">${(DB.farmers||[]).length}</div>
          </div>
          <div style="padding:14px;background:var(--amber-bg);border-radius:10px;border:1px solid #fde68a">
            <div style="font-size:11px;color:#b45309;font-weight:600;text-transform:uppercase">Companies</div>
            <div style="font-size:24px;font-weight:700;margin-top:4px">${(DB.suppliers||[]).length}</div>
          </div>
        </div>
      </div>
    </div>
  `;

  const map = {};
  inv.forEach(i=>{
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
