// ============================================================
// ui.js — Utilities, Formatters, Components, and Calculators
// ============================================================
import { DB, SETTINGS } from './app.js';

/* ============================================================
   1. FORMATTING & UTILITIES
   ============================================================ */
export const $ = (s, r=document) => r.querySelector(s);
export const $$ = (s, r=document) => [...r.querySelectorAll(s)];
export const todayStr = () => new Date().toISOString().slice(0,10);
export const isFuture = d => d && d > todayStr();
export const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function inr(n){
  const num = Number(n||0); const neg = num<0; const s = Math.abs(num).toFixed(2);
  const parts = s.split('.'); let intPart = parts[0]; const decPart = parts[1];
  if(intPart.length>3){
    const last3 = intPart.slice(-3); const rest = intPart.slice(0,-3);
    intPart = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
  }
  return (neg?'-':'') + intPart + '.' + decPart;
}
export const rs = n => '₹' + inr(n);
export const fmtNum = n => { const v = Number(n||0); return v%1===0 ? String(v) : v.toFixed(2); };
export const fmtDate = d => { if(!d) return '-'; const s = String(d).slice(0,10); return new Date(s).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}); };
export const txDate = (r,k) => (r && (r[k] || (r.created_at ? r.created_at.slice(0,10) : ''))) || '';
export const txDT = (r,k) => { if(!r) return '-'; const d = txDate(r,k); if(!d) return '-'; return fmtDate(d) + (r.tx_time ? ' ' + r.tx_time : ''); };
export const enteredOn = r => { if(!r||!r.created_at) return ''; const d = new Date(r.created_at); return 'Entered: ' + d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) + ' ' + d.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}); };

export function logoHtml(size=36){
  if(SETTINGS.logo) return `<img src="${SETTINGS.logo}" style="width:${size}px;height:${size}px;object-fit:contain;border-radius:8px" alt="logo">`;
  return '🌾';
}
export function applyFavicon(){
  const link = document.querySelector('link[rel="icon"]') || (()=>{const l=document.createElement('link');l.rel='icon';document.head.appendChild(l);return l;})();
  link.href = SETTINGS.logo || "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🌾</text></svg>";
}

/* ============================================================
   2. DATA MATH & LOGIC
   ============================================================ */
export function partyStats(partyId, partyType){
  const invs = DB.invoices.filter(i => i.party_id === partyId && i.party_type === partyType);
  const pays = DB.payments.filter(p => p.party_id === partyId && p.party_type === partyType);
  const total_bought = invs.reduce((s,i)=>s+Number(i.total||0),0);
  const total_paid = pays.reduce((s,p)=>s+Number(p.amount||0),0) + invs.reduce((s,i)=>s+Number(i.paid||0),0);
  const due = Math.max(0, total_bought - total_paid);
  return { total_bought, total_paid, due };
}

export function computeRating(stats){
  if(!stats.total_bought || Number(stats.total_bought)===0) return 5;
  const ratio = Number(stats.total_paid)/Number(stats.total_bought);
  let score = ratio*5;
  if(Number(stats.due)>0){
    const d = Number(stats.due)/Number(stats.total_bought);
    if(d>0.5) score -= 1.5; else if(d>0.25) score -= 0.8;
  }
  return Math.max(1, Math.min(5, Math.round(score*10)/10));
}

export function supplierTotals(sid){
  const sup = DB.suppliers.find(s=>s.id===sid);
  const bills = DB.supplier_invoices.filter(b=>b.supplier_id===sid);
  const pays = DB.supplier_payments.filter(p=>p.supplier_id===sid);
  const total_purchase = bills.reduce((s,b)=>s+Number(b.total||0),0);
  const bill_paid = bills.reduce((s,b)=>s+Number(b.paid||0),0);
  const extra_paid = pays.reduce((s,p)=>s+Number(p.amount||0),0);
  const total_paid = bill_paid + extra_paid;
  const opening = Number(sup?.opening_balance||0);
  const total_due = Math.max(0, opening + total_purchase - total_paid);
  return { total_purchase, total_paid, total_due, bill_paid, extra_paid, opening };
}

export function nextInvoiceNo(partyType){
  const prefix = partyType === 'retailer' ? 'RT-' : 'FR-';
  let max = 0;
  DB.invoices.forEach(inv=>{
    if(inv.party_type !== partyType) return;
    const no = String(inv.invoice_no || '');
    if(!no.startsWith(prefix)) return;
    const m = no.match(/(\d+)/);
    if(m){ const n = parseInt(m[1]); if(n > max) max = n; }
  });
  return prefix + String(max + 1).padStart(4, '0');
}

/* ============================================================
   3. PRODUCT HELPERS
   ============================================================ */
