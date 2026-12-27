"use strict";
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  ctx = canvas.getContext("2d"),
  panel = $("#panel"),
  dialog = $("dialog"),
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const themes = {
  a: "Atlas",
  c: "Crops",
  m: "Minerals",
  p: "Threats",
  e: "Ecology",
  w: "Water",
  g: "Policy",
};
const icons = [
  "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16",
  "M4 20L16 8M6 18Q1 4 20 4Q21 22 6 18",
  "M2 9l5-6h10l5 6-10 12zM2 9h20M8 9l4 12 4-12-4-6z",
  "M12 3L2 21h20zM12 10v4m0 3v.5",
  "M12 2L5 11h3l-5 7h18l-5-7h3zM12 18v4",
  "M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2z",
  "M2 9l10-6 10 6zM3 21h18M6 12v6m6-6v6m6-6v6",
];
const colors = [
  "#649988",
  "#80ad92",
  "#5b958d",
  "#91b896",
  "#6aa698",
  "#99bca4",
  "#569083",
  "#96b99e",
  "#64a49a",
  "#7daf9b",
  "#7ca792",
  "#76a89d",
  "#76aa90",
  "#85ae94",
  "#4b8b82",
  "#84ad92",
  "#699b8f",
  "#63a293",
  "#87b39c",
  "#75aa8a",
];
let showDams = false,
  damPoints = [],
  damHits = [],
  cards,
  docs,
  R,
  F,
  G,
  U,
  idx = -1,
  cat = "a",
  term = "",
  query = "",
  W,
  H,
  dpr,
  scale,
  origin,
  fitScale,
  labels = true,
  states = true,
  areas = true,
  water = true,
  lakes = true,
  hover = -1,
  hits = [],
  placed = [],
  dark = localStorage.getItem("basinTheme") === "night",
  dragged = false,
  selected = "",
  raf,
  toastTimer;
document.body.classList.toggle("night", dark);
const n = (x) => Math.round(x).toLocaleString("en-US"),
  unique = (a) => [...new Set(a)],
  mobile = () => innerWidth <= 870,
  region = () => idx < 0,
  card = () => cards[idx],
  names = (r, k) =>
    unique(r.rows.filter((t) => t[0] === k).map((t) => t[1])).sort(),
  active = (r) => r.rows.filter(([k, v]) => cat === k && (!term || v === term)),
  msg = (s) => {
    clearTimeout(toastTimer);
    $("#message").hidden = false;
    $("#message").textContent = s;
    toastTimer = setTimeout(() => ($("#message").hidden = true), 2600);
  };
async function load(key, num) {
  const chunks = await Promise.all(
    Array.from({ length: num }, async (_, i) => {
      let r = await fetch(key + i + ".bin");
      if (!r.ok) throw Error(key);
      return r.arrayBuffer();
    }),
  );
  return new Response(
    new Blob(chunks).stream().pipeThrough(new DecompressionStream("gzip")),
  ).json();
}
const cache = new WeakMap();
function path(lines) {
  if (cache.has(lines)) return cache.get(lines);
  let p = new Path2D();
  for (const l of lines) {
    p.moveTo(l[0], -l[1]);
    for (let i = 2; i < l.length; i += 2) p.lineTo(l[i], -l[i + 1]);
  }
  cache.set(lines, p);
  return p;
}
function bounds(lines) {
  let a = Infinity,
    b = a,
    c = -a,
    d = -a;
  for (let l of lines)
    for (let i = 0; i < l.length; i += 2) {
      a = Math.min(a, l[i]);
      b = Math.min(b, -l[i + 1]);
      c = Math.max(c, l[i]);
      d = Math.max(d, -l[i + 1]);
    }
  return [a, b, c, d];
}
const xy = ([x, y]) => [x * scale + origin[0], -y * scale + origin[1]],
  world = (x, y) => [(x - origin[0]) / scale, (y - origin[1]) / scale];
