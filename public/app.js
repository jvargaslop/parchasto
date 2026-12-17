const $ = i => document.getElementById(i), CENTER = [1.2136, -77.2811];
const DEMO_MODE = SUPABASE_URL.includes("TU-PROYECTO");
const COLORS = [["#7657f6", "#c7ff55"], ["#292d36", "#7657f6"], ["#4a32b8", "#c7ff55"], ["#c7ff55", "#7657f6"]];
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 6-8 11-8 11z"/></svg>';

/* ---------- fechas y utilidades ---------- */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const iso = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
const pd = s => { const [y, m, d] = s.split("-"); return new Date(y, m - 1, d); };
const fmt = (s, o = { weekday: "long", day: "numeric", month: "long" }) => pd(s).toLocaleDateString("es-CO", o);
const short = s => fmt(s, { day: "numeric", month: "short" });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const money = p => p == null ? "Por confirmar" : p > 0 ? "$" + Number(p).toLocaleString("es-CO") : "Gratis";
const hour = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m ? `${(m[1] % 12) || 12}:${m[2]} ${m[1] < 12 ? "a. m." : "p. m."}` : (t || "Por confirmar"); };
const endOf = e => e.end_date || e.date;
const dates = e => endOf(e) === e.date ? cap(fmt(e.date)) : `Del ${short(e.date)} al ${short(endOf(e))}`;
const startFrom = e => e.date < iso() ? iso() : e.date; // los que ya empezaron cuentan como de hoy
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const flyerURL = e => /^(https:\/\/|data:image\/)/.test(e.flyer_url || "") ? e.flyer_url : null;
const color = e => COLORS[Math.max(0, CATS.indexOf(e.category)) % COLORS.length];
const hav = (a, b) => { const r = Math.PI / 180, x = (b[0] - a[0]) * r, y = (b[1] - a[1]) * r, q = Math.sin(x / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(y / 2) ** 2; return 12742 * Math.asin(Math.sqrt(q)); };
const dist = e => S.pos && e.lat != null ? hav(S.pos, [e.lat, e.lng]) : null;

// Viernes a domingo de la semana en curso (si ya es sábado o domingo, lo que queda).
function weekend() {
  const day = new Date().getDay();
  if (day === 0) return [iso(), iso()];
  return [iso(Math.max(0, 5 - day)), iso(7 - day)];
}
const WHEN = () => [["Hoy", iso(), iso()], ["Mañana", iso(1), iso(1)], ["Este finde", ...weekend()], ["Próximos 7 días", iso(), iso(6)]];

/* ---------- estado ---------- */
const S = { v: "lista", map: false, q: "", from: "", to: "", cats: new Set(), free: false, pos: null, month: new Date() };
let EV = [], loaded = false, failed = false, map = null, miniMap = null, listScroll = 0;
let FAV = new Set();
try { FAV = new Set(JSON.parse(localStorage.getItem("parchasto:fav")) || []); } catch {}

function demoEvents() {
  const ev = (id, name, n, time, venue, category, price, description) => ({ id: "demo-" + id, name, date: iso(n), time, venue, category, price, description });
  return [
    ev(1, "Noche de rock andino", 0, "20:00", "Teatro Imperial", "Música", 25000, "Tres bandas locales en una sola noche."),
    ev(2, "Feria de sabores nariñenses", 2, "10:00", "Plaza de Nariño", "Gastronomía", 0, "Cocinas tradicionales, café de la región y postres."),
    ev(3, "Teatro bajo las estrellas", 3, "18:30", "Parque Bolívar", "Teatro", 12000, "Función al aire libre para toda la familia."),
    ev(4, "Carrera por el Galeras", 4, "07:00", "Estadio Libertad", "Deporte", 35000, "Recorridos de 5K y 10K."),
    ev(5, "Taller de barniz de Pasto", 8, "15:00", "Universidad de Nariño", "Cultura", 0, "Aprende los primeros pasos de la técnica."),
    ev(6, "Mercado de emprendedores", 11, "11:00", "Parque Infantil", "Comunidad", 0, "Diseño, comida y música en vivo.")
  ];
}
const geo = e => { if (e.lat == null && VENUES[e.venue]) [e.lat, e.lng] = VENUES[e.venue]; return e; };

async function load() {
  if (DEMO_MODE) { EV = demoEvents().map(geo); $("demo").hidden = false; }
  else {
    try {
      const { data, error } = await sb.from("events").select("*").eq("status", "approved").or(`end_date.gte.${iso()},and(end_date.is.null,date.gte.${iso()})`).order("date").order("time");
      if (error) throw error;
      EV = data.map(geo);
    } catch { failed = true; }
  }
  loaded = true; route();
}

/* ---------- filtros ---------- */
function list() {
  const q = norm(S.q.trim());
  return EV.filter(e =>
    (!S.from || endOf(e) >= S.from) && (!S.to || e.date <= S.to) &&
    (!S.cats.size || S.cats.has(e.category)) && (!S.free || e.price == 0) &&
    (S.v !== "fav" || FAV.has(e.id)) &&
    (!q || norm(`${e.name} ${e.venue} ${e.category} ${e.description || ""}`).includes(q))
  ).sort((a, b) => (S.pos ? (dist(a) ?? 1e9) - (dist(b) ?? 1e9) : 0) || (startFrom(a) + (a.time || "")).localeCompare(startFrom(b) + (b.time || "")));
}
const activeCount = () => (S.from || S.to ? 1 : 0) + S.cats.size + (S.free ? 1 : 0);
function resetFilters() { Object.assign(S, { q: "", from: "", to: "", free: false }); S.cats.clear(); $("q").value = ""; }
const chip = (label, on, attr) => `<button type="button" class="chip" aria-pressed="${on}" ${attr}>${esc(label)}</button>`;
const whenChips = () => WHEN().map(([t, a, b]) => chip(t, S.from === a && S.to === b, `data-from="${a}" data-to="${b}"`)).join("");
const catChips = () => CATS.map(c => chip(c, S.cats.has(c), `data-cat="${esc(c)}"`)).join("");

/* ---------- lista ---------- */
function art(e, extra = "") {
  const u = flyerURL(e);
  return u ? `<img class="art" src="${esc(u)}" alt="" loading="lazy">` : `<div class="art auto" style="--c:${color(e)[0]};--dot:${color(e)[1]}">${extra}</div>`;
}
const heart = e => `<button type="button" class="heart" data-fav="${esc(e.id)}" aria-pressed="${FAV.has(e.id)}" aria-label="Guardar ${esc(e.name)}">${HEART}</button>`;
function badge(e) {
  const month = s => fmt(s, { month: "short" }).replace(".", ""), end = endOf(e);
  if (end === e.date) return `<b>${pd(e.date).getDate()}</b><span>${month(e.date)}</span>`;
  if (e.date < iso()) return `<b>${pd(end).getDate()}</b><span>hasta ${month(end)}</span>`;
  return `<b>${pd(e.date).getDate()}-${pd(end).getDate()}</b><span>${month(end)}</span>`;
}
function card(e) {
  const d = dist(e);
  return `<article class="card"><a href="?evento=${encodeURIComponent(e.id)}" data-ev="${esc(e.id)}">
    ${art(e)}<div class="shade"></div>
    <div class="date">${badge(e)}</div>
    ${e.price == null ? "" : `<div class="price${e.price == 0 ? " free" : ""}">${money(e.price)}</div>`}
    <div class="info"><div class="cat">${esc(e.category)}</div><h2>${esc(e.name)}</h2>
    <div class="where">${d != null ? d.toFixed(1) + " km, " : ""}${esc(e.venue)}</div></div></a>${heart(e)}</article>`;
}
const empty = (title, text, button = "") => `<div class="empty"><strong>${title}</strong>${text}<br>${button}</div>`;
function cards(x) {
  if (x.length) return `<div class="grid">${x.map(card).join("")}</div>`;
  if (activeCount() || S.q) return empty("Nada con esos filtros", "Prueba otra fecha u otro tipo de plan.", '<button class="btn" data-reset>Quitar filtros</button>');
  if (S.v === "fav") return empty("Aún no guardas planes", "Toca el corazón de un evento para tenerlo a mano.");
  return empty("Todavía no hay planes publicados", "¿Tienes uno? Compártelo con la ciudad.", '<button class="btn" data-publish>Publicar plan</button>');
}
function calendar() {
  const y = S.month.getFullYear(), m = S.month.getMonth(), off = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
  let h = `<div class="cal"><div class="mh"><button data-month="-1" aria-label="Mes anterior">‹</button>${cap(S.month.toLocaleDateString("es-CO", { month: "long", year: "numeric" }))}<button data-month="1" aria-label="Mes siguiente">›</button></div><div class="days">` + ["L", "M", "X", "J", "V", "S", "D"].map(d => `<b>${d}</b>`).join("") + "<div></div>".repeat(off);
  for (let d = 1; d <= n; d++) {
    const s = ymd(new Date(y, m, d));
    h += `<button class="d${s === iso() ? " t" : ""}" data-day="${s}" aria-pressed="${S.from === s && S.to === s}" aria-label="${fmt(s)}">${d}${EV.some(e => e.date <= s && s <= endOf(e)) ? "<i></i>" : ""}</button>`;
  }
  return h + "</div></div>";
}
function killMaps() { map?.remove(); miniMap?.remove(); map = miniMap = null; }
function makeMap(el, center, zoom) {
  const m = L.map(el).setView(center, zoom);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
  return m;
}
const pin = (ll, fill = "#7657f6") => L.circleMarker(ll, { radius: 11, color: "#fff", weight: 2, fillColor: fill, fillOpacity: 1 });
function drawMap(x) {
  map = makeMap("map", S.pos || CENTER, 14);
  x.filter(e => e.lat != null).forEach(e => pin([e.lat, e.lng]).addTo(map).bindPopup(`<a href="?evento=${encodeURIComponent(e.id)}" data-ev="${esc(e.id)}"><b>${esc(e.name)}</b></a><br>${dates(e)}<br>${esc(e.venue)}, ${money(e.price)}`));
  if (S.pos) pin(S.pos, "#c7ff55").addTo(map);
}

function render() {
  const x = list(), n = activeCount();
  $("quick").innerHTML = whenChips() + chip("Gratis", S.free, "data-free") + catChips();
  $("fWhen").innerHTML = whenChips(); $("fCats").innerHTML = catChips();
  $("from").value = S.from; $("to").value = S.to; $("free").checked = S.free;
  $("count").hidden = !n; $("count").textContent = n;
  $("apply").textContent = x.length === 1 ? "Ver 1 plan" : `Ver ${x.length} planes`;
  $("title").textContent = { lista: "Planes en Pasto", cal: "Calendario", fav: "Guardados" }[S.v];
  $("total").textContent = loaded && !failed ? `${x.length} ${x.length === 1 ? "resultado" : "resultados"}` : "";
  const range = S.from || S.to ? (S.from === S.to ? cap(fmt(S.from)) : [S.from && "desde " + short(S.from), S.to && "hasta " + short(S.to)].filter(Boolean).join(" ")) : "";
  $("active").innerHTML = range ? `<button data-clear-date aria-label="Quitar fecha">${esc(cap(range))} ✕</button>` : "";
  $("near").setAttribute("aria-pressed", !!S.pos);
  document.querySelectorAll(".nav [data-v]").forEach(b => b.toggleAttribute("aria-current", false));
  document.querySelector(`.nav [data-v=${S.v}]`).setAttribute("aria-current", "page");
  $("mapbtn").textContent = S.map ? "Ver afiches" : "Ver mapa";
  $("mapbtn").hidden = !$("detail").hidden;
  if (!$("detail").hidden) return;
  killMaps();
  $("view").innerHTML = !loaded ? empty("Cargando planes…", "") :
    failed ? empty("No pudimos cargar los eventos", "Revisa tu conexión y vuelve a intentar.", '<button class="btn" onclick="location.reload()">Reintentar</button>') :
    (S.v === "cal" ? calendar() : "") + (S.map ? '<div id="map"></div>' : cards(x));
  if (loaded && !failed && S.map) drawMap(x);
}

/* ---------- página de cada evento ---------- */
const link = e => `${location.origin}${location.pathname}?evento=${encodeURIComponent(e.id)}`;
function gcal(e) {
  const day = e.date.replaceAll("-", ""), m = endOf(e) === e.date && /^(\d{2}):(\d{2})/.exec(e.time || "");
  let dates;
  if (m) {
    const start = pd(e.date); start.setHours(+m[1], +m[2]);
    const stamp = d => ymd(d).replaceAll("-", "") + "T" + String(d.getHours()).padStart(2, "0") + String(d.getMinutes()).padStart(2, "0") + "00";
    dates = stamp(start) + "/" + stamp(new Date(+start + 2 * 36e5));
  } else { const next = pd(endOf(e)); next.setDate(next.getDate() + 1); dates = day + "/" + ymd(next).replaceAll("-", ""); }
  return "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: e.name, dates, ctz: "America/Bogota", location: e.venue + ", Pasto", details: link(e) });
}
function detail(e) {
  const u = flyerURL(e), d = dist(e);
  const wa = "https://wa.me/?text=" + encodeURIComponent(`📅 ${e.name}\n${dates(e)}, ${hour(e.time)}\n📍 ${e.venue}, Pasto\n${money(e.price)}\n\n${link(e)}`);
  const maps = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(e.lat != null ? `${e.lat},${e.lng}` : `${e.venue}, Pasto, Nariño`);
  const flyer = u
    ? `<button class="flyer" data-zoom="${esc(u)}" aria-label="Ver flyer en grande"><img class="backdrop" src="${esc(u)}" alt=""><img class="full" src="${esc(u)}" alt="Flyer de ${esc(e.name)}"><em>Ampliar</em></button>`
    : `<div class="flyer">${art(e, `<h2 aria-hidden="true">${esc(e.name)}</h2>`)}</div>`;
  const more = EV.filter(o => o.id !== e.id && o.category === e.category).slice(0, 4);
  return `<div class="ev"><button class="back" data-back>‹ Volver a los planes</button><div class="cols">${flyer}<div>
    <div class="cat">${esc(e.category)}</div><h1 tabindex="-1">${esc(e.name)}</h1>
    <ul class="facts"><li><span>Fecha</span><b>${dates(e)}</b></li><li><span>Hora</span><b>${esc(hour(e.time))}</b></li>
    <li><span>Lugar</span><b>${esc(e.venue)}${d != null ? `, a ${d.toFixed(1)} km` : ""}</b></li><li><span>Entrada</span><b>${money(e.price)}</b></li></ul>
    ${e.description ? `<p class="desc">${esc(e.description)}</p>` : ""}
    <div class="evactions"><a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">Compartir por WhatsApp</a>
    <a class="btn ghost" href="${esc(maps)}" target="_blank" rel="noopener">Cómo llegar</a>
    <a class="btn ghost" href="${esc(gcal(e))}" target="_blank" rel="noopener">Agendar</a>
    <button class="btn ghost" data-copy="${esc(link(e))}">Copiar enlace</button>
    <button class="btn ghost" data-favbtn="${esc(e.id)}">${FAV.has(e.id) ? "Quitar de guardados" : "Guardar"}</button></div>
    ${e.lat != null ? '<div id="mini" style="height:220px;border-radius:16px;z-index:1"></div>' : ""}
    </div></div>${more.length ? `<h3>Más planes de ${esc(e.category.toLowerCase())}</h3><div class="grid">${more.map(card).join("")}</div>` : ""}</div>`;
}
function route() {
  const id = new URLSearchParams(location.search).get("evento"), box = $("detail");
  killMaps();
  $("browse").hidden = !!id; box.hidden = !id;
  document.body.classList.toggle("onevent", !!id);
  document.title = "Parchasto · El parche de Pasto";
  if (!id) { render(); scrollTo(0, listScroll); return; }
  render();
  const e = EV.find(o => String(o.id) === id);
  if (!e) {
    box.innerHTML = !loaded ? empty("Cargando evento…", "") :
      empty(failed ? "No pudimos cargar el evento" : "Este evento ya no está disponible", failed ? "Revisa tu conexión y recarga la página." : "Puede que ya haya pasado.", '<button class="btn" data-back>Ver otros planes</button>');
    return;
  }
  document.title = `${e.name} · Parchasto`;
  box.innerHTML = detail(e);
  if (e.lat != null) { miniMap = makeMap("mini", [e.lat, e.lng], 16); miniMap.scrollWheelZoom.disable(); pin([e.lat, e.lng]).addTo(miniMap); }
}
function open(id) {
  if ($("detail").hidden) listScroll = scrollY;
  history.pushState({ inApp: true }, "", "?evento=" + encodeURIComponent(id));
  route(); scrollTo(0, 0); $("detail").querySelector("h1")?.focus({ preventScroll: true });
}
function goHome() { history.pushState({}, "", location.pathname); route(); }

/* ---------- eventos de interfaz ---------- */
let toastTimer;
function toast(t) { $("toast").textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").textContent = "", 3500); }
function toggleFav(id) {
  FAV.has(id) ? FAV.delete(id) : FAV.add(id);
  try { localStorage.setItem("parchasto:fav", JSON.stringify([...FAV])); } catch {}
}
function openPublish() { $("msg").textContent = ""; $("f_d").min = iso(); $("pubDlg").showModal(); }

document.addEventListener("click", ev => {
  const t = ev.target.closest("button, a");
  if (ev.target.tagName === "DIALOG") return ev.target.close();   // clic en el fondo
  if (!t) return;
  const d = t.dataset;
  if (d.ev !== undefined) { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); return open(d.ev); }
  if (d.close !== undefined) return t.closest("dialog").close();
  if (t.id === "home") { ev.preventDefault(); resetFilters(); S.v = "lista"; S.map = false; listScroll = 0; return goHome(); }
  if (d.back !== undefined) return history.state?.inApp ? history.back() : goHome();
  if (d.fav !== undefined) { toggleFav(d.fav); if (S.v === "fav" && $("detail").hidden) return render(); return t.setAttribute("aria-pressed", FAV.has(d.fav)); }
  if (d.favbtn !== undefined) { toggleFav(d.favbtn); t.textContent = FAV.has(d.favbtn) ? "Quitar de guardados" : "Guardar"; return; }
  if (d.zoom) { $("zoomImg").src = d.zoom; return $("zoom").showModal(); }
  if (d.copy) return navigator.clipboard?.writeText(d.copy).then(() => toast("Enlace copiado"), () => toast("No se pudo copiar. Usa la barra de direcciones."));
  if (t.id === "add" || d.publish !== undefined) return openPublish();
  if (t.id === "openF") return $("filterDlg").showModal();
  if (t.id === "near") {
    if (S.pos) { S.pos = null; return $("detail").hidden ? render() : route(); }
    if (!navigator.geolocation) return toast("Tu navegador no permite ver la ubicación.");
    return navigator.geolocation.getCurrentPosition(
      p => { S.pos = [p.coords.latitude, p.coords.longitude]; $("detail").hidden ? render() : route(); toast("Ordenado por cercanía"); },
      () => toast("Activa el permiso de ubicación para ordenar por cercanía."), { timeout: 8000 });
  }
  if (d.v) { S.v = d.v; S.map = false; if (d.v === "fav") resetFilters(); listScroll = 0; return $("detail").hidden ? (render(), scrollTo(0, 0)) : goHome(); }
  if (t.id === "mapbtn") { S.map = !S.map; render(); return S.map && $("map")?.scrollIntoView({ block: "center" }); }

  let changed = true;
  if (d.from) { const on = S.from === d.from && S.to === d.to; S.from = on ? "" : d.from; S.to = on ? "" : d.to; }
  else if (d.cat) S.cats.has(d.cat) ? S.cats.delete(d.cat) : S.cats.add(d.cat);
  else if (d.free !== undefined) S.free = !S.free;
  else if (d.day) { const on = S.from === d.day && S.to === d.day; S.from = S.to = on ? "" : d.day; }
  else if (d.month) S.month = new Date(S.month.getFullYear(), S.month.getMonth() + Number(d.month), 1);
  else if (d.clearDate !== undefined) S.from = S.to = "";
  else if (d.reset !== undefined || t.id === "clear") resetFilters();
  else changed = false;
  if (changed) {
    const scroll = $("quick").scrollLeft; render(); $("quick").scrollLeft = scroll;
    // conservar el foco del teclado después de volver a pintar
    const key = Object.keys(d)[0];
    if (key && !t.isConnected) document.querySelector(`${$("filterDlg").open ? "#filterDlg " : ""}[data-${key.replace(/[A-Z]/g, c => "-" + c.toLowerCase())}="${CSS.escape(d[key])}"]`)?.focus({ preventScroll: true });
  }
});
$("q").oninput = () => { S.q = $("q").value; render(); };
$("from").onchange = () => { S.from = $("from").value; if (S.to && S.from > S.to) S.to = S.from; render(); };
$("to").onchange = () => { S.to = $("to").value; if (S.from && S.to && S.to < S.from) S.from = S.to; render(); };
$("free").onchange = () => { S.free = $("free").checked; render(); };
addEventListener("popstate", route);

/* ---------- publicar ---------- */
$("f_l").innerHTML = Object.keys(VENUES).concat("Otro lugar").map(k => `<option>${esc(k)}</option>`).join("");
$("f_c").innerHTML = CATS.map(k => `<option>${esc(k)}</option>`).join("");
$("f_l").onchange = () => $("f_ow").hidden = $("f_l").value !== "Otro lugar";
function preview() {
  const f = $("f_i").files[0];
  URL.revokeObjectURL($("f_prev").src);
  if (f) $("f_prev").src = URL.createObjectURL(f);
  $("f_prev").hidden = !f; $("f_hint").hidden = !!f;
}
$("f_i").onchange = preview;
$("form").onsubmit = async ev => {
  ev.preventDefault();
  const name = $("f_n").value.trim();
  if ($("f_e").value && $("f_e").value < $("f_d").value) return $("msg").textContent = "La fecha final no puede ser antes del inicio.";
  if (name.length < 3) return $("msg").textContent = "El nombre debe tener al menos 3 letras.";
  if (DEMO_MODE) return $("msg").textContent = "Conecta Supabase en config.js para recibir propuestas.";
  const row = {
    name, date: $("f_d").value, time: $("f_h").value,
    venue: $("f_l").value === "Otro lugar" ? ($("f_o").value.trim() || "Por definir") : $("f_l").value,
    category: $("f_c").value, price: parseInt($("f_p").value, 10) || 0,
    description: $("f_s").value.trim(), contact: $("f_t").value.trim(), status: "pending"
  };
  $("send").disabled = true; $("send").textContent = "Enviando…"; $("msg").textContent = "";
  try {
    if ($("f_e").value > row.date) row.end_date = $("f_e").value;
    const file = $("f_i").files[0];
    if (file) row.flyer_url = await uploadFlyer(file);
    const { error } = await sb.from("events").insert(row);
    if (error) throw new Error("No se pudo enviar. Intenta de nuevo.");
    $("form").reset(); $("f_ow").hidden = true; preview(); $("pubDlg").close();
    toast("Propuesta enviada. La revisamos y la publicamos.");
  } catch (err) { $("msg").textContent = err.message; }
  $("send").disabled = false; $("send").textContent = "Enviar propuesta";
};

render();
load();
$("wa").href = "https://wa.me/" + CURATOR_WA;
