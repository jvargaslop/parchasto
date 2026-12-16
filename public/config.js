// Pega aquí los datos de Supabase (Project Settings > API). La anon key es pública por diseño; la seguridad la da RLS.
window.SUPABASE_URL = "https://bzdflduadbxkomywfelr.supabase.co";
window.SUPABASE_ANON_KEY = "sb_publishable_rCNcujMcdXe_m-O-KU-DBw_6F3mb-xP";
window.CURATOR_WA = "573158501046"; // WhatsApp de contacto
window.CATS = ["Música","Cultura","Teatro","Rumba","Deporte","Comunidad","Gastronomía"];
window.VENUES = {"Plaza de Nariño":[1.2136,-77.2811],"Teatro Imperial":[1.2143,-77.2800],"Parque Bolívar":[1.2152,-77.2785],"Parque Infantil":[1.2119,-77.2794],"Universidad de Nariño":[1.2285,-77.2980],"Unicentro":[1.2184,-77.2975],"Estadio Libertad":[1.2210,-77.2880]};
window.sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
window.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