function fit() {
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  dpr = Math.min(devicePixelRatio, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  let [a, b, c, d] = bounds(region() ? G.c.flat() : G.c[idx]),
    top = mobile() ? (region() ? 50 : 84) : 82,
    bt = mobile() ? 78 : 66;
  scale = fitScale = Math.max(
    0.00001,
    Math.min((W - (mobile() ? 34 : 120)) / (c - a), (H - top - bt) / (d - b)),
  );
  origin = [
    (W - (mobile() ? 0 : 10) - (a + c) * scale) / 2,
    (H + top - bt - (b + d) * scale) / 2,
  ];
  paint();
}
function zoom(m, x = W / 2, y = H / 2) {
  let k =
    (Math.max(0.75, Math.min(32, (scale * m) / fitScale)) * fitScale) / scale;
  origin = [x - (x - origin[0]) * k, y - (y - origin[1]) * k];
  scale *= k;
  paint();
}
function paint() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(draw);
}
function base() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function geo() {
  ctx.setTransform(
    scale * dpr,
    0,
    0,
    scale * dpr,
    origin[0] * dpr,
    origin[1] * dpr,
  );
  ctx.lineJoin = ctx.lineCap = "round";
}
function shape(l, fill, stroke, width = 1) {
  const p = path(l);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p, "evenodd");
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width / scale;
    ctx.stroke(p);
  }
}
function pointInside(l, x, y) {
  return ctx.isPointInPath(path(l), x * dpr, y * dpr, "evenodd");
}
function draw() {
  base();
  hits = [];
  placed = [];
  const bg = dark ? "#172d31" : "#f1efe5",
    land = dark ? "#223a3d" : "#e6e8db";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  geo();
  shape(G.n, land, dark ? "#526966" : "#bec8ba", 1.2);
  if (states)
    for (const l of G.a) shape(l, null, dark ? "#455c58" : "#c7cebf", 0.85);
  if (lakes) for (const l of G.l) shape(l, dark ? "#265970" : "#b9dbe2");
  base();
  const step = scale > 0.008 ? 0.25 : scale > 0.002 ? 1 : 2;
  ctx.font = "10px Arial";
  ctx.textAlign = "left";
  ctx.fillStyle = dark ? "#75918a" : "#869387";
  ctx.strokeStyle = dark ? "#b5ebcc10" : "#345e4510";
  ctx.lineWidth = 1;
  for (let x = 0; x < 30; x += step) {
    let [p, q] = xy([x * 1e5, x * 1e5]);
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, H);
    ctx.moveTo(0, q);
    ctx.lineTo(W, q);
    ctx.stroke();
    if (!mobile()) {
      ctx.fillText(x + "°E", p + 4, H - 6);
      ctx.fillText(x + "°N", 5, q - 5);
    }
  }
  if (region() && labels && !mobile()) {
    ctx.textAlign = "center";
    ctx.font = "bold 12px Arial";
    for (let [x, y, s] of [
      [5.1, 14.75, "N I G E R"],
      [7, 5.85, "N I G E R I A"],
      [12.6, 6, "C A M E R O O N"],
    ])
      ctx.fillText(s, ...xy([x * 1e5, y * 1e5]));
  }
  geo();
  G.c.forEach((l, i) => {
    const show = region() ? cat === "a" || active(cards[i]).length : idx === i;
    shape(
      l,
      show
        ? i === hover && region()
          ? "#c5d591"
          : dark
            ? "#2b625a"
            : i === idx
              ? "#96c6aa"
              : colors[i]
        : dark
          ? "#314948"
          : "#d4dfd2",
      dark ? "#172e31" : "#f7f6ed",
      1.65,
    );
  });
  if (!region()) {
    shape(G.c[idx], null, dark ? "#b3e4cd" : "#195e4d", 2);
    if (areas || cat !== "a")
      for (const [id, p] of Object.entries(U[idx]))
        shape(p[4], null, dark ? "#afd5c356" : "#24584658", 0.8);
  }
  if (!region() && cat !== "a")
    for (const id of unique(
      active(card())
        .map((t) => t[2])
        .filter(Boolean),
    ))
      shape(
        U[idx][id][4],
        id === selected ? "#ffa42cbe" : dark ? "#c67e3485" : "#ffcb5f70",
        dark ? "#ebae67" : "#815121",
        1,
      );
  if (water) {
    const ls = region() ? R.map((r) => r[3]) : F[idx].map((r) => r[2]);
    let w =
      (region() ? 1.15 : 1.85) * Math.min(2, Math.pow(scale / fitScale, 0.35));
    if (region()) {
      ctx.globalAlpha = 0.45;
      for (const l of ls) shape(l, null, dark ? "#78caff" : "#5498bd", w);
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.clip(path(G.combined));
    }
    for (let l of ls) shape(l, null, dark ? "#183f5b" : "#e5f7fa", w + 1.25);
    for (let l of ls) shape(l, null, dark ? "#6ac7fe" : "#176aa7", w);
    if (region()) ctx.restore();
  }
  base();
  if (!region() && cat !== "a") {
    const ids = unique(
      active(card())
        .map((t) => t[2])
        .filter(Boolean),
    );
    for (const id of ids) {
      let p = U[idx][id],
        [x, y] = xy(p[3]);
      if (hits.some(([a, b]) => Math.hypot(a - x, b - y) < (term ? 11 : 21)))
        continue;
      const count = active(card()).filter((t) => t[2] === id).length;
      ctx.beginPath();
      ctx.arc(x, y, term ? 5 : 10, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd384";
      ctx.fill();
      ctx.strokeStyle = "#6a4519";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#47351c";
      ctx.font = "bold 11px Arial";
      ctx.textAlign = "center";
      if (!term) ctx.fillText(count, x, y + 4);
      hits.push([x, y, id]);
      placed.push([x - 10, y - 10, x + 10, y + 10]);
    }
    if (labels)
      for (let [x, y, id] of hits) label(U[idx][id][0], x, y + 23, 11);
  }
  damHits = [];
  if (showDams && cat === "a")
    for (let [lon, lat, i, name] of damPoints) {
      if (!region() && idx !== i - 1) continue;
      let [x, y] = xy([lon * 1e5, lat * 1e5]);
      ctx.fillStyle = "#67377c";
      ctx.strokeStyle = "white";
      ctx.lineWidth = 1.4;
      ctx.fillRect(x - 4, y - 4, 9, 9);
      ctx.strokeRect(x - 4, y - 4, 9, 9);
      placed.push([x - 6, y - 6, x + 6, y + 6]);
      damHits.push([x, y, name]);
    }
  if (labels) {
    if (region())
      cards.forEach((r, i) => {
        if (cat === "a" || active(r).length) {
          let [lon, lat] = [
            [8.47, 6.81],
            [7.84, 8.62],
            [11, 9.54],
            [4.35, 11.4],
            [6.65, 9.1],
            [8.73, 12.64],
            [13.43, 8.85],
            [5.87, 10.16],
            [6.8, 7.1],
            [4.86, 10.62],
            [10.87, 11.97],
            [12.58, 11.9],
            [4.34, 9.2],
            [7.14, 13.36],
            [7.77, 10.56],
            [9.18, 7.8],
            [5.18, 12.5],
            [10.92, 7.99],
            [14.39, 11.84],
            [12.1, 10.47],
          ][i];
          let [x, y] = xy([lon * 1e5, lat * 1e5]);
          label(r.name, x, y, mobile() ? 10 : W > 980 ? 13 : 11, true);
        }
      });
    else {
      if (water)
        for (let [i, len, l] of F[idx].slice().sort((a, b) => b[1] - a[1]))
          if (R[i][0] && len > 5000) {
            let line = l.reduce((a, b) => (a.length > b.length ? a : b)),
              m = 2 * Math.floor(line.length / 4);
            let [x, y] = xy(line.slice(m, m + 2));
            label(R[i][0], x, y, 13, false, true);
          }
      if (areas || cat !== "a")
        for (let [name, , area, p] of Object.values(U[idx]).sort(
          (a, b) => b[2] - a[2],
        ))
          if (
            area * Math.pow((scale * 1e5) / 110, 2) > 850 &&
            !hits.some((t) => U[idx][t[2]][0] === name)
          )
            label(name, ...xy(p), 11);
    }
  }
  let dist = ((mobile() ? 60 : 88) * 109) / (1e5 * scale),
    km =
      [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000]
        .filter((x) => x <= dist)
        .pop() || 0.1;
  $("#scale").style.width = (km * 1e5 * scale) / 109 + "px";
  $("#scale").textContent = km + " km";
  if (!mobile()) {
    ctx.fillStyle = dark ? "#d7e4de" : "#426258";
    ctx.font = "bold 11px Arial";
    ctx.textAlign = "center";
    ctx.fillText("N", W - 39, 100);
    ctx.beginPath();
    ctx.moveTo(W - 39, 106);
    ctx.lineTo(W - 32, 129);
    ctx.lineTo(W - 39, 124);
    ctx.lineTo(W - 46, 129);
    ctx.fill();
  }
}
function label(s, x, y, size, split = false, river = false) {
  if (x < -10 || y < 5 || x > W + 10 || y > H) return;
  if (split && mobile() && scale < 0.00036)
    s = s
      .replace("Misau-Komadugu Gana", "Misau")
      .replace("Hadejia Jama’are", "Hadejia")
      .replace("Hadejia Jama'are", "Hadejia")
      .replace("Shemankar-Katsina Ala", "Shemankar");
  let a = split && s.length > 10 ? s.split(/-(.*)/).filter(Boolean) : [s];
  ctx.font =
    (river ? "italic bold " : "600 ") +
    size +
    (river ? "px Georgia" : "px Arial");
  ctx.textAlign = "center";
  let w = Math.max(...a.map((t) => ctx.measureText(t).width)) / 2 + 3,
    h = (a.length * (size + 2)) / 2;
  if (
    placed.some(
      ([l, t, r, b]) => l < x + w && r > x - w && t < y + h && b > y - h,
    )
  )
    return;
  placed.push([x - w, y - h, x + w, y + h]);
  ctx.lineWidth = 3.3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = dark ? "#102b29dc" : "#fffef2ed";
  ctx.fillStyle = river
    ? dark
      ? "#8fdaff"
      : "#07568f"
    : dark
      ? "white"
      : "#17413a";
  a.forEach((s, i) => {
    let v = y - h + size + i * (size + 2);
    ctx.strokeText(s, x, v);
    ctx.fillText(s, x, v);
  });
}
function miniature(i) {
  let lines = G.c[i],
    [a, b, c, d] = bounds(lines),
    s = Math.max(c - a, d - b) * 1.1;
  return (
    '<svg width="42" height="40" aria-hidden="true" viewBox="' +
    [(a + c - s) / 2, (b + d - s) / 2, s, s].join(" ") +
    '"><path fill="' +
    colors[i] +
    '" stroke="#27785d" stroke-width="' +
    s / 65 +
    '" d="' +
    lines
      .map(
        (l) =>
          "M" +
          l
            .filter((_, j) => Math.floor(j / 2) % 4 === 0)
            .map((x, j) => (j % 2 ? -x : x))
            .join(" ") +
          "Z",
      )
      .join(" ") +
    '"/></svg>'
  );
}
const button = (key, v, s, cl = "") =>
  '<button class="' +
  cl +
  '" data-' +
  key +
  '="' +
  esc(v) +
  '">' +
  s +
  "</button>";
