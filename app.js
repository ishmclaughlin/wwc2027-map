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

  let D, venues, teams, placeholders, phByContender, map, markers = {}, travelLayer, openVenue = null;
  const state = { groups: new Set(), venues: new Set(), teams: new Set(), dates: new Set(), ko: false, tz: "brt", tab: "matches", teamQuery: "" };

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const gstyle = (g) => `--gcol:${GCOL[g]};--gtext:${GTXT[g]}`;
  const bDate = (m) => m.kickoff.slice(0, 10); // Brazil calendar date (stored with -03:00)

  fetch("data/tournament.json")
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
    bindControls();
    render();
  }

  /* ---------- rendering helpers ---------- */
  const rankPill = (t) => `<span class="rank" role="img" title="${RANK_LABEL}" aria-label="${RANK_LABEL}: number ${t.rank}">#${t.rank}</span>`;
  const flag = (t) => `<span class="fi fi-${esc(t.flag)}" aria-hidden="true"></span>`;
  function teamHtml(id) {
    if (teams[id]) { const t = teams[id]; return `<span class="team">${flag(t)}${esc(t.name)} ${rankPill(t)}</span>`; }
    const p = placeholders[id];
    const [a, b] = p.contenders.map((c) => teams[c]);
    return `<span class="team">Winner ${flag(a)}${esc(a.name)} ${rankPill(a)} / ${flag(b)}${esc(b.name)} ${rankPill(b)}</span>`;
  }
  const gtag = (g) => `<span class="gtag" style="${gstyle(g)}" aria-label="Group ${g}">${g}</span>`;

  function timeParts(m) {
    if (state.tz === "brt") return { time: m.kickoff.slice(11, 16) + " BRT", shift: "" };
    const d = new Date(m.kickoff);
    const fmt = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
    const localDate = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    const diff = Math.round((Date.parse(localDate) - Date.parse(bDate(m))) / 864e5);
    const shift = diff ? `<span class="shift" title="Local calendar date differs from the Brazil date">${diff > 0 ? "+" : "−"}${Math.abs(diff)} day</span>` : "";
    return { time: fmt.format(d), shift };
  }
  function fmtBrDate(iso, opts) {
    return new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: "UTC" }, opts)).format(new Date(iso + "T12:00:00Z"));
  }

  /* ---------- filtering ---------- */
  // Which selected contenders make this match an "if qualified" match.
  function matchTeamHit(m) {
    if (m.stage !== "group") return { ok: false, iq: false };
    let ok = false, iq = false;
    for (const id of state.teams) {
      if (m.home === id || m.away === id) ok = true;
      else if (phByContender[id] && (m.home === phByContender[id] || m.away === phByContender[id])) { ok = true; iq = true; }
    }
    return { ok, iq };
  }
  function passes(m, skip) {
    if (m.stage !== "group" && !state.ko) return false;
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

  /* ---------- map ---------- */
  function buildMap() {
    map = L.map("map", {
      minZoom: 4, maxZoom: 14, zoomSnap: 0.25,
      maxBounds: [[-36, -77], [8, -28]], maxBoundsViscosity: 0.9,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    fitVenues();
    D.venues.forEach((v) => {
      const mk = L.marker([v.lat, v.lng], { icon: venueIcon(v, 0), keyboard: true, title: `${v.city}: ${v.stadium}`, riseOnHover: true });
      mk.bindTooltip(esc(v.city), { permanent: true, direction: "right", offset: [16, 0], className: "city" });
      mk.on("click", () => openVenueCard(v.id));
      mk.addTo(map);
      markers[v.id] = mk;
    });
    travelLayer = L.layerGroup().addTo(map);
    map.on("popupclose", () => { openVenue = null; });
    DESKTOP.addEventListener("change", () => { closeSheet(); map.closePopup(); map.invalidateSize(); });
  }
  function fitVenues() {
    map.fitBounds(L.latLngBounds(D.venues.map((v) => [v.lat, v.lng])), { padding: DESKTOP.matches ? [40, 40] : [14, 14] });
  }
  function venueIcon(v, n) {
    return L.divIcon({
      className: "vm" + (n ? "" : " zero"),
      html: `<div class="vm-circle" aria-hidden="true">${n}</div>`,
      iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -16],
    });
  }
  function updateMarkers(list) {
    const counts = {};
    list.forEach((m) => (counts[m.venue] = (counts[m.venue] || 0) + 1));
    D.venues.forEach((v) => {
      const n = counts[v.id] || 0, mk = markers[v.id];
      mk.setIcon(venueIcon(v, n));
      const el = mk.getElement();
      if (el) el.setAttribute("aria-label", `${v.city}, ${v.stadium}: ${n} matching match${n === 1 ? "" : "es"}`);
      const tt = mk.getTooltip(); if (tt && tt.getElement()) tt.getElement().classList.toggle("zero", !n);
    });
  }

  function venueCardHtml(vid, hlNo, headingId) {
    const v = venues[vid];
    const total = D.matches.filter((m) => m.venue === vid).length;
    const list = visible().filter((m) => m.venue === vid);
    const cap = v.capacity ? (v.capacitySource === "FIFA" ? "" : "approx. ") + v.capacity.toLocaleString("en-GB") : "not available";
    const capNote = v.capacity && v.capacitySource !== "FIFA" ? ` <span class="muted">(${esc(v.capacitySource)})</span>` : "";
    const items = list.length
      ? list.map((m) => `<li class="vc-match${m.no === hlNo ? " hl" : ""}" data-no="${m.no}">${matchLine(m)}</li>`).join("")
      : `<li class="empty">No matches here under the current filters.</li>`;
    return `<div class="vc">
      <h2 id="${headingId}">${esc(v.stadium)}</h2>
      <p class="aka">Also known as ${esc(v.aka)}</p>
      <p class="loc">${esc(v.city)}, ${esc(v.state)}</p>
      <dl><dt>Capacity</dt><dd>${cap}${capNote}</dd><dt>Matches hosted</dt><dd>${total} in the tournament</dd></dl>
      <h3>${list.length} match${list.length === 1 ? "" : "es"} under current filters</h3>
      <ul>${items}</ul></div>`;
  }
  function matchLine(m) {
    const tp = timeParts(m);
    const tag = m.stage === "group" ? gtag(m.group) : `<span class="stage-tag">${STAGE[m.stage]}</span>`;
    const iq = matchTeamHit(m).iq ? ` <span class="iq">if qualified</span>` : "";
    return `<span class="m-top"><span>${fmtBrDate(bDate(m), { day: "numeric", month: "short" })}</span><span class="m-time">${esc(tp.time)}</span>${tp.shift}${tag}<span>Match ${m.no}</span>${iq}</span>
      <span class="m-teams">${teamsLine(m)}</span>`;
  }
  function teamsLine(m) {
    if (m.stage === "group") return `${teamHtml(m.home)}<span class="vs">v</span>${teamHtml(m.away)}`;
    return `${esc(m.homeLabel)}<span class="vs">v</span>${esc(m.awayLabel)}`;
  }

  function openVenueCard(vid, hlNo) {
    openVenue = { vid, hlNo };
    const v = venues[vid];
    if (DESKTOP.matches) {
      closeSheet();
      L.popup({ maxWidth: 320, autoPanPadding: [30, 30] })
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
  }
  function closeSheet() { $("#sheet").hidden = true; }
  function refreshVenueCard() {
    if (!openVenue) return;
    if (DESKTOP.matches && map.hasLayer && document.querySelector(".leaflet-popup")) openVenueCard(openVenue.vid, openVenue.hlNo);
    else if (!$("#sheet").hidden) openVenueCard(openVenue.vid, openVenue.hlNo);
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
    const slot = teams[id].status === "playoff" ? phByContender[id] : id;
    const ms = D.matches.filter((m) => m.stage === "group" && (m.home === slot || m.away === slot));
    const pts = ms.map((m) => venues[m.venue]);
    let km = 0;
    for (let i = 1; i < pts.length; i++) km += haversine(pts[i - 1], pts[i]);
    L.polyline(pts.map((p) => [p.lat, p.lng]), { color: "#1b1f24", weight: 3, dashArray: "8 8", opacity: 0.85, interactive: false }).addTo(travelLayer);
    pts.forEach((p, i) => {
      L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: "stop", html: `<span>${i + 1}</span>`, iconSize: [20, 20], iconAnchor: [-6, 26] }),
        interactive: false, keyboard: false,
      }).addTo(travelLayer);
    });
    const t = teams[id];
    const iq = t.status === "playoff" ? " (if qualified)" : "";
    el.innerHTML = `<strong>${esc(t.name)}${iq}:</strong> ${Math.round(km).toLocaleString("en-GB")} km straight-line travel between group-stage venues (${pts.map((p) => esc(p.city)).join(" → ")}).`;
    el.hidden = false;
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
      : `<p class="empty" style="padding:8px 10px;margin:0">No team matches “${esc(q)}”.</p>`;
  }
  function renderDates() {
    const end = state.ko ? "2027-07-25" : "2027-07-08";
    const days = [];
    for (let d = new Date("2027-06-24T12:00:00Z"); d.toISOString().slice(0, 10) <= end; d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
    const counts = {};
    D.matches.filter((m) => passes(m, "date")).forEach((m) => (counts[bDate(m)] = (counts[bDate(m)] || 0) + 1));
    $("#f-date").innerHTML = days.map((iso) => {
      const n = counts[iso] || 0;
      const label = fmtBrDate(iso, { weekday: "long", day: "numeric", month: "long" });
      return `<button type="button" class="day${n ? "" : " zero"}${iso > "2027-07-08" ? " ko" : ""}" data-d="${iso}" aria-pressed="${state.dates.has(iso)}" aria-label="${label}, ${n} match${n === 1 ? "" : "es"}">
        ${fmtBrDate(iso, { weekday: "short" })}<b>${fmtBrDate(iso, { day: "numeric" })}</b>${fmtBrDate(iso, { month: "short" })}<span class="n">${n}</span></button>`;
    }).join("");
  }
  function toggleIn(set, v) { set.has(v) ? set.delete(v) : set.add(v); }

  function bindControls() {
    $("#f-group").addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b) { toggleIn(state.groups, b.dataset.g); render(); } });
    $("#f-venue").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { toggleIn(state.venues, b.dataset.v); render(); } });
    $("#f-team").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { toggleIn(state.teams, b.dataset.t); render(); } });
    $("#f-date").addEventListener("click", (e) => { const b = e.target.closest("[data-d]"); if (b) { toggleIn(state.dates, b.dataset.d); render(); } });
    $("#team-search").addEventListener("input", (e) => { state.teamQuery = e.target.value; renderTeamList(); });
    $("#clear").addEventListener("click", () => {
      state.groups.clear(); state.venues.clear(); state.teams.clear(); state.dates.clear();
      state.teamQuery = ""; $("#team-search").value = "";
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
    const setTab = (t) => {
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
      const m = D.matches.find((x) => x.no === +b.dataset.no);
      document.querySelectorAll(".match.hl").forEach((x) => x.classList.remove("hl"));
      b.classList.add("hl");
      if (!DESKTOP.matches) window.scrollTo({ top: 0, behavior: "smooth" });
      const v = venues[m.venue];
      map.setView([v.lat, v.lng], Math.max(map.getZoom(), 6), { animate: true });
      openVenueCard(m.venue, m.no);
    });
    $("#groups").addEventListener("click", (e) => {
      const b = e.target.closest("[data-team]"); if (!b) return;
      state.teams.clear(); state.teams.add(b.dataset.team);
      setTab("matches"); render(); $("#results").focus();
    });
    $("#sheet-close").addEventListener("click", () => { closeSheet(); openVenue = null; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) { closeSheet(); openVenue = null; } });
  }

  /* ---------- main render ---------- */
  function render() {
    const list = visible();
    const total = D.matches.filter((m) => state.ko || m.stage === "group").length;
    $("#count").textContent = `${list.length} of ${total} matches`;
    const nActive = state.groups.size + state.venues.size + state.teams.size + state.dates.size;
    $("#active-count").textContent = nActive ? `(${nActive} active)` : "";

    document.querySelectorAll("#f-group [data-g]").forEach((b) => b.setAttribute("aria-pressed", state.groups.has(b.dataset.g)));
    document.querySelectorAll("#f-venue [data-v]").forEach((b) => b.setAttribute("aria-pressed", state.venues.has(b.dataset.v)));
    document.querySelectorAll("#f-team [data-t]").forEach((b) => b.setAttribute("aria-pressed", state.teams.has(b.dataset.t)));
    renderDates();

    // knockout note
    const note = $("#ko-note");
    if (state.ko && state.teams.size) { note.textContent = "Knockout matches are hidden while a team filter is active."; note.hidden = false; }
    else if (state.ko && state.groups.size) { note.textContent = "With a group filter, only round-of-16 ties involving that group are shown; later rounds appear when no group or team filter is active."; note.hidden = false; }
    else note.hidden = true;

    // match list grouped by Brazil date
    let html = "", cur = "";
    for (const m of list) {
      const d = bDate(m);
      if (d !== cur) { cur = d; html += `<h2 class="date-h">${fmtBrDate(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>`; }
      html += cardHtml(m);
    }
    $("#match-list").innerHTML = html || `<p class="empty">No matches fit these filters.</p>`;

    renderGroups();
    updateMarkers(list);
    updateTravel();
    refreshVenueCard();
  }

  function cardHtml(m) {
    const v = venues[m.venue], tp = timeParts(m), ko = m.stage !== "group";
    const iq = matchTeamHit(m).iq ? `<span class="iq">if qualified</span>` : "";
    const tag = ko ? `<span class="stage-tag">${STAGE[m.stage]}</span>` : gtag(m.group);
    const md = ko ? "" : `<span>Matchday ${m.matchday}</span>`;
    return `<button type="button" class="match${ko ? " ko" : ""}" data-no="${m.no}" ${ko ? "" : `style="${gstyle(m.group)}"`}>
      <span class="m-top"><span class="m-time">${esc(tp.time)}</span>${tp.shift}${tag}<span>Match ${m.no}</span>${md}${iq}</span>
      <span class="m-teams">${teamsLine(m)}</span>
      <span class="m-venue">${esc(v.stadium)}, ${esc(v.city)}</span></button>`;
  }

  function renderGroups() {
    $("#groups").innerHTML = `<div class="gtables">${GROUPS.map((g) => {
      const slots = D.teams.filter((t) => t.group === g && t.status === "qualified").sort((a, b) => a.pot - b.pot);
      const p = D.placeholders.find((x) => x.group === g);
      const rows = slots.map((t) => `<li><button type="button" class="tlink" data-team="${t.id}"><span class="team">${flag(t)}${esc(t.name)}</span></button> ${rankPill(t)}${t.host ? ' <span class="muted">(hosts)</span>' : ""}</li>`);
      if (p) rows.push(`<li><span class="po-row">Play-off winner, decided 23 Feb – 6 Mar 2027</span>${p.contenders.map((c) => {
        const t = teams[c];
        return `<button type="button" class="tlink" data-team="${t.id}"><span class="team">${flag(t)}${esc(t.name)}</span></button> ${rankPill(t)}`;
      }).join(" / ")}</li>`);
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
      <p>Data as of ${esc(m.dataAsOf)}. Venue capacities marked “approx.” come from Wikipedia. Map © OpenStreetMap contributors.</p>`;
  }
})();
