/* Player profiles: where the hub finds the database. These two values are public on purpose
   (the browser has to send them); the database only answers through its gn_* functions, which
   check PINs and sign-ins themselves. The secret results key lives only on the game servers.
   Leave url empty to switch profiles off: the button hides and games stay guest-only. */
window.GN_PROFILES = {
  url: 'https://ptogfkqfmgibjxyobryf.supabase.co',
  key: 'sb_publishable_lWWXASaMVdpiTm9lmwC59g_sK8KamIw',   // publishable (anon) key
  google: false   // true once Google sign-in is set up in Supabase
};