export function productDisplay(p){
  if(p.dual){
    const packs = p.pack_size ? Number(p.stock)/Number(p.pack_size) : 0;
    const packStr = fmtNum(packs) + ' ' + p.pack_unit + (packs===1?'':'s');
    const baseStr = fmtNum(p.stock) + ' ' + p.base_unit;
    const primaryIsPack = p.primary_unit === 'pack_unit';
    const primary = primaryIsPack ? packStr : baseStr;
    const secondary = primaryIsPack ? baseStr : packStr;
    return { primary, secondary, stockLabel:primary, fullText: primary + ' (' + secondary + ')', subline: fmtNum(p.pack_size) + ' ' + p.base_unit + ' / ' + p.pack_unit };
  }
  const str = fmtNum(p.stock) + ' ' + p.unit;
  return { primary:str, secondary:'', stockLabel:str, fullText:str, subline:'Cost ₹' + fmtNum(p.cost||0) + '/' + p.unit };
}

export const isLowStock = p => Number(p.stock) <= Number(p.low_stock_alert);
export const isOutOfStock = p => Number(p.stock) <= 0;

export function stockBadge(p){
  if(isOutOfStock(p)) return '<span class="chip chip-gray">OUT</span>';
  if(isLowStock(p)) return '<span class="chip chip-red">LOW</span>';
  return '<span class="chip chip-green">OK</span>';
}

export function productLineLabel(line){
  if(line.dual){
    if(line.unit === line.pack_unit) return line.product_name + ' — ' + fmtNum(line.pack_size) + ' ' + line.base_unit + ' (' + line.pack_unit + ')';
    return line.product_name + ' — ' + line.unit;
  }
  return line.product_name + (line.unit ? ' — ' + line.unit : '');
}

export function lineDeductBaseQty(line){
  if(line.dual && line.unit === line.pack_unit) return Number(line.qty) * Number(line.pack_size);
  return Number(line.qty);
}

export function checkStock(lines){
  for(const l of lines){
    const p = DB.products.find(x => x.id === l.product_id);
    if(!p) continue;
    const need = lineDeductBaseQty(l);
    if(Number(p.stock) < need){
      const unit = (p.dual?p.base_unit:p.unit);
      return { ok:false, productName:p.name, need, available:Number(p.stock), unit };
    }
  }
  return { ok:true };
}

/* ============================================================
   4. UI COMPONENTS (Modals, Toasts, Forms)
   ============================================================ */
export function toast(msg, type='info'){
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  el.textContent = msg;
  $('#toast-root').appendChild(el);
  setTimeout(()=>el.remove(), 3200);
}

export function openModal(html, onMount){
  const root = $('#modal-root');
  const wrapper = document.createElement('div');
  wrapper.className = 'modal-overlay';
  wrapper.innerHTML = `<div class="modal t-resize">${html}</div>`;
  wrapper.addEventListener('click', e => { if(e.target === wrapper) closeModal(wrapper); });
  root.appendChild(wrapper);
  if(onMount) onMount(wrapper);
  return wrapper;
}

export function closeModal(el){
  const root = $('#modal-root');
  if(el && el.parentNode === root) root.removeChild(el);
  else {
    const last = root.lastElementChild;
    if(last) root.removeChild(last);
  }
}

export const confirmDlg = (msg,title) => confirm((title?title+'\n\n':'') + msg);

export function dateTimeFieldHTML(dateVal,timeVal,label){
  const today = todayStr();
  return `<div class="grid-2">
    <div><label class="label">${label||'Date'} *</label><input class="input" type="date" name="tx_date" required max="${today}" value="${dateVal||today}"></div>
    <div><label class="label">Time (optional)</label><input class="input" type="time" name="tx_time" value="${timeVal||''}"></div>
  </div>`;
}

export function readDateTime(form){
  const dEl = form.querySelector('input[name="tx_date"]');
  const tEl = form.querySelector('input[name="tx_time"]');
  const d = dEl ? dEl.value : '';
  const tm = (tEl && tEl.value ? tEl.value : '').trim();
  if(!d){ toast('Please pick a date','error'); return null; }
  if(isFuture(d)){ toast('Future dates are not allowed','error'); return null; }
  return { date:d, time:tm };
}

/* ============================================================
   5. SEARCH SELECT COMPONENT
   ============================================================ */
export function searchSelectHTML(id, placeholder){
  return `<div class="searchselect" id="${id}">
    <input type="text" class="input ss-input" placeholder="${placeholder||'Search...'}" autocomplete="off" style="padding-right:32px">
    <button type="button" class="ss-clear" style="display:none">×</button>
    <div class="ss-dropdown"></div>
    <input type="hidden" class="ss-value" value="">
  </div>`;
}

