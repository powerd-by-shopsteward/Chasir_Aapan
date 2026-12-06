// ============================================================
// db.js — Database Operations & Supabase Auth
// ============================================================
import { sb, DB, SETTINGS, setSession, setSettings } from './app.js';
import { toast, applyFavicon } from './ui.js';

// 1. Sync All Data from Supabase
export async function syncDB() {
  const build = {
    farmers:                  () => sb.from('farmers').select('*').order('created_at',{ascending:false}),
    retailers:                () => sb.from('retailers').select('*').order('created_at',{ascending:false}),
    products:                 () => sb.from('products').select('*').order('name'),
    invoices:                 () => sb.from('invoices').select('*').order('invoice_date',{ascending:false}),
    invoice_items:            () => sb.from('invoice_items').select('*'),
    payments:                 () => sb.from('payments').select('*').order('payment_date',{ascending:false}),
    suppliers:                () => sb.from('suppliers').select('*').order('name'),
    supplier_invoices:        () => sb.from('supplier_invoices').select('*').order('bill_date',{ascending:false}),
    supplier_invoice_items:   () => sb.from('supplier_invoice_items').select('*'),
    supplier_payments:        () => sb.from('supplier_payments').select('*').order('payment_date',{ascending:false}),
    returns:                  () => sb.from('returns').select('*').order('return_date',{ascending:false}),
    expenses:                 () => sb.from('expenses').select('*').order('expense_date',{ascending:false})
  };

  async function fetchOne(name){
    const res = await build[name]();
    if(res.error) throw new Error(name + ' - ' + res.error.message);
    return res.data || [];
  }

  const names = Object.keys(build);
  const errors = [];

  // Pass 1: Parallel fetch
  let results = await Promise.allSettled(names.map(fetchOne));
  let failedNames = names.filter((_, i) => results[i].status === 'rejected');

  // Pass 2: Retry failed tables once
  if(failedNames.length){
    await new Promise(r => setTimeout(r, 600));
    const retries = await Promise.allSettled(failedNames.map(fetchOne));
    retries.forEach((r, i) => {
      const idx = names.indexOf(failedNames[i]);
      results[idx] = r;
    });
  }

  // Apply results to DB state
  results.forEach((r, i) => {
    const name = names[i];
    if(r.status === 'fulfilled'){
      DB[name] = r.value;
    } else {
      errors.push(r.reason.message);
    }
  });

  // Fetch Settings
  try {
    const sett = await sb.from('settings').select('*').eq('id',1).maybeSingle();
    if(sett.error) throw sett.error;
    if(sett.data){
      setSettings({
        shop_name:   sett.data.shop_name   || 'AgriDist',
        owner_name:  sett.data.owner_name  || 'Owner',
        address:     sett.data.address     || '',
        license:     sett.data.license     || '',
        upi:         sett.data.upi         || '',
        phone:       sett.data.phone       || '',
        email:       sett.data.email       || '',
        logo:        sett.data.logo        || '',
        gst_enabled: !!sett.data.gst_enabled,
        gst_number:  sett.data.gst_number  || '',
        gst_rate:    Number(sett.data.gst_rate) || 18
      });
    }
    applyFavicon();
  } catch(e) {
    errors.push('settings - ' + e.message);
  }

  if(errors.length){
    console.error('[syncDB] FAILED tables:', errors);
    toast('Could not load: ' + errors.join(' | '), 'error');
  }

  return { ok: errors.length === 0, errors };
}

// 2. Settings Management
export async function saveSettings() {
  const { error } = await sb.from('settings').upsert({
    id:1,
    shop_name:SETTINGS.shop_name, owner_name:SETTINGS.owner_name,
    address:SETTINGS.address, license:SETTINGS.license, upi:SETTINGS.upi,
    phone:SETTINGS.phone, email:SETTINGS.email, logo:SETTINGS.logo,
    gst_enabled:SETTINGS.gst_enabled, gst_number:SETTINGS.gst_number, gst_rate:SETTINGS.gst_rate,
    updated_at:new Date().toISOString()
  });
  if(error){ toast('Save failed: ' + error.message, 'error'); return false; }
  return true;
}

// 3. Authentication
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
  location.hash = '#/';
  location.reload(); // Simple way to flush app state
}

// 4. Inventory Management
export async function adjustStock(productId, delta) {
  const { data: fresh, error: fe } = await sb.from('products').select('stock').eq('id', productId).single();
  if(fe || !fresh) return false;
  const newStock = Number(fresh.stock) + Number(delta);
  const { error } = await sb.from('products').update({ stock: newStock }).eq('id', productId);
  return !error;
}
