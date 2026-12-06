import { DB, SETTINGS } from './app.js';

export const $ = (s, r=document) => r.querySelector(s);
export const $$ = (s, r=document) => [...r.querySelectorAll(s)];
export const todayStr = () => new Date().toISOString().slice(0,10);
export const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const inr = n => { const num = Number(n||0); const neg = num<0; const s = Math.abs(num).toFixed(2); const parts = s.split('.'); let intPart = parts[0]; if(intPart.length>3){ const last3 = intPart.slice(-3); const rest = intPart.slice(0,-3); intPart = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3; } return (neg?'-':'') + intPart + '.' + parts[1]; };
export const rs = n => '₹' + inr(n);
export const fmtDate = d => { if(!d) return '-'; return new Date(String(d).slice(0,10)).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}); };
export const txDate = (r,k) => (r && (r[k] || (r.created_at ? r.created_at.slice(0,10) : ''))) || '';
export const txDT = (r,k) => { const d = txDate(r,k); return d ? fmtDate(d) + (r.tx_time ? ' ' + r.tx_time : '') : '-'; };
export const logoHtml = (size=36) => SETTINGS.logo ? `<img src="${SETTINGS.logo}" style="width:${size}px;height:${size}px;object-fit:contain;border-radius:8px">` : '🌾';
export const applyFavicon = () => { const link = document.querySelector('link[rel="icon"]') || document.createElement('link'); link.rel = 'icon'; link.href = SETTINGS.logo || "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🌾</text></svg>"; document.head.appendChild(link); };

export function toast(msg, type='info') {
  const el = document.createElement('div'); el.className = `toast toast-${type}`; el.textContent = msg;
  $('#toast-root').appendChild(el); setTimeout(() => el.remove(), 3200);
}

export function openModal(html, onMount) {
  const wrap = document.createElement('div'); wrap.className = 'modal-overlay';
  wrap.innerHTML = `<div class="modal">${html}</div>`;
  wrap.onclick = e => { if(e.target === wrap) wrap.remove(); };
  $('#modal-root').appendChild(wrap);
  if(onMount) onMount(wrap);
}
export const closeModal = () => $('#modal-root').innerHTML = '';

export function dateTimeFieldHTML(dateVal, timeVal, label) {
  return `<div class="grid-2">
    <div><label class="label">${label||'Date'} *</label><input class="input" type="date" name="tx_date" required value="${dateVal||todayStr()}"></div>
    <div><label class="label">Time</label><input class="input" type="time" name="tx_time" value="${timeVal||''}"></div>
  </div>`;
}

export function readDateTime(form) {
  const d = form.querySelector('[name="tx_date"]').value;
  return d ? { date: d, time: form.querySelector('[name="tx_time"]').value } : null;
}

export function searchSelectHTML(id, placeholder) {
  return `<div class="searchselect" id="${id}">
    <input type="text" class="input ss-input" placeholder="${placeholder}" autocomplete="off" style="padding-right:32px">
    <button type="button" class="ss-clear" style="display:none">×</button>
    <div class="ss-dropdown"></div><input type="hidden" class="ss-value">
  </div>`;
}

export function mountSearchSelect(rootEl, opts) {
  const input = rootEl.querySelector('.ss-input'), drop = rootEl.querySelector('.ss-dropdown');
  const clear = rootEl.querySelector('.ss-clear'), hidden = rootEl.querySelector('.ss-value');
  let items = opts.items || [];
  
  const render = (q) => {
    const filtered = items.filter(i => !q || i.searchText.includes(q.toLowerCase()));
    drop.innerHTML = filtered.length ? filtered.map((it,i) => `<div class="ss-item" data-idx="${i}">
      <div><div class="sname">${esc(it.label)}</div><div class="ssub">${esc(it.sublabel||'')}</div></div>
      <div class="smeta">${it.metaText||''}</div>
    </div>`).join('') : '<div class="ss-empty">No matches</div>';
    drop.classList.add('open');
    $$('.ss-item', drop).forEach(el => el.onclick = () => pick(filtered[parseInt(el.dataset.idx)]));
  };
  
  const pick = (it) => {
    if(!it) return;
    hidden.value = it.id; input.value = it.label; drop.classList.remove('open'); clear.style.display = 'block';
    if(opts.onSelect) opts.onSelect(it);
  };

  input.onfocus = () => render(input.value);
  input.oninput = () => { hidden.value = ''; clear.style.display = input.value ? 'block' : 'none'; render(input.value); };
  clear.onclick = (e) => { e.stopPropagation(); hidden.value = ''; input.value = ''; clear.style.display = 'none'; render(''); };
  rootEl.getValue = () => hidden.value;
  rootEl.setValue = id => { const it = items.find(x => x.id === id); if(it) pick(it); };
  rootEl.reset = () => { hidden.value = ''; input.value = ''; clear.style.display = 'none'; };
}

export function initGlobalSearch() {
  const input = $('#global-search-input'), drop = $('#global-search-dropdown');
  if(!input) return;
  input.oninput = e => {
    const q = e.target.value.toLowerCase().trim();
    if(!q) { drop.style.display = 'none'; return; }
    let res = [];
    DB.farmers.forEach(f => { if(f.name.toLowerCase().includes(q)) res.push({icon:'👨‍🌾', label:f.name, sub:'Farmer', url:`#/farmer/${f.id}`}); });
    DB.retailers.forEach(r => { if(r.name.toLowerCase().includes(q)) res.push({icon:'🏪', label:r.name, sub:'Retailer', url:`#/retailer/${r.id}`}); });
    DB.products.forEach(p => { if(p.name.toLowerCase().includes(q)) res.push({icon:'📦', label:p.name, sub:'Product', url:`#/products`}); });
    drop.innerHTML = res.slice(0,5).map(r => `<div class="gs-item" data-url="${r.url}"><span class="gs-icon">${r.icon}</span><div><div class="gs-label">${esc(r.label)}</div><div class="gs-sub">${esc(r.sub)}</div></div></div>`).join('');
    drop.style.display = 'block';
    $$('.gs-item', drop).forEach(el => el.onclick = () => { location.hash = el.dataset.url; input.value = ''; drop.style.display = 'none'; });
  };
}

export function toggleCalc() {
  const root = $('#calc-root');
  if(root.innerHTML) { root.innerHTML = ''; return; }
  let val = '0';
  const render = () => { root.innerHTML = `<div class="calc"><div class="calc-display">${val}</div><div class="calc-keys">${['7','8','9','/','4','5','6','*','1','2','3','-','0','.','=','+','C','⌫'].map(k=>`<button data-k="${k}" class="${['/','*','-','+','='].includes(k)?'op':''}">${k}</button>`).join('')}</div></div>`; };
  render();
  $$('#calc-root button').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if(k === 'C') val = '0'; else if(k === '⌫') val = val.slice(0,-1) || '0'; else if(k === '=') { try{ val = String(eval(val)); } catch{ val = 'Err'; } } else val = val === '0' ? k : val + k;
    render();
  });
}