export function mountSearchSelect(rootEl, opts){
  const input = rootEl.querySelector('.ss-input');
  const dropdown = rootEl.querySelector('.ss-dropdown');
  const clearBtn = rootEl.querySelector('.ss-clear');
  const hidden = rootEl.querySelector('.ss-value');
  let activeIdx = -1;
  let filtered = [];
  let items = opts.items || [];

  function render(query){
    const q = (query||'').toLowerCase().trim();
    filtered = items.filter(it => !q || it.searchText.toLowerCase().includes(q));
    let html = '';
    if(!filtered.length){
      html = '<div class="ss-empty">No matches found</div>';
    } else {
      html = filtered.map((it,i)=>`<div class="ss-item ${i===activeIdx?'active':''}" data-idx="${i}">
        <div style="flex:1;min-width:0;overflow:hidden">
          <div class="sname">${esc(it.label)}</div>
          ${it.sublabel?`<div class="ssub">${esc(it.sublabel)}</div>`:''}
        </div>
        <div class="smeta">
          ${it.dueText?`<div class="due">${esc(it.dueText)}</div>`:''}
          ${it.metaText?`<div>${esc(it.metaText)}</div>`:''}
        </div>
      </div>`).join('');
    }
    if(opts.allowAdd) html += `<div class="ss-add">+ Add new</div>`;
    dropdown.innerHTML = html;
    dropdown.classList.add('open');
    dropdown.querySelectorAll('.ss-item').forEach(el=>{ el.onclick = ()=> pick(parseInt(el.dataset.idx)); });
    const addEl = dropdown.querySelector('.ss-add');
    if(addEl) addEl.onclick = ()=>{ dropdown.classList.remove('open'); if(opts.onAdd) opts.onAdd(); };
  }

  function pick(i){
    const it = filtered[i];
    if(!it) return;
    hidden.value = it.id;
    input.value = it.label + (it.sublabel ? ' — ' + it.sublabel : '');
    dropdown.classList.remove('open');
    clearBtn.style.display = 'block';
    if(opts.onSelect) opts.onSelect(it);
  }

  function clear(){
    hidden.value = '';
    input.value = '';
    clearBtn.style.display = 'none';
    if(opts.onSelect) opts.onSelect(null);
  }

  input.addEventListener('focus', ()=> render(input.value.replace(/ — .*$/,'').trim()));
  input.addEventListener('input', ()=>{
    activeIdx = -1; hidden.value = '';
    clearBtn.style.display = input.value ? 'block' : 'none';
    render(input.value);
  });
  input.addEventListener('keydown', e=>{
    if(!dropdown.classList.contains('open')) return;
    if(e.key === 'ArrowDown'){ e.preventDefault(); activeIdx = Math.min(activeIdx+1, filtered.length-1); render(input.value); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); activeIdx = Math.max(activeIdx-1, 0); render(input.value); }
    else if(e.key === 'Enter'){ e.preventDefault(); if(activeIdx>=0) pick(activeIdx); }
    else if(e.key === 'Escape'){ dropdown.classList.remove('open'); }
  });
  clearBtn.onclick = e => { e.stopPropagation(); clear(); input.focus(); };
  document.addEventListener('click', e=>{ if(!rootEl.contains(e.target)) dropdown.classList.remove('open'); });

  rootEl.getValue = () => hidden.value;
  rootEl.setItems = list => { items = list; };
  rootEl.setValue = id => {
    const it = items.find(x => x.id === id);
    if(it){ hidden.value = id; input.value = it.label + (it.sublabel ? ' — ' + it.sublabel : ''); clearBtn.style.display = 'block'; }
  };
  rootEl.reset = clear;
  return rootEl;
}

/* ============================================================
   6. SEARCH SELECT OPTION BUILDERS
   ============================================================ */
export function partyToOption(p, type){
  const st = partyStats(p.id, type);
  return {
    id: p.id, label: p.name, sublabel: p.phone || '',
    searchText: (p.name + ' ' + (p.phone||'') + ' ' + (p.address||'')).toLowerCase(),
    dueText: st.due > 0 ? 'Due ' + rs(st.due) : '', metaText: ''
  };
}

export function invoiceToOption(i){
  const party = i.party_type === 'retailer' ? DB.retailers.find(x=>x.id===i.party_id) : DB.farmers.find(x=>x.id===i.party_id);
  return {
    id: i.id, label: i.invoice_no + ' — ' + (party?.name || '—'),
    sublabel: txDT(i,'invoice_date') + '   ' + rs(i.total) + (Number(i.due)>0 ? '   Due ' + rs(i.due) : ''),
    searchText: (i.invoice_no + ' ' + (party?.name||'') + ' ' + (party?.phone||'')).toLowerCase(),
    dueText: Number(i.due) > 0 ? 'Due ' + rs(i.due) : '',
    metaText: i.party_type === 'retailer' ? 'Retailer' : 'Farmer'
  };
}

