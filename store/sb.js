/* Art of Chopper: connection to the shop database (Supabase). The publishable key is meant to be public;
   what each visitor may read or write is enforced by the database's row-level security rules. */
window.AOC_SB_URL='https://xtgvlktkcysoawcgmcoj.supabase.co';
window.AOC_SB_KEY='sb_publishable_cqq9XSV7MGHvmfLRVpTdMw_mk--GoMx';
try{window.sb=window.supabase.createClient(window.AOC_SB_URL,window.AOC_SB_KEY,{auth:{persistSession:false}})}catch(_){window.sb=null}
