/* Brazil 2027 Women's World Cup group-stage map (unofficial). No build step.
   All tournament data comes from data/tournament.json. */
(function () {
  "use strict";

  const GROUPS = "ABCDEFGH".split("");
  // Okabe-Ito palette; text colour chosen for >= 4.5:1 contrast on each fill.
  const GCOL = { A: "#E69F00", B: "#56B4E9", C: "#009E73", D: "#F0E442", E: "#0072B2", F: "#D55E00", G: "#CC79A7", H: "#000000" };
  const GTXT = { A: "#000", B: "#000", C: "#000", D: "#000", E: "#fff", F: "#000", G: "#000", H: "#fff" };
  const STAGE = { r16: "Round of 16", qf: "Quarter-final", sf: "Semi-final", bronze: "Bronze final", final: "Final" };
  const RANK_LABEL = "FIFA/Coca-Cola Women's World Ranking, 7 December 2026";
  const DESKTOP = window.matchMedia("(min-width: 900px)");
  const LABEL_LEFT = ["sao"];
  const STORE_KEY = "wwc27map.team"; // team id, or "none" for "just exploring"

  let D, venues, teams, placeholders, phByContender, map, markers = {}, travelLayer, openVenue = null;
  const state = { groups: new Set(), venues: new Set(), teams: new Set(), dates: new Set(), ko: false, tz: "brt", tab: "matches", teamQuery: "" };

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const gstyle = (g) => `--gcol:${GCOL[g]};--gtext:${GTXT[g]}`;
  const bDate = (m) => m.kickoff.slice(0, 10); // Brazil calendar date (stored with -03:00)
  const store = {
    get() { try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(STORE_KEY, v); } catch (e) { /* private mode */ } },
  };

  fetch("data/tournament.json?v=6")
    .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then(init)
    .catch((e) => { $("#match-list").innerHTML = `<p class="empty">Could not load match data (${esc(e.message)}).</p>`; });

  function init(data) {
    D = data;
    venues = Object.fromEntries(D.venues.map((v) => [v.id, v]));
    teams = Object.fromEntries(D.teams.map((t) => [t.id, t]));
    placeholders = Object.fromEntries(D.placeholders.map((p) => [p.id, p]));
    phByContender = {};
    D.placeholders.forEach((p) => p.contenders.forEach((c) => (phByContender[c] = p.id)));
    D.matches.sort((a, b) => a.kickoff.localeCompare(b.kickoff) || a.no - b.no);
    if (!DESKTOP.matches) $("#filters").open = false;
    buildMap();
    buildFilters();
    buildFooter();
    buildOnboarding();
    bindControls();

    const saved = store.get();
    if (saved && teams[saved]) state.teams.add(saved);
    render();
    if (saved && teams[saved]) fitTeam(saved);
    if (!saved) openOnboarding();
  }

  /* ---------- rendering helpers ---------- */
  const rankPill = (t) => `<span class="rank" role="img" title="${RANK_LABEL}" aria-label="${RANK_LABEL}: number ${t.rank}">#${t.rank}</span>`;
  const flag = (t) => `<span class="fi fi-${esc(t.flag)}" aria-hidden="true"></span>`;
  const gtag = (g) => `<span class="gtag" style="${gstyle(g)}" aria-label="Group ${g}">${g}</span>`;
  const stageTag = (m) => `<span class="stage-tag">${STAGE[m.stage]}</span>`;

  // Inline team (compact lists: venue card)
  function teamInline(id) {
    if (teams[id]) { const t = teams[id]; return `<span class="team">${flag(t)}${esc(t.name)} ${rankPill(t)}</span>`; }
    const [a, b] = placeholders[id].contenders.map((c) => teams[c]);
    return `<span class="team">Winner ${flag(a)}${esc(a.name)} ${rankPill(a)} / ${flag(b)}${esc(b.name)} ${rankPill(b)}</span>`;
  }
  // One row of a match card (larger flags, one team per row)
  function teamRow(id) {
    if (teams[id]) { const t = teams[id]; return `<span class="m-row">${flag(t)}<span>${esc(t.name)}</span>${rankPill(t)}</span>`; }
    const [a, b] = placeholders[id].contenders.map((c) => teams[c]);
    return `<span class="m-row"><span class="po-label">Winner of play-off</span>
      <span class="alt">${flag(a)}${esc(a.name)} ${rankPill(a)}</span><span class="sep">/</span><span class="alt">${flag(b)}${esc(b.name)} ${rankPill(b)}</span></span>`;
  }

  function timeParts(m) {
    if (state.tz === "brt") return { time: m.kickoff.slice(11, 16), zone: "BRT", shift: "" };
    const d = new Date(m.kickoff);
    const parts = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).formatToParts(d);
    const zone = (parts.find((p) => p.type === "timeZoneName") || {}).value || "";
    const time = parts.filter((p) => p.type !== "timeZoneName").map((p) => p.value).join("").trim();
    const localDate = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    const diff = Math.round((Date.parse(localDate) - Date.parse(bDate(m))) / 864e5);
    const shift = diff ? `<span class="shift" title="Your local calendar date differs from the Brazil date">${diff > 0 ? "+" : "−"}${Math.abs(diff)} day</span>` : "";
    return { time, zone, shift };
  }
  function fmtBrDate(iso, opts) {
    return new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: "UTC" }, opts)).format(new Date(iso + "T12:00:00Z"));
  }

  /* ---------- filtering ---------- */
  function matchTeamHit(m) {
    if (m.stage !== "group") return { ok: false, iq: false };
    let ok = false, iq = false;
    for (const id of state.teams) {
      if (m.home === id || m.away === id) ok = true;
      else if (phByContender[id] && (m.home === phByContender[id] || m.away === phByContender[id])) { ok = true; iq = true; }
    }
    return { ok, iq };
  }
  // Knockouts show when the toggle is on, or when a host-city filter is active (so a city lists its full schedule).
  const koOn = () => state.ko || state.venues.size > 0;
  function passes(m, skip) {
    if (m.stage !== "group" && !koOn()) return false;
    if (skip !== "venue" && state.venues.size && !state.venues.has(m.venue)) return false;
    if (skip !== "date" && state.dates.size && !state.dates.has(bDate(m))) return false;
    if (state.teams.size && !matchTeamHit(m).ok) return false;
    if (state.groups.size) {
      if (m.stage === "group") { if (!state.groups.has(m.group)) return false; }
      else if (m.stage === "r16") { if (!m.groupsReferenced.some((g) => state.groups.has(g))) return false; }
      else return false;
    }
    return true;
  }
  const visible = () => D.matches.filter((m) => passes(m));
  const slotOf = (id) => (teams[id].status === "playoff" ? phByContender[id] : id);
  const teamMatches = (id) => D.matches.filter((m) => m.stage === "group" && (m.home === slotOf(id) || m.away === slotOf(id)));

  /* ---------- map ---------- */
  function buildMap() {
    map = L.map("map", { minZoom: 4, maxZoom: 14, zoomSnap: 0.25, maxBounds: [[-36, -77], [8, -28]], maxBoundsViscosity: 0.9 });
    // OpenStreetMap standard tiles (no key needed); softened with a CSS filter on .leaflet-tile-pane.
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    fitVenues();
    D.venues.forEach((v) => {
      const mk = L.marker([v.lat, v.lng], { icon: venueIcon(v, 0), keyboard: true, title: `${v.city}: ${v.stadium}`, riseOnHover: true });
      const left = LABEL_LEFT.includes(v.id); // presentation only: avoids label overlap between nearby cities
      mk.bindTooltip(esc(v.city), { permanent: true, direction: left ? "left" : "right", offset: [left ? -18 : 18, 0], className: "city" });
      mk.on("click", () => openVenueCard(v.id));
      mk.addTo(map);
      markers[v.id] = mk;
    });
    travelLayer = L.layerGroup().addTo(map);
    map.on("popupclose", () => { openVenue = null; markOpen(); });
    DESKTOP.addEventListener("change", () => { closeSheet(); map.closePopup(); map.invalidateSize(); });
  }
  const pad = () => (DESKTOP.matches ? [48, 48] : [14, 14]);
  function fitVenues() { map.fitBounds(L.latLngBounds(D.venues.map((v) => [v.lat, v.lng])), { padding: pad() }); }
  function fitTeam(id) {
    const pts = teamMatches(id).map((m) => [venues[m.venue].lat, venues[m.venue].lng]);
    if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: DESKTOP.matches ? [90, 90] : [36, 36], maxZoom: 6 });
  }
  function venueIcon(v, n) {
    const s = n ? Math.min(28 + n * 2, 46) : 26;
    const open = openVenue && openVenue.vid === v.id;
    return L.divIcon({
      className: "vm" + (n ? "" : " zero") + (open ? " open" : ""),
      html: `<div class="vm-circle" aria-hidden="true">${n}</div>`,
      iconSize: [s, s], iconAnchor: [s / 2, s / 2], popupAnchor: [0, -s / 2],
    });
  }
  let lastCounts = {};
  function updateMarkers(list) {
    lastCounts = {};
    list.forEach((m) => (lastCounts[m.venue] = (lastCounts[m.venue] || 0) + 1));
    markOpen();
  }
  function markOpen() {
    D.venues.forEach((v) => {
      const n = lastCounts[v.id] || 0, mk = markers[v.id];
      mk.setIcon(venueIcon(v, n));
      const el = mk.getElement();
      if (el) el.setAttribute("aria-label", `${v.city}, ${v.stadium}: ${n} matching match${n === 1 ? "" : "es"}`);
      const tt = mk.getTooltip(); if (tt && tt.getElement()) tt.getElement().classList.toggle("zero", !n);
    });
  }

  function venueCardHtml(vid, hlNo, headingId) {
    const v = venues[vid];
    const total = D.matches.filter((m) => m.venue === vid).length;
    const all = D.matches.filter((m) => m.venue === vid);
    const inF = new Set(visible().filter((m) => m.venue === vid).map((m) => m.no));
    const filtered = state.groups.size + state.venues.size + state.teams.size + state.dates.size > 0 || !state.ko;
    const nGroup = all.filter((m) => m.stage === "group").length;
    const approx = v.capacitySource !== "FIFA";
    const cap = v.capacity ? `${approx ? "<small>approx.</small> " : ""}${v.capacity.toLocaleString("en-GB")}${approx ? ` <small>(${esc(v.capacitySource)})</small>` : ""}` : "<small>not available</small>";
    const air = (v.airports || []).map((a) =>
      `<li><span class="iata">${esc(a.iata)}</span><span>${esc(a.name)}</span><span class="km">${a.distanceKm.toLocaleString("en-GB", { maximumFractionDigits: 0 })} km</span></li>`).join("");
    const items = all.map((m) => `<li class="vc-match${m.no === hlNo ? " hl" : ""}${inF.has(m.no) ? "" : " out"}" data-no="${m.no}">${vcMatch(m)}</li>`).join("");
    const outNote = filtered && inF.size < all.length ? `<p class="vc-air-note">${inF.size} of ${all.length} match your current filters; the others are greyed out.</p>` : "";
    return `<div class="vc">
      <h2 id="${headingId}">${esc(v.stadium)}</h2>
      <p class="aka">Also known as ${esc(v.aka)}</p>
      <p class="loc">${esc(v.city)}, ${esc(v.state)}</p>
      <dl class="vc-stats"><div class="vc-stat"><dt>Capacity</dt><dd>${cap}</dd></div><div class="vc-stat"><dt>Matches hosted</dt><dd>${total} <small>${nGroup} group, ${total - nGroup} knockout</small></dd></div></dl>
      ${air ? `<h3>Getting there: nearest airports</h3><ul class="vc-air">${air}</ul><p class="vc-air-note">Straight-line distance to the stadium; by road it is further.</p>` : ""}
      <h3>Full schedule at this venue</h3>${outNote}
      ${state.venues.size === 1 && state.venues.has(vid) && !state.teams.size ? "" : `<button type="button" class="vc-filter" data-city="${vid}">Show only ${esc(v.city)} in the match list</button>`}
      <ul class="vc-matches">${items}</ul></div>`;
  }
  function vcMatch(m) {
    const tp = timeParts(m);
    const tag = m.stage === "group" ? gtag(m.group) : stageTag(m);
    const iq = matchTeamHit(m).iq ? ` <span class="iq">if qualified</span>` : "";
    const teamsHtml = m.stage === "group" ? `${teamInline(m.home)} <span class="muted">v</span> ${teamInline(m.away)}` : `${esc(m.homeLabel)} <span class="muted">v</span> ${esc(m.awayLabel)}`;
    return `<span class="vm-top"><span>${fmtBrDate(bDate(m), { weekday: "short", day: "numeric", month: "short" })}</span><b>${esc(tp.time)} ${esc(tp.zone)}</b>${tp.shift}${tag}<span>Match ${m.no}</span>${iq}</span>
      <span class="vm-teams">${teamsHtml}</span>`;
  }

  function openVenueCard(vid, hlNo) {
    openVenue = { vid, hlNo };
    const v = venues[vid];
    if (DESKTOP.matches) {
      closeSheet();
      L.popup({ maxWidth: 340, maxHeight: Math.max(240, Math.round(map.getSize().y * 0.62)), autoPanPadding: [20, 20] })
        .setLatLng([v.lat, v.lng]).setContent(venueCardHtml(vid, hlNo, "popup-title")).openOn(map);
      openVenue = { vid, hlNo };
      const hl = document.querySelector(".leaflet-popup .vc-match.hl");
      if (hl) hl.scrollIntoView({ block: "nearest" });
    } else {
      $("#sheet-body").innerHTML = venueCardHtml(vid, hlNo, "sheet-title");
      $("#sheet").hidden = false;
      const hl = document.querySelector("#sheet .vc-match.hl");
      if (hl) hl.scrollIntoView({ block: "nearest" });
      $("#sheet-close").focus({ preventScroll: true });
    }
    markOpen();
  }
  function closeSheet() { $("#sheet").hidden = true; }
  function refreshVenueCard() {
    if (!openVenue) return;
    if (DESKTOP.matches && document.querySelector(".leaflet-popup")) openVenueCard(openVenue.vid, openVenue.hlNo);
    else if (!$("#sheet").hidden) openVenueCard(openVenue.vid, openVenue.hlNo);
  }
  function showMatch(no) {
    const m = D.matches.find((x) => x.no === no);
    if (!DESKTOP.matches) window.scrollTo({ top: 0, behavior: "smooth" });
    const v = venues[m.venue];
    map.setView([v.lat, v.lng], Math.max(map.getZoom(), 6), { animate: false });
    openVenueCard(m.venue, m.no);
  }

  function haversine(a, b) {
    const R = 6371, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function updateTravel() {
    travelLayer.clearLayers();
    const el = $("#travel");
    if (state.teams.size !== 1) { el.hidden = true; return; }
    const id = [...state.teams][0];
    const pts = teamMatches(id).map((m) => venues[m.venue]);
    let km = 0;
    for (let i = 1; i < pts.length; i++) km += haversine(pts[i - 1], pts[i]);
    L.polyline(pts.map((p) => [p.lat, p.lng]), { color: "#0f1b2d", weight: 3, dashArray: "2 9", lineCap: "round", opacity: 0.9, interactive: false }).addTo(travelLayer);
    pts.forEach((p, i) => {
      L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: "stop", html: `<span>${i + 1}</span>`, iconSize: [22, 22], iconAnchor: [-4, 30] }),
        interactive: false, keyboard: false,
      }).addTo(travelLayer);
    });
    const t = teams[id];
    const iq = t.status === "playoff" ? " (if qualified)" : "";
    el.innerHTML = `<strong>${flag(t)} ${esc(t.name)}${iq}</strong>: ${Math.round(km).toLocaleString("en-GB")} km straight-line travel across the group stage (${pts.map((p) => esc(p.city)).join(" → ")}).`;
    el.hidden = false;
  }

  /* ---------- hero: next match ---------- */
  function renderHero(list) {
    const now = Date.now();
    const one = state.teams.size === 1 ? teams[[...state.teams][0]] : null;
    const pool = one ? teamMatches(one.id) : list;
    const m = pool.find((x) => Date.parse(x.kickoff) > now);
    const el = $("#hero");
    if (!m) { el.innerHTML = ""; return; }
    const days = Math.ceil((Date.parse(m.kickoff) - now) / 864e5);
    const cd = days > 1 ? `in ${days} days` : days === 1 ? "tomorrow" : "today";
    const tp = timeParts(m);
    const v = venues[m.venue];
    const label = one ? `${esc(one.name)}'s next match${one.status === "playoff" ? " (if qualified)" : ""}` : "Next match";
    const tag = m.stage === "group" ? `Group ${m.group} · Matchday ${m.matchday}` : STAGE[m.stage];
    const rowsHtml = m.stage === "group"
      ? [m.home, m.away].map((id) => heroTeam(id)).join("")
      : `<span class="hero-team">${esc(m.homeLabel)}</span><span class="hero-team">${esc(m.awayLabel)}</span>`;
    el.innerHTML = `<button type="button" class="hero" data-no="${m.no}">
      <span class="hero-k"><span>${label}</span><span class="cd">${cd}</span></span>
      <span class="hero-teams">${rowsHtml}</span>
      <span class="hero-meta"><strong>${fmtBrDate(bDate(m), { weekday: "long", day: "numeric", month: "long" })} · ${esc(tp.time)} ${esc(tp.zone)}</strong> ${tp.shift}</span>
      <span class="hero-meta">${esc(v.stadium)}, ${esc(v.city)}</span>
      <span class="hero-meta hero-sub">${tag} · Match ${m.no}</span></button>`;
  }
  function heroTeam(id) {
    if (teams[id]) { const t = teams[id]; return `<span class="hero-team">${flag(t)}${esc(t.name)} ${rankPill(t)}</span>`; }
    const [a, b] = placeholders[id].contenders.map((c) => teams[c]);
    return `<span class="hero-team"><span class="po-label" style="font-size:.75rem;font-weight:600;width:100%">Winner of play-off</span>${flag(a)}${esc(a.name)} <span style="opacity:.7">/</span> ${flag(b)}${esc(b.name)}</span>`;
  }

  /* ---------- onboarding: "Which team do you follow?" ---------- */
  function buildOnboarding() {
    renderObGrid("");
    $("#ob-search").addEventListener("input", (e) => renderObGrid(e.target.value));
    $("#ob-grid").addEventListener("click", (e) => {
      const b = e.target.closest("[data-pick]"); if (!b) return;
      e.preventDefault();
      chooseTeam(b.dataset.pick);
      $("#onboard").close("picked");
    });
    $("#onboard").addEventListener("close", () => {
      const rv = $("#onboard").returnValue;
      if (rv !== "picked" && !store.get()) store.set("none");
      $("#team-pick").focus({ preventScroll: true });
    });
    $("#team-pick").addEventListener("click", openOnboarding);
  }
  function renderObGrid(q) {
    q = q.trim().toLowerCase();
    const list = D.teams.slice().sort((a, b) => a.name.localeCompare(b.name)).filter((t) => !q || t.name.toLowerCase().includes(q));
    $("#ob-grid").innerHTML = list.length ? list.map((t) =>
      `<button type="button" class="ob-team" data-pick="${t.id}">${flag(t)}<span><span class="nm">${esc(t.name)}</span><span class="sm">Group ${t.group} · #${t.rank}${t.status === "playoff" ? " · play-off" : ""}</span></span></button>`).join("")
      : `<p class="empty">No team matches “${esc(q)}”.</p>`;
  }
  function openOnboarding() {
    const dlg = $("#onboard");
    $("#ob-search").value = ""; renderObGrid("");
    dlg.returnValue = "";
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
  }
  function chooseTeam(id) {
    store.set(id);
    state.teams.clear(); state.teams.add(id);
    state.groups.clear(); state.venues.clear(); state.dates.clear();
    setTab("matches");
    map.closePopup(); closeSheet();
    render();
    fitTeam(id);
  }
  function updateTeamPick() {
    const saved = store.get();
    const t = saved && teams[saved];
    $("#team-pick-label").innerHTML = t ? `${flag(t)} ${esc(t.name)}` : "Pick your team";
    $("#team-pick").setAttribute("aria-label", t ? `Your team: ${t.name}. Change team` : "Pick the team you follow");
  }

  /* ---------- schedule grid (city rows x date columns, like FIFA's printed schedule) ---------- */
  function shortSlot(id) { return teams[id] ? id : placeholders[id].contenders.join("/"); }
  function shortLabel(l) {
    let m;
    if ((m = l.match(/^Winner Group ([A-H])$/))) return "1" + m[1];
    if ((m = l.match(/^Runner-up Group ([A-H])$/))) return "2" + m[1];
    if ((m = l.match(/^Winner Match (\d+)$/))) return "W" + m[1];
    if ((m = l.match(/^Loser Match (\d+)$/))) return "L" + m[1];
    return l;
  }
  function renderGrid() {
    const days = [];
    for (let d = new Date("2027-06-24T12:00:00Z"); d.toISOString().slice(0, 10) <= "2027-07-25"; d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
    const vis = new Set(visible().map((m) => m.no));
    const anyFilter = state.groups.size + state.venues.size + state.teams.size + state.dates.size > 0;
    const byCell = {};
    D.matches.forEach((m) => (byCell[m.venue + bDate(m)] = m));
    const busy = new Set(D.matches.map(bDate));
    const head = days.map((iso) => `<th scope="col" class="${busy.has(iso) ? "" : "rest"}${iso > "2027-07-08" ? " kocol" : ""}"><span>${fmtBrDate(iso, { weekday: "short" })}</span><b>${fmtBrDate(iso, { day: "numeric" })}</b><span>${fmtBrDate(iso, { month: "short" })}</span></th>`).join("");
    const rows = D.venues.slice().sort((a, b) => a.city.localeCompare(b.city)).map((v) => {
      const cells = days.map((iso) => {
        const m = byCell[v.id + iso];
        if (!m) return `<td class="${busy.has(iso) ? "" : "rest"}"></td>`;
        const tp = timeParts(m), ko = m.stage !== "group";
        const t = ko ? [shortLabel(m.homeLabel), shortLabel(m.awayLabel)] : [shortSlot(m.home), shortSlot(m.away)];
        const body = m.stage === "final" ? "FINAL" : m.stage === "bronze" ? "BRONZE" : `${esc(t[0])}<i>v</i>${esc(t[1])}`;
        const dim = anyFilter && !vis.has(m.no) ? " dim" : "";
        const label = `Match ${m.no}, ${ko ? STAGE[m.stage] : "Group " + m.group}, ${tp.time} ${tp.zone}, ${ko ? m.homeLabel + " v " + m.awayLabel : (teams[m.home] ? teams[m.home].name : "play-off winner") + " v " + (teams[m.away] ? teams[m.away].name : "play-off winner")}`;
        return `<td><button type="button" class="gcell${ko ? " gko" : ""}${dim}" data-gno="${m.no}" ${ko ? "" : `style="${gstyle(m.group)}"`} aria-label="${esc(label)}"><span class="gn">${m.no}</span><span class="gt">${esc(tp.time)}</span><span class="gm">${body}</span></button></td>`;
      }).join("");
      return `<tr><th scope="row"><b>${esc(v.city)}</b><span>${esc(v.stadium)}</span></th>${cells}</tr>`;
    }).join("");
    $("#grid-body").innerHTML = `<table class="sgrid"><thead><tr><th class="corner" scope="col">${state.tz === "brt" ? "Times: BRT" : "Times: your zone"}</th>${head}</tr></thead><tbody>${rows}</tbody></table>`;
    $("#grid-note").textContent = anyFilter ? "Matches outside your current filters are faded." : "Select a match to see it on the map.";
  }
  function openGrid() {
    renderGrid();
    const dlg = $("#gridview");
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
  }

  /* ---------- filters UI ---------- */
  function buildFilters() {
    $("#f-group").innerHTML = GROUPS.map((g) =>
      `<button type="button" class="chip gchip" data-g="${g}" aria-pressed="false" style="${gstyle(g)}" aria-label="Group ${g}"><span class="dot" style="background:${GCOL[g]}" aria-hidden="true"></span>${g}</button>`).join("");
    $("#f-venue").innerHTML = D.venues.slice().sort((a, b) => a.city.localeCompare(b.city))
      .map((v) => `<button type="button" class="chip" data-v="${v.id}" aria-pressed="false">${esc(v.city)}</button>`).join("");
    renderTeamList();
  }
  function renderTeamList() {
    const q = state.teamQuery.trim().toLowerCase();
    const list = D.teams.slice().sort((a, b) => a.name.localeCompare(b.name))
      .filter((t) => !q || t.name.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
    $("#f-team").innerHTML = list.length ? list.map((t) =>
      `<button type="button" class="team-btn" data-t="${t.id}" aria-pressed="${state.teams.has(t.id)}">${flag(t)}<span>${esc(t.name)}</span>${rankPill(t)}${t.status === "playoff" ? '<span class="po">play-off</span>' : ""}</button>`).join("")
      : `<p class="empty" style="padding:8px 12px;margin:0">No team matches “${esc(q)}”.</p>`;
  }
  function renderDates() {
    const end = koOn() ? "2027-07-25" : "2027-07-08";
    const days = [];
    for (let d = new Date("2027-06-24T12:00:00Z"); d.toISOString().slice(0, 10) <= end; d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
    const counts = {};
    D.matches.filter((m) => passes(m, "date")).forEach((m) => (counts[bDate(m)] = (counts[bDate(m)] || 0) + 1));
    $("#f-date").innerHTML = days.map((iso) => {
      const n = counts[iso] || 0;
      const label = fmtBrDate(iso, { weekday: "long", day: "numeric", month: "long" });
      return `<button type="button" class="day${n ? "" : " zero"}${iso > "2027-07-08" ? " ko" : ""}" data-d="${iso}" aria-pressed="${state.dates.has(iso)}" aria-label="${label}, ${n} match${n === 1 ? "" : "es"}">${fmtBrDate(iso, { weekday: "short" })}<b>${fmtBrDate(iso, { day: "numeric" })}</b>${fmtBrDate(iso, { month: "short" })}<br><span class="n">${n}</span></button>`;
    }).join("");
  }
  function pickVenue(vid) {
    if (state.teams.size) state.teams.clear();
    toggleIn(state.venues, vid);
    render();
  }
  function renderPills() {
    const pills = [];
    state.teams.forEach((id) => pills.push([`t:${id}`, `${flag(teams[id])} ${esc(teams[id].name)}`]));
    state.venues.forEach((id) => pills.push([`v:${id}`, esc(venues[id].city)]));
    state.groups.forEach((g) => pills.push([`g:${g}`, `Group ${g}`]));
    [...state.dates].sort().forEach((d) => pills.push([`d:${d}`, fmtBrDate(d, { day: "numeric", month: "short" })]));
    $("#active-pills").innerHTML = pills.map(([k, label]) =>
      `<button type="button" class="apill" data-rm="${k}" aria-label="Remove filter: ${label.replace(/<[^>]+>/g, "").trim()}">${label}<span aria-hidden="true">×</span></button>`).join("");
    $("#active-pills").hidden = !pills.length;
    $("#clear").hidden = !pills.length;
  }
  function toggleIn(set, v) { set.has(v) ? set.delete(v) : set.add(v); }

  let setTab = () => {};
  function bindControls() {
    $("#f-group").addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b) { toggleIn(state.groups, b.dataset.g); render(); } });
    // City and team filters replace each other (a team plus an unrelated city would show nothing).
    $("#f-venue").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { pickVenue(b.dataset.v); } });
    $("#f-team").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { if (!state.teams.has(b.dataset.t)) state.venues.clear(); toggleIn(state.teams, b.dataset.t); render(); } });
    $("#active-pills").addEventListener("click", (e) => {
      const b = e.target.closest("[data-rm]"); if (!b) return;
      const [k, v] = b.dataset.rm.split(":");
      ({ g: state.groups, v: state.venues, t: state.teams, d: state.dates })[k].delete(v);
      render();
    });
    $("#f-date").addEventListener("click", (e) => { const b = e.target.closest("[data-d]"); if (b) { toggleIn(state.dates, b.dataset.d); render(); } });
    $("#team-search").addEventListener("input", (e) => { state.teamQuery = e.target.value; renderTeamList(); });
    $("#clear").addEventListener("click", () => {
      state.groups.clear(); state.venues.clear(); state.teams.clear(); state.dates.clear();
      store.set("none"); // forget the remembered team so the full tournament shows on the next visit too
      state.teamQuery = ""; $("#team-search").value = ""; renderTeamList();
      map.closePopup(); closeSheet(); fitVenues(); render();
    });
    const setTz = (tz) => { state.tz = tz; $("#tz-brt").setAttribute("aria-pressed", tz === "brt"); $("#tz-local").setAttribute("aria-pressed", tz === "local"); render(); };
    $("#tz-brt").addEventListener("click", () => setTz("brt"));
    $("#tz-local").addEventListener("click", () => setTz("local"));
    $("#ko-toggle").addEventListener("click", (e) => {
      state.ko = !state.ko;
      e.currentTarget.setAttribute("aria-checked", state.ko);
      if (!state.ko) for (const d of [...state.dates]) if (d > "2027-07-08") state.dates.delete(d);
      render();
    });
    const tabs = [$("#tab-matches"), $("#tab-groups")];
    setTab = (t) => {
      state.tab = t;
      tabs.forEach((b) => { const on = b.id === "tab-" + t; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
      $("#results").hidden = t !== "matches"; $("#groups").hidden = t !== "groups";
    };
    tabs.forEach((b, i) => {
      b.addEventListener("click", () => setTab(b.id.slice(4)));
      b.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const nb = tabs[(i + 1) % 2]; nb.focus(); setTab(nb.id.slice(4));
      });
    });
    $("#match-list").addEventListener("click", (e) => {
      const b = e.target.closest("[data-no]"); if (!b) return;
      document.querySelectorAll(".match.hl").forEach((x) => x.classList.remove("hl"));
      b.classList.add("hl");
      showMatch(+b.dataset.no);
    });
    $("#hero").addEventListener("click", (e) => { const b = e.target.closest("[data-no]"); if (b) showMatch(+b.dataset.no); });
    $("#groups").addEventListener("click", (e) => {
      const b = e.target.closest("[data-team]"); if (!b) return;
      state.teams.clear(); state.venues.clear(); state.teams.add(b.dataset.team);
      setTab("matches"); render(); fitTeam(b.dataset.team); $("#results").focus();
    });
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-city]"); if (!b) return;
      state.teams.clear(); state.groups.clear(); state.dates.clear(); state.venues.clear(); state.venues.add(b.dataset.city);
      setTab("matches"); render();
    });
    $("#grid-open").addEventListener("click", openGrid);
    $("#grid-body").addEventListener("click", (e) => {
      const b = e.target.closest("[data-gno]"); if (!b) return;
      $("#gridview").close();
      showMatch(+b.dataset.gno);
    });
    $("#sheet-close").addEventListener("click", () => { closeSheet(); openVenue = null; markOpen(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) { closeSheet(); openVenue = null; markOpen(); } });
  }

  /* ---------- main render ---------- */
  function render() {
    // Once the remembered team is no longer selected (deselected, replaced by a city, or cleared), forget it,
    // so it does not re-apply itself on the next visit.
    const saved = store.get();
    if (saved && teams[saved] && !state.teams.has(saved)) store.set("none");
    const list = visible();
    const total = D.matches.filter((m) => koOn() || m.stage === "group").length;
    $("#count").textContent = `${list.length} of ${total} matches`;
    const nActive = state.groups.size + state.venues.size + state.teams.size + state.dates.size;
    $("#active-count").textContent = nActive ? String(nActive) : "";

    document.querySelectorAll("#f-group [data-g]").forEach((b) => b.setAttribute("aria-pressed", state.groups.has(b.dataset.g)));
    document.querySelectorAll("#f-venue [data-v]").forEach((b) => b.setAttribute("aria-pressed", state.venues.has(b.dataset.v)));
    document.querySelectorAll("#f-team [data-t]").forEach((b) => b.setAttribute("aria-pressed", state.teams.has(b.dataset.t)));
    renderDates();

    const note = $("#ko-note");
    if (koOn() && state.teams.size) { note.textContent = "Knockout matches are hidden while a team filter is active."; note.hidden = false; }
    else if (koOn() && state.groups.size) { note.textContent = "With a group filter, only round-of-16 ties involving that group are shown; later rounds appear when no group or team filter is active."; note.hidden = false; }
    else if (!state.ko && state.venues.size) { note.textContent = "A host-city filter includes that city's knockout matches (round of 16 to final)."; note.hidden = false; }
    else note.hidden = true;

    let html = "", cur = "";
    for (const m of list) {
      const d = bDate(m);
      if (d !== cur) { cur = d; html += `<h2 class="date-h">${fmtBrDate(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>`; }
      html += cardHtml(m);
    }
    $("#match-list").innerHTML = html || `<p class="empty">No matches fit these filters.</p>`;

    renderPills();
    renderHero(list);
    renderGroups();
    updateTeamPick();
    updateMarkers(list);
    updateTravel();
    refreshVenueCard();
  }

  function cardHtml(m) {
    const v = venues[m.venue], tp = timeParts(m), ko = m.stage !== "group";
    const iq = matchTeamHit(m).iq ? `<span class="iq">if qualified</span>` : "";
    const tag = ko ? stageTag(m) : gtag(m.group);
    const md = ko ? "" : `<span class="dotsep">Matchday ${m.matchday}</span>`;
    const rows = ko
      ? `<span class="m-label">${esc(m.homeLabel)}</span><span class="m-label">${esc(m.awayLabel)}</span>`
      : teamRow(m.home) + teamRow(m.away);
    return `<button type="button" class="match${ko ? " ko" : ""}" data-no="${m.no}" ${ko ? "" : `style="${gstyle(m.group)}"`}>
      <span class="m-when"><span class="m-time">${esc(tp.time)}</span><span class="m-tz">${esc(tp.zone)}</span>${tp.shift}</span>
      <span class="m-body">${rows}
        <span class="m-meta">${tag}<span>Match ${m.no}</span>${md}${iq}</span>
        <span class="m-venue"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>${esc(v.stadium)}, ${esc(v.city)}</span>
      </span></button>`;
  }

  function renderGroups() {
    $("#groups").innerHTML = `<div class="gtables">${GROUPS.map((g) => {
      const slots = D.teams.filter((t) => t.group === g && t.status === "qualified").sort((a, b) => a.pot - b.pot);
      const p = D.placeholders.find((x) => x.group === g);
      const rows = slots.map((t) => `<li><button type="button" class="tlink" data-team="${t.id}"><span class="team">${flag(t)}${esc(t.name)}</span></button> ${rankPill(t)}${t.host ? ' <span class="muted">hosts</span>' : ""}</li>`);
      if (p) rows.push(`<li><span class="po-row">Play-off winner, decided 23 Feb – 6 Mar 2027</span>${p.contenders.map((c) => {
        const t = teams[c];
        return `<button type="button" class="tlink" data-team="${t.id}"><span class="team">${flag(t)}${esc(t.name)}</span></button> ${rankPill(t)}`;
      }).join(' <span class="muted">/</span> ')}</li>`);
      return `<section class="gtable" style="${gstyle(g)}"><h3>${gtag(g)} Group ${g}</h3><ul>${rows.join("")}</ul></section>`;
    }).join("")}</div>`;
  }

  function buildFooter() {
    const m = D.meta;
    const src = (m.sources || []).map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.label)}</a>`).join(" · ");
    const warn = [];
    if (!m.scheduleVerified) warn.push("the match schedule (dates, kick-off times, venues and match numbers) has not been checked against FIFA's official schedule PDF");
    if (!m.rankingVerified) warn.push("not every FIFA ranking shown has been checked against FIFA's published ranking table");
    $("#footer").innerHTML = `
      <p><strong>Unofficial fan-made schedule map. Not affiliated with or endorsed by FIFA.</strong></p>
      <p>Schedule and draw: FIFA, 11 December 2026. Rankings: FIFA/Coca-Cola Women's World Ranking, 7 December 2026. Three teams to be decided by play-offs, 23 February to 6 March 2027.</p>
      ${warn.length ? `<p class="warn">Not yet verified: ${warn.join("; ")}. See VERIFICATION.md in the repository.</p>` : ""}
      <p>Sources: ${src}</p>
      <p>Data as of ${esc(m.dataAsOf)}. Capacities marked “approx.” come from Wikipedia. Airport distances are straight-line. Map data and tiles © OpenStreetMap contributors.</p>`;
  }
})();