export function productToOption(p){
  const d = productDisplay(p);
  return {
    id: p.id, label: p.name,
    sublabel: d.subline + '   Stock ' + d.stockLabel,
    searchText: (p.name + ' ' + (p.category||'') + ' ' + (p.unit||'') + ' ' + (p.base_unit||'') + ' ' + (p.pack_unit||'') + ' ' + (p.pack_size||'')).toLowerCase(),
    dueText: isLowStock(p) ? 'LOW STOCK' : '',
    metaText: d.stockLabel
  };
}

/* ============================================================
   7. GLOBAL SEARCH & CALCULATOR
   ============================================================ */
export function initGlobalSearch() {
  const searchInput = $('#global-search-input');
  const searchDropdown = $('#global-search-dropdown');
  
  if(!searchInput || !searchDropdown) return;

  searchInput.oninput = (e) => {
    const q = e.target.value.toLowerCase().trim();
    if(!q) { searchDropdown.style.display = 'none'; return; }

    let results = [];

    DB.farmers.forEach(f => {
      if(f.name.toLowerCase().includes(q) || (f.phone && f.phone.includes(q))) {
        results.push({ icon: '👨‍🌾', label: f.name, sub: 'Farmer · ' + (f.phone || 'No phone'), url: `#/farmer/${f.id}` });
      }
    });

    DB.retailers.forEach(r => {
      if(r.name.toLowerCase().includes(q) || (r.phone && r.phone.includes(q))) {
        results.push({ icon: '🏪', label: r.name, sub: 'Retailer · ' + (r.phone || 'No phone'), url: `#/retailer/${r.id}` });
      }
    });

    DB.products.forEach(p => {
      if(p.name.toLowerCase().includes(q)) {
        results.push({ icon: '📦', label: p.name, sub: 'Product · Stock: ' + p.stock, url: `#/products` });
      }
    });

    DB.invoices.forEach(i => {
      if(i.invoice_no.toLowerCase().includes(q)) {
        results.push({ icon: '📄', label: i.invoice_no, sub: 'Invoice · ' + fmtDate(i.invoice_date), url: `#/invoice/${i.id}` });
      }
    });

    results = results.slice(0, 8);

    if(results.length === 0) {
      searchDropdown.innerHTML = '<div style="padding:16px;text-align:center;color:var(--text-3);font-size:13px">No results found for "' + esc(q) + '"</div>';
    } else {
      searchDropdown.innerHTML = results.map(r => `
        <div class="gs-item" data-url="${r.url}">
          <div style="display:flex; align-items:center; gap:10px;">
            <span style="font-size:16px">${r.icon}</span>
            <div>
              <div style="font-size:13px; font-weight:600; color:var(--text)">${esc(r.label)}</div>
              <div style="font-size:11px; color:var(--text-2)">${esc(r.sub)}</div>
            </div>
          </div>
        </div>
      `).join('');
      
      $$('.gs-item', searchDropdown).forEach(el => {
        el.onclick = () => {
          location.hash = el.dataset.url;
          searchInput.value = '';
          searchDropdown.style.display = 'none';
        };
      });
    }
    searchDropdown.style.display = 'block';
  };

  document.addEventListener('click', (e) => {
    if(!e.target.closest('.topbar-search')) {
      searchDropdown.style.display = 'none';
    }
  });
}

let calcOpen = false;
export function toggleCalc(){
  calcOpen = !calcOpen;
  const root = $('#calc-root');
  if(!calcOpen){ root.innerHTML = ''; return; }
  let val = '0';

  const render = ()=>{
    root.innerHTML = `<div class="calc">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <span style="font-size:13px;font-weight:600">Calculator</span>
        <button class="btn btn-ghost btn-sm" id="calc-close">✕</button>
      </div>
      <div class="calc-display">${val}</div>
      <div class="calc-keys">
        ${['7','8','9','/','4','5','6','*','1','2','3','-','0','.','=','+','C','⌫'].map(k=>{
          const op = ['/','*','-','+','='].includes(k) ? 'op' : '';
          return `<button class="${op}" data-k="${k}">${k}</button>`;
        }).join('')}
      </div>
    </div>`;
    $('#calc-close').onclick = toggleCalc;
    $$('#calc-root button[data-k]').forEach(b=>b.onclick = ()=>push(b.dataset.k));
  };

  const push = k => {
    if(k === 'C') val = '0';
    else if(k === '⌫') val = val.length>1 ? val.slice(0,-1) : '0';
    else if(k === '='){
      try{ val = String(Function('"use strict";return ('+val+')')()); }
      catch{ val = 'Err'; }
    }
    else val = val === '0' ? k : val + k;
    render();
  };

  render();
}