function directory() {
  let q = query.trim().toLowerCase(),
    total = 0;
  $("#list").innerHTML =
    cards
      .map((r, i) => {
        if (cat !== "a" && !active(r).length) return "";
        let match = [
          r.id,
          r.name,
          r.slug,
          r.historical_alias,
          ...Object.values(U[i]).map((t) => t[0] + " · " + t[1]),
          ...F[i].map((t) => R[t[0]][0]),
          ...r.rows.map((t) => t[1]),
        ].find((s) => s && s.toLowerCase().includes(q));
        if (!match) return "";
        total++;
        return button(
          "id",
          i,
          miniature(i) +
            "<span><b>" +
            esc(r.name) +
            "</b><small>" +
            (q && match !== r.name ? esc(match) + " · " : "") +
            (cat === "a"
              ? n(r.area_km2) + " km² · " + F[i].length + " river features"
              : names(r, cat).length +
                " types · " +
                unique(
                  active(r)
                    .map((t) => t[2])
                    .filter(Boolean),
                ).length +
                " linked LGAs") +
            "</small></span><i>›</i>",
          "row",
        );
      })
      .join("") ||
    '<p class="empty">No matches. Try another name or topic.</p>';
  $("#total").textContent = total + " of 20";
}
function refs(rows) {
  return rows
    .map(
      ([k, v, id, refs]) =>
        '<div class="src"><b>' +
        esc(
          id ? U[idx][id][0] + " · " + U[idx][id][1] : "Catchment reference",
        ) +
        "</b>" +
        refs
          .map(
            ([i, t]) => "<small>" + esc(docs[i]) + " · " + esc(t) + "</small>",
          )
          .join("") +
        "</div>",
    )
    .join("");
}
function contents() {
  const r = card(),
    types = names(r, cat),
    ids = unique(
      active(r)
        .map((x) => x[2])
        .filter(Boolean),
    ),
    lgas = Object.values(U[idx]),
    terms = unique(r.rows.map((t) => t[0] + t[1]));
  if (cat === "a")
    return (
      '<div class="stats"><div><b>' +
      n(r.area_km2) +
      "</b><small>Area · km²</small></div><div><b>" +
      F[idx].length +
      '</b><small>River features</small></div></div><h3>Explore the evidence</h3><div class="chips">' +
      Object.entries(themes)
        .slice(1)
        .filter(([k]) => names(r, k).length)
        .map(([k, v]) =>
          button("cat", k, v + " <span>" + names(r, k).length + "</span>"),
        )
        .join("") +
      "</div><small>" +
      terms.length +
      " reported types across all themes. Choose a theme to see locations and sources.</small><h3>River network</h3><p>" +
      n(F[idx].reduce((s, t) => s + t[1], 0) / 1000) +
      ' km of mapped lines inside this boundary.</p><div class="chips">' +
      unique(F[idx].map((t) => R[t[0]][0]).filter(Boolean))
        .map((s) => button("river", s, esc(s)))
        .join("") +
      "</div><details><summary>" +
      lgas.length +
      " LGAs · " +
      unique(lgas.map((t) => t[1])).length +
      " states / FCT</summary>" +
      lgas
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map((t) => "<small>" + esc(t[0] + " · " + t[1]) + "</small>")
        .join("") +
      "</details><details><summary>Climate · 2005–2025</summary><p>" +
      n(r.rain) +
      " mm mean annual precipitation · " +
      r.temp +
      " °C mean air temperature. NASA POWER point sample at " +
      r.label_lat +
      "° N, " +
      r.label_lon +
      "° E.</p>" +
      button("climate", "", "View monthly and yearly data", "line") +
      "</details><details><summary>Dam inventory comparison</summary><p>" +
      damPoints.filter((t) => t[2] === idx + 1).length +
      " named dam references from Kouassi et al. (2026). See Map settings to display them. Individual sites and condition are unverified.</p></details>"
    );
  const placedTypes = types.filter((v) =>
    r.rows.some((t) => t[0] === cat && t[1] === v && t[2]),
  );
  return (
    '<div class="pair"><h3>' +
    themes[cat] +
    "</h3>" +
    button("cat", "a", "Overview", "line") +
    "</div><p>" +
    types.length +
    " types · " +
    placedTypes.length +
    " with LGA references</p><small>" +
    (ids.length
      ? "Shaded areas show " +
        ids.length +
        " linked LGAs. Select an area or a topic below to inspect the sources."
      : "The source covers the catchment. No specific LGA is assigned for this selection.") +
    '</small><div class="chips">' +
    button("term", "", "All", term ? "" : "on") +
    [...placedTypes, ...types.filter((v) => !placedTypes.includes(v))]
      .map((v) =>
        button(
          "term",
          v,
          esc(v) + (placedTypes.includes(v) ? " <span>●</span>" : ""),
          term === v ? "on" : "",
        ),
      )
      .join("") +
    "</div><small>● LGA reference &nbsp; · &nbsp; Plain text indicates wider coverage.</small><h3>Evidence by topic</h3>" +
    types
      .filter((v) => !term || term === v)
      .map(
        (v) =>
          "<details " +
          (term ? "open" : "") +
          "><summary>" +
          esc(v) +
          "</summary>" +
          refs(active(r).filter((t) => t[1] === v)) +
          "</details>",
      )
      .join("")
  );
}
function render(reset = true) {
  const bar = $("#bar");
  bar.innerHTML = Object.entries(themes)
    .map(([k, v], i) =>
      !region() && i && !names(card(), k).length
        ? ""
        : button(
            "cat",
            k,
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="' +
              icons[i] +
              '"/></svg>' +
              v,
            k === cat ? "on" : "",
          ),
    )
    .join("");
  bar
    .querySelector(".on")
    ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  $("#focus").innerHTML = region()
    ? ""
    : button("home", "", "‹ All") +
      " <b>" +
      esc(card().name) +
      "</b>" +
      (term ? " · " + esc(term) : "");
  $("#key").innerHTML =
    "<span><i></i>" +
    (region() ? (cat === "a" ? "Catchments" : "With evidence") : "Catchment") +
    "</span>" +
    (showDams && cat === "a"
      ? '<span><i style="background:#67377c"></i>Dam references</span>'
      : "") +
    (water ? '<span><i class="blue"></i>Rivers</span>' : "") +
    (!region() && cat !== "a" && active(card()).some((t) => t[2])
      ? '<span><i class="dot"></i>' +
        (term ? "Linked LGA" : "Types per LGA") +
        "</span>"
      : "");
  if (region()) {
    panel.innerHTML =
      '<div class="sticky"><div class="eyebrow">Northern Nigeria</div><h1>Explore catchments</h1><p>Select a catchment on the map or search the directory.</p><input id="search" type="search" placeholder="Catchment, LGA, river or topic" aria-label="Search the directory" value="' +
      esc(query) +
      '"><div class="meta"><span>' +
      (cat === "a" ? "Directory" : themes[cat]) +
      '</span><span id="total"></span></div></div><div id="list"></div>';
    directory();
    $("#search").oninput = (e) => {
      query = e.target.value;
      directory();
    };
  } else
    panel.innerHTML =
      '<div class="pad"><div class="crumb">' +
      button("home", "", "‹ Directory") +
      '<span class="eyebrow">' +
      card().id +
      "</span></div><h1>" +
      esc(card().name) +
      "</h1>" +
      contents() +
      '<div class="chips">' +
      button("download", "", "Download records ↓") +
      button("modal", "sources", "Sources") +
      "</div></div>";
  panel.scrollTop = 0;
  $("#tip").hidden = true;
  selected = "";
  hover = -1;
  const url = new URL(location.href);
  for (let [k, v] of Object.entries({
    catchment: card()?.id,
    theme: cat === "a" ? "" : cat,
    topic: term,
  }))
    v ? url.searchParams.set(k, v) : url.searchParams.delete(k);
  history.replaceState(null, "", url);
  if (reset) fit();
  else paint();
}
function choose(i) {
  idx = i;
  term = "";
  if (!region() && cat !== "a" && !names(card(), cat).length) cat = "a";
  if (region()) {
    query = "";
    cat = "a";
  }
  document.body.classList.remove("full");
  render();
}
function modal(html) {
  $("article").innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function info(key) {
  modal(
    key === "guide"
      ? '<div class="eyebrow">Using the atlas</div><h2>Follow the water</h2><p>Choose a catchment or use the directory to search for a state, local government area (LGA), river or topic. Drag to move and use the wheel, pinch or + and − to zoom. The target button restores the extent.</p><h3>Read a theme</h3><p>At regional scale, coloured catchments have records for the theme. Select one to see linked LGAs. Amber numbers count distinct types per LGA. Choose a topic to isolate it or select the area for its sources.</p><p>A shaded LGA indicates a report associated with that administrative area. A symbol is placed inside its intersection with the catchment. It does not establish an exact site or that the resource spans that area.</p><p>Unshaded areas may lack evidence. Some catchments extend beyond Nigeria.</p>' +
          button("modal", "sources", "Read about sources", "solid")
      : '<div class="eyebrow">Basin Nexus NG</div><h2>Data & sources</h2><p>Downloads · ' +
          esc(card()?.name || "Regional atlas") +
          '</p><div class="chips">' +
          button("download", "", "Evidence CSV ↓") +
          button("geo", "rivers", "Rivers GeoJSON ↓") +
          button("geo", "areas", "LGA table ↓") +
          '</div><h3>Water geography</h3><p>River.shp is the sole river source. The regional map shows all 693 source features, including lighter context outside the 20 boundaries. Individual maps clip each source feature to the SCMP boundary. Lengths are geodesic. Counts refer to source rows, including unnamed features. The unclear label “c” is withheld.</p><h3>Reported evidence</h3><p>Institutional stakeholder engagements, SCMP documents, the Sokoto–Zamfara plan and thematic maps. Source details are attached to each topic. Legend entries describe the sheet’s scope. Selected policy titles are summaries of references on the sheets.</p><p>Map symbols were matched to sheet legends and registered to catchment outlines. Only screened matches inside a single LGA are linked. Pixel references use sheets scaled to 1,200 pixels high. These are provisional interpretations. Neither field verification nor current operating status is implied.</p><h3>Boundaries & reference data</h3><p>SCMP catchments · GRID3 Nigeria State and LGA Boundaries (2022), geoBoundaries gbOpen (CC BY 4.0), clipped and simplified. Natural Earth country and lake context. Boundaries are indicative. NASA POWER climate point samples. <a href="https://doi.org/10.60507/FK2/YLDK1Y">Kouassi et al. (2026), West Africa Dams and Reservoirs Dataset</a>, CC BY 4.0.</p><p>Designed by <a href="https://bahagogabriel.com">Samuel Bahago Gabriel</a></p>' +
          button("download", "", "Download evidence ↓", "solid"),
  );
}
function climate() {
  const r = card(),
    chart = (list, monthly) => {
      let rows = list.map((t) => [
        monthly
          ? "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[
              t.month - 1
            ]
          : t.year,
        monthly ? t.mean_monthly_precip_mm : t.precip_mm,
        t.mean_t2m_c,
      ]);
      let top = Math.max(...rows.map((t) => t[1]));
      return (
        '<div class="clim"><b>Period</b><b>Precipitation · mm</b><b>Air · °C</b>' +
        rows
          .map(
            ([t, v, m]) =>
              "<span>" +
              t +
              '</span><span style="background:linear-gradient(to right,var(--mint) ' +
              (v / top) * 100 +
              '%,transparent 0)">' +
              v +
              "</span><span>" +
              m +
              "</span>",
          )
          .join("") +
        "</div>"
      );
    };
  modal(
    '<div class="eyebrow">NASA POWER · 2005–2025</div><h2>' +
      esc(r.name) +
      "</h2><p>One sample point at " +
      r.label_lat +
      "° N, " +
      r.label_lon +
      "° E. Conditions vary within the catchment.</p><h3>Monthly means</h3>" +
      chart(r.months, true) +
      "<h3>Annual totals and mean temperatures</h3>" +
      chart(r.years, false),
  );
}
function exportMap(kind) {
  let a = document.createElement("a"),
    data,
    ext;
  if (kind === "rivers") {
    let features = (region() ? R.map((r, i) => [i, null, r[3]]) : F[idx]).map(
      ([i, length, lines]) => ({
        type: "Feature",
        properties: {
          source: "River.shp",
          row: i + 1,
          arcid: R[i][1],
          grid_code: R[i][2],
          Name: R[i][0],
          clip: card()?.id || null,
          clip_m: length,
        },
        geometry: {
          type: "MultiLineString",
          coordinates: lines.map((l) =>
            Array.from({ length: l.length / 2 }, (_, j) => [
              l[2 * j] / 1e5,
              l[2 * j + 1] / 1e5,
            ]),
          ),
        },
      }),
    );
    data = JSON.stringify({ type: "FeatureCollection", features });
    ext = ".geojson";
  } else {
    data =
      "Catchment,State,LGA,Intersection_km2,Source" +
      String.fromCharCode(10) +
      cards
        .flatMap((r, i) =>
          region() || idx === i
            ? Object.values(U[i]).map(([v, s, k]) =>
                [
                  r.name,
                  s,
                  v,
                  k,
                  "GRID3 Nigeria 2022 via geoBoundaries CC BY 4.0",
                ]
                  .map((x) => '"' + String(x).replaceAll('"', '""') + '"')
                  .join(","),
              )
            : [],
        )
        .join(String.fromCharCode(10));
    ext = ".csv";
  }
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = (card()?.slug || "basin-nexus") + "-" + kind + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function download() {
  let rows = [
    ["Catchment", "Theme", "Topic", "LGA", "State", "Source", "Locator"],
  ];
  cards.forEach((r, j) => {
    if (region() || j === idx)
      for (let [k, v, id, links] of r.rows)
        for (let [i, loc] of links)
          rows.push([
            r.name,
            themes[k],
            v,
            ...(id ? U[j][id].slice(0, 2) : ["", ""]),
            docs[i],
            loc,
          ]);
  });
  let link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          rows
            .map((r) =>
              r
                .map((t) => '"' + String(t).replaceAll('"', '""') + '"')
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv" },
    ),
  );
  link.download = (card()?.slug || "basin-nexus") + "-evidence.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
function areaInfo(id) {
  selected = id;
  paint();
  let [name, state, area] = U[idx][id],
    rows = card().rows.filter(
      (t) =>
        t[2] === id &&
        (cat === "a" || t[0] === cat) &&
        (!term || term === t[1]),
    );
  modal(
    '<div class="eyebrow">' +
      esc(state) +
      " · LGA</div><h2>" +
      esc(name) +
      "</h2><p>" +
      n(area) +
      " km² in " +
      esc(card().name) +
      ". LGA references are approximate.</p>" +
      rows.map((t) => "<h3>" + esc(t[1]) + "</h3>" + refs([t])).join("") +
      (rows.length ? "" : "<p>No local record in this selection.</p>"),
  );
}
function riverInfo(i) {
  let a = F[idx].filter(
    (t) => t[0] === i || (R[i][0] && R[t[0]][0] === R[i][0]),
  );
  modal(
    '<div class="eyebrow">River.shp · ' +
      card().id +
      "</div><h2>" +
      esc(R[i][0] || "Unnamed river feature") +
      "</h2><p>" +
      (a.reduce((s, t) => s + t[1], 0) / 1000).toFixed(2) +
      " km inside " +
      esc(card().name) +
      "</p>" +
      a
        .map(
          ([j]) =>
            "<small>Source row " +
            (j + 1) +
            " · arcid " +
            R[j][1] +
            " · grid code " +
            R[j][2] +
            "</small>",
        )
        .join(""),
  );
}
function inspect(x, y, click) {
  geo();
  let s = "",
    action;
  const near = damHits.filter(([a, b]) => Math.hypot(x - a, y - b) < 10);
  if (near.length) {
    s = near.map((t) => t[2]).join(", ");
    action = () =>
      modal(
        '<div class="eyebrow">Compiled dam reference</div><h2>' +
          esc(s) +
          "</h2><p>Published name and position from Kouassi et al. (2026). Identity, position and operation have not been independently verified.</p>" +
          button("modal", "sources", "Sources", "solid"),
      );
  } else if (region()) {
    let j = G.c.findIndex((l) => pointInside(l, x, y));
    if (j !== hover) {
      hover = j;
      paint();
    }
    if (j >= 0) {
      s = cards[j].name + " · " + n(cards[j].area_km2) + " km²";
      action = () => choose(j);
    }
  } else {
    let id = hits
      .filter(([u, v]) => Math.hypot(x - u, y - v) < 13)
      .sort(
        ([a, b], [c, d]) => Math.hypot(x - a, y - b) - Math.hypot(x - c, y - d),
      )[0]?.[2];
    if (!id && !region() && cat !== "a")
      id = unique(
        active(card())
          .map((t) => t[2])
          .filter(Boolean),
      ).find((id) => pointInside(U[idx][id][4], x, y));
    if (!id && water) {
      ctx.lineWidth = 8 / scale;
      let t = F[idx].find((t) =>
        ctx.isPointInStroke(path(t[2]), x * dpr, y * dpr),
      );
      if (t) {
        s = R[t[0]][0] || "Unnamed river feature";
        action = () => riverInfo(t[0]);
      }
    }
    if (!id && !s && (areas || cat !== "a"))
      id = Object.keys(U[idx]).find((id) => pointInside(U[idx][id][4], x, y));
    if (id) {
      s = U[idx][id].slice(0, 2).join(" · ");
      action = () => areaInfo(id);
    }
  }
  base();
  let tip = $("#tip");
  tip.hidden = !s || click;
  tip.textContent = s;
  tip.style.left = Math.min(W - 240, x + 14) + "px";
  tip.style.top = Math.max(0, y - 48) + "px";
  canvas.style.cursor = s ? "pointer" : "grab";
  if (click) action?.();
}
let points = new Map(),
  start;
function pos(e) {
  let b = canvas.getBoundingClientRect();
  return [e.clientX - b.x, e.clientY - b.y];
}
canvas.onwheel = (e) => {
  if (!cards) return;
  e.preventDefault();
  zoom(Math.exp(-e.deltaY * 0.0015), ...pos(e));
};
canvas.onpointerdown = (e) => {
  if (!cards) return;
  canvas.setPointerCapture(e.pointerId);
  start = pos(e);
  points.set(e.pointerId, start);
  dragged = points.size > 1;
};
canvas.onpointermove = (e) => {
  if (!cards) return;
  let [x, y] = pos(e),
    prev = points.get(e.pointerId);
  if (!prev) {
    if (e.pointerType === "mouse") inspect(x, y, false);
    return;
  }
  if (!dragged && Math.hypot(x - start[0], y - start[1]) < 4) return;
  dragged = true;
  $("#tip").hidden = true;
  if (points.size === 2) {
    let [u, v] = [...points.entries()].find(([k]) => k !== e.pointerId)[1];
    zoom(
      Math.hypot(x - u, y - v) /
        Math.max(1, Math.hypot(prev[0] - u, prev[1] - v)),
      u,
      v,
    );
  } else {
    origin[0] += x - prev[0];
    origin[1] += y - prev[1];
    paint();
  }
  points.set(e.pointerId, [x, y]);
};
canvas.onpointerup = (e) => {
  if (points.delete(e.pointerId) && !dragged) inspect(...pos(e), true);
};
canvas.onpointercancel = (e) => points.delete(e.pointerId);
canvas.onpointerleave = () => {
  $("#tip").hidden = true;
  hover = -1;
  if (cards) paint();
};
canvas.onkeydown = (e) => {
  if (!cards) return;
  let move = {
    ArrowUp: [0, 45],
    ArrowDown: [0, -45],
    ArrowLeft: [45, 0],
    ArrowRight: [-45, 0],
  }[e.key];
  if (move) {
    e.preventDefault();
    origin = origin.map((x, i) => x + move[i]);
    paint();
  }
  if ("+-=".includes(e.key)) zoom(e.key === "-" ? 0.8 : 1.25);
};
document.onclick = async (e) => {
  let b = e.target.closest("button");
  if (!b || !cards) return;
  let d = b.dataset;
  if (b.id === "close") {
    dialog.close();
    return;
  }
  if (d.modal) return info(d.modal);
  if (d.download !== undefined) return download();
  if (d.climate !== undefined) return climate();
  if (d.geo !== undefined) return exportMap(d.geo);
  if (d.river) return riverInfo(F[idx].find((t) => R[t[0]][0] === d.river)[0]);
  if (d.home !== undefined) return choose(-1);
  if (d.id !== undefined) return choose(+d.id);
  if (d.cat) {
    cat = d.cat;
    term = "";
    render(false);
    return;
  }
  if (d.term !== undefined) {
    term = d.term;
    render(false);
    return;
  }
  switch (b.id) {
    case "plus":
      zoom(1.4);
      break;
    case "minus":
      zoom(1 / 1.4);
      break;
    case "reset":
      fit();
      break;
    case "theme":
      dark = !dark;
      localStorage.setItem("basinTheme", dark ? "night" : "day");
      document.body.classList.toggle("night", dark);
      paint();
      break;
    case "share":
      try {
        await navigator.clipboard.writeText(location.href);
        msg("Map link copied");
      } catch {
        modal(
          '<h2>Share this map</h2><input readonly value="' +
            esc(location.href) +
            '">',
        );
        $("article input").select();
      }
      break;
    case "expand":
      document.body.classList.toggle("full");
      fit();
      break;
    case "layers":
      modal(
        "<h2>Map settings</h2>" +
          [
            "River network",
            "Map labels",
            "State boundaries",
            "LGA outlines in overview",
            "Lake context",
            "Named dam references · Atlas view",
          ]
            .map(
              (s, i) =>
                '<label><input type="checkbox" ' +
                ([water, labels, states, areas, lakes, showDams][i]
                  ? "checked"
                  : "") +
                ">" +
                s +
                "</label>",
            )
            .join("") +
          "<small>Topic views retain LGA outlines. Dam references are published records from Kouassi et al. (2026). Locations and operational status are unverified.</small>",
      );
      document.querySelectorAll("article input").forEach(
        (t) =>
          (t.onchange = () => {
            [water, labels, states, areas, lakes, showDams] = Array.from(
              document.querySelectorAll("article input"),
              (t) => t.checked,
            );
            render(false);
          }),
      );
      break;
  }
};
dialog.onclose = () => {
  selected = "";
  if (cards) paint();
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("full")) {
    document.body.classList.remove("full");
    fit();
  }
});
Promise.all([
  load("d", 1),
  load("g", 1),
  load("r", 4),
  load("f", 3),
  load("u", 2),
])
  .then(([data, g, r, f, u]) => {
    ({ cards, docs, damPoints } = data);
    G = g;
    G.combined = G.c.flat();
    R = r;
    F = f;
    U = u;
    const params = new URLSearchParams(location.search),
      q = params.get("catchment");
    idx = cards.findIndex((t) =>
      [t.id, t.slug, t.name, t.id.slice(-3)].includes(q),
    );
    let k = params.get("theme");
    if (Object.hasOwn(themes, k) && (region() || names(card(), k).length))
      cat = k;
    if (!region() && names(card(), cat).includes(params.get("topic")))
      term = params.get("topic");
    render();
    new ResizeObserver(fit).observe($("#map"));
  })
  .catch((e) => {
    console.error(e);
    panel.innerHTML =
      '<div class="pad">The atlas could not load. Please refresh using a current browser.</div>';
  });
