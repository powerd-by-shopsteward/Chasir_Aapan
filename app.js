const SUPABASE_URL = 'https://mpkjprhrlpaviqznnnct.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_l5ElsZj9k0EFvlS3N8uYGw_0WEEoZHe';
export const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export let SETTINGS = { shop_name:'AgriDist', owner_name:'Owner', address:'', license:'', upi:'', phone:'', email:'', logo:'', gst_enabled:false, gst_number:'', gst_rate:18 };
export let SESSION = null;
export const DB = { farmers:[], retailers:[], products:[], invoices:[], invoice_items:[], payments:[], suppliers:[], supplier_invoices:[], supplier_invoice_items:[], supplier_payments:[], returns:[], expenses:[] };

export function setSession(s) { SESSION = s; }
export function setSettings(s) { SETTINGS = s; }

import { initAuth, syncDB } from './db.js';
import { route } from './router.js';

async function startApp() {
  try {
    await initAuth();
    if (SESSION) { await syncDB(); }
    route();
  } catch (err) {
    document.getElementById('app').innerHTML = `<div style="padding:40px;text-align:center;color:red;font-family:sans-serif;"><h2>Connection Failed</h2><p>${err.message}</p></div>`;
  }
}
startApp();
