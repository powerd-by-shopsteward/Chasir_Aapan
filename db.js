import { sb, DB, SETTINGS, setSession, setSettings } from './app.js';
import { toast, applyFavicon } from './ui.js';

export async function syncDB() {
  const build = {
    farmers: () => sb.from('farmers').select('*').order('created_at',{ascending:false}),
    retailers: () => sb.from('retailers').select('*').order('created_at',{ascending:false}),
    products: () => sb.from('products').select('*').order('name'),
    invoices: () => sb.from('invoices').select('*').order('invoice_date',{ascending:false}),
    invoice_items: () => sb.from('invoice_items').select('*'),
    payments: () => sb.from('payments').select('*').order('payment_date',{ascending:false}),
    suppliers: () => sb.from('suppliers').select('*').order('name'),
    supplier_invoices: () => sb.from('supplier_invoices').select('*').order('bill_date',{ascending:false}),
    supplier_invoice_items: () => sb.from('supplier_invoice_items').select('*'),
    supplier_payments: () => sb.from('supplier_payments').select('*').order('payment_date',{ascending:false}),
    returns: () => sb.from('returns').select('*').order('return_date',{ascending:false}),
    expenses: () => sb.from('expenses').select('*').order('expense_date',{ascending:false})
  };
  const names = Object.keys(build);
  const results = await Promise.allSettled(names.map(n => build[n]()));
  const errors = [];
  results.forEach((r, i) => { if(r.status === 'fulfilled') DB[names[i]] = r.value.data || []; else errors.push(r.reason.message); });

  try {
    const sett = await sb.from('settings').select('*').eq('id',1).maybeSingle();
    if(sett.data) setSettings({ ...SETTINGS, ...sett.data });
    applyFavicon();
  } catch(e) { errors.push(e.message); }
  if(errors.length) toast('Load Error: ' + errors[0], 'error');
}

export async function saveSettings() {
  const { error } = await sb.from('settings').upsert({ id:1, shop_name:SETTINGS.shop_name, owner_name:SETTINGS.owner_name, phone:SETTINGS.phone });
  if(error) { toast('Save failed', 'error'); return false; }
  return true;
}

export async function initAuth() {
  const { data:{ session } } = await sb.auth.getSession();
  setSession(session);
  sb.auth.onAuthStateChange((_e, s) => { setSession(s); });
}

export async function login(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if(error) throw error;
  const { data:{ session } } = await sb.auth.getSession();
  setSession(session);
}

export async function logout() {
  await sb.auth.signOut();
  setSession(null);
  location.reload();
}

export async function adjustStock(productId, delta) {
  const { data } = await sb.from('products').select('stock').eq('id', productId).single();
  if(data) await sb.from('products').update({ stock: Number(data.stock) + Number(delta) }).eq('id', productId);
}
