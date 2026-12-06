// ============================================================
// app.js — Entry Point, Config, and Global State
// ============================================================

// 1. Supabase Configuration (Paste your credentials here)
const SUPABASE_URL = 'https://mpkjprhrlpaviqznnnct.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_l5ElsZj9k0EFvlS3N8uYGw_0WEEoZHe';
export const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 2. Constants
export const BASE_UNITS = ['kg','gram','ton','quintal','ml','lit','piece'];
export const PACK_UNITS = ['bottle','bag','pack','box','sack','pouch','sachet','tin','tube','can','jar','dozen','piece'];
export const SUP_CATS = ['Fertilizer','Pesticide','Seed','Equipment','Other'];
export const PRODUCT_CATS = ['Insecticide','Fungicide','Herbicide','Spreader','PGR','Bio stimulant','Fertilizer','Micro Nutrient','Seed','Other'];

// 3. Global State
export let SETTINGS = {
  shop_name:'AgriDist', owner_name:'Owner', address:'', license:'',
  upi:'', phone:'', email:'', logo:'',
  gst_enabled:false, gst_number:'', gst_rate:18
};
export let SESSION = null;
export let charts = [];

export const DB = {
  farmers:[], retailers:[], products:[], invoices:[], invoice_items:[],
  payments:[], suppliers:[], supplier_invoices:[], supplier_invoice_items:[],
  supplier_payments:[], returns:[], expenses:[], settings:null
};

// Setters for ES module mutable bindings
export function setSession(s) { SESSION = s; }
export function setSettings(s) { SETTINGS = s; }

// 4. Import Core Modules
import { initAuth, syncDB } from './db.js';
import { route } from './router.js';

// 5. Initialize App
async function startApp() {
  // Check authentication
  await initAuth();
  
  // If logged in, fetch database
  if (SESSION) {
    await syncDB();
  }
  
  // Render UI based on current hash route
  route();
}

// Boot the app
startApp();
