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
const pictograms = {
  gold: "M5 9 9 4 16 5 21 11 17 19 8 20 3 14Z M9 4 11 11 8 20 M16 5 11 11 21 11",
  lithium: "M8 3h8v2h-8z M6 6h12v15H6z M13 8l-4 6h4l-2 5 6-8h-4z",
  coal: "M3 14 6 6 14 3 21 8 19 18 11 22 4 19Z M6 6l7 8 8-6 M13 14l-2 8 M4 19l9-5",
  limestone: "M3 6h18v5H3z M3 13h18v5H3z M10 6v5 M16 13v5",
  ironore: "M4 4v10c0 9 16 9 16 0V4h-5v10c0 3-6 3-6 0V4z M4 8h5 M15 8h5",
  magnetite: "M4 4v10c0 9 16 9 16 0V4h-5v10c0 3-6 3-6 0V4z M4 8h5 M15 8h5",
  manganese: "M3 19l4-13 5 8 5-8 4 13 M6 17h12 M10 9l2 5 2-5",
  mica: "M4 8l13-5 4 6-13 5z M4 12l13-5 M4 16l13-5 M4 20l13-5",
  gypsum: "M5 21 8 4 13 7 11 20 M11 20 16 2 20 6 17 20 M3 21h18",
  kaolin: "M7 5h10 M9 5v4c-6 3-5 11 3 12 8-1 9-9 3-12V5 M7 15h10",
  clay: "M3 9h18v12H3z M3 14h18 M11 9v5 M7 14v7 M16 14v7",
  granite: "M2 18 6 6 13 3 22 12 20 21H5z M6 6l7 9 9-3 M13 15l-1 6",
  barite: "M3 21 6 6 10 3 13 6 16 2 20 8 22 21z M6 6l3 15 M16 2l1 19 M13 6l4 3",
  quartz:
    "M6 20 5 8 10 2h6l4 6-1 12-7 3z M10 2v11l2 10 M16 2l-4 11 7 7 M5 8l7 5 8-5",
  quartzite: "M4 19 6 7 12 3 19 8 20 19 12 22z M6 7l6 10 7-9 M12 17v5",
  feldspar: "M3 7 9 3 19 6 21 18 9 21 3 15z M9 3v18 M3 15l18 3 M9 12l10-6",
  graphite: "M3 8l9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  goldnugget: "M5 9 9 4 16 5 21 11 17 19 8 20 3 14Z M9 4 11 11 8 20",
  amethyst:
    "M12 2 18 7 21 14 12 22 3 14 6 7Z M6 7h12 M3 14h18 M12 2v20 M6 7l6 7 6-7",
  sapphire: "M12 2 5 9 5 16 12 22 19 16 19 9z M5 9h14 M5 16h14 M12 2v20",
  tourmaline: "M8 2h8l4 5-2 15H6L4 7z M8 2l-1 20 M16 2l1 20 M4 7h16",
  topaz: "M12 2 18 5 21 13 12 22 3 13 6 5z M6 5l6 8 6-8 M3 13h18 M12 13v9",
  ruby: "M12 2 19 8 17 18 12 22 7 18 5 8z M5 8h14 M12 2v20",
  talc: "M4 9l7-6 10 4-2 12-8 3-8-5z M4 9l15 10 M11 3l0 19",
  copper: "M12 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M12 18v4 M9 21h6 M6 8l12 6",
  lead: "M6 3h12l3 18H3z M9 8h6 M10 12h4 M9 17h6",
  zinc: "M4 5h16M4 19h16 M19 5 5 19 M5 5l14 14",
  tin: "M4 5h16l-3 15H7z M8 9h8 M8 13h8 M9 17h6",
  dolomite: "M3 8l6-5 12 5-2 11-10 2-6-7z M9 3v18 M3 8l16 11",
  bentonite: "M3 7q9-6 18 0 M3 12q9-6 18 0 M3 17q9-6 18 0 M3 21q9-6 18 0",
  fluorite: "M12 3 21 8v9l-9 5-9-5V8z M12 3v10 M3 8l9 5 9-5 M12 13v9",
  laterite: "M3 18 6 7l8-4 7 9-3 9H7z M6 7l12 14 M14 3v12",
  beryl: "M7 3h10l4 6-4 12H7L3 9z M7 3l3 7-3 11 M17 3l-3 7 3 11 M3 9h18",
  sharp_sand:
    "M3 20 6 11 10 18 14 9 18 17 21 10 M3 20h18 M5 6h1 M13 3h1 M19 6h1",
  asbestos: "M4 4q8 5 16 0 M4 9q8 5 16 0 M4 14q8 5 16 0 M4 19q8 5 16 0",
  kyanite: "M5 3l6 2 4-2 5 5-4 13H8L4 8z M11 5l0 16 M5 11h13",
  ballclay: "M3 8h18l-3 12H6z M3 8q9-10 18 0 M8 15h8",
  columbite: "M3 7l8-4 10 5-5 13-10-3z M11 3l1 12-6 3 M12 15l9-7",
  gemstone: "M5 4h14l4 7-11 11L1 11z M5 4l7 7 7-7 M1 11h22 M12 11v11",
  hydrocarbon: "M12 2Q4 12 4 16a8 8 0 0 0 16 0Q20 12 12 2z M8 15q0 5 5 5",
  marl: "M3 7h18 M3 11h18 M3 15h18 M3 19h18 M6 7l4 12 M15 7l3 12",
  phosphate:
    "M12 2v6 M12 16v6 M2 12h6 M16 12h6 M5 5l5 5 M14 14l5 5 M19 5l-5 5 M10 14l-5 5 M9 9h6v6H9z",
  smokyquartz:
    "M7 21 5 9 11 2h5l4 8-2 11z M11 2v11l2 9 M16 2l-3 11 5 8 M5 9l8 4 7-3",
  zircon: "M12 2l7 5 2 11-9 4-9-4L5 7z M5 7h14 M12 2v20 M3 18l9-7 9 7",
  monazite: "M12 2l9 8-3 11H6L3 10z M12 2v19 M3 10h18 M6 21l15-11",
  wolframite: "M3 5h18l-5 16H8z M3 5l8 16 M21 5l-8 16 M8 11h8",
  tantalite: "M5 2h14l3 10-3 10H5L2 12z M8 6h8 M7 12h10 M8 18h8",
  uranium: "M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M12 10l-9 6 3 5 6-4 6 4 3-5z",
  ginger: "M10 3q-3 3 0 6l-6 2q-3 3 2 6l4-1 2 6 6-2-2-5 5-3-4-4-3 2z",
  cowpea: "M12 3C3 4 2 18 12 21c10-3 9-17 0-18z M8 10q4-4 8 0 M9 15q3 3 6 0",
  pepper: "M12 4q-8 0-8 8 0 8 6 10 7-3 10-11 0-7-8-7z M12 4l2-3 M13 4l6-1",
  plantain: "M5 3q-5 12 4 18 10 4 12-8Q13 19 5 3z M8 4q0 9 9 11",
  palmoil: "M12 3Q5 11 5 15A7 7 0 0 0 19 15Q19 11 12 3ZM9 15Q9 18 12 18",
  fish: "M2 12q6-8 14-5l6 5-6 5q-8 3-14-5z M9 12h.5 M16 7v10",
  elephants: "M5 3h13l3 7-3 10h-4v-6h-3v6H7v-7H4z M10 7h.5 M18 9v7",
  gumarabic: "M12 2 6 8l4 5-4 6 6 3 6-3-4-6 4-5z M12 10v12",
  locustbean: "M4 5q9-4 16 2 0 13-16 12Q0 14 4 5z M8 11h1 M12 14h1 M16 10h1",
  irrigationscheme: "M4 22V4h4v18 M15 22V8h5v14 M4 10h16 M4 15q4-3 8 0t8 0",
  soildegradation: "M2 5h20 M5 10l5 5-4 6 M12 10l6 8 4-4 M3 22h19",
  dam: "M3 4v17 M21 4v17 M7 7h10l-2 14H9z M7 11h10 M9 16h6 M2 23q4-3 8 0t8 0t5 0",
  borehole: "M10 3h4v11h-4z M7 14h10v3H7z M12 17v5 M4 22h16 M7 5l-4 3",
  lake: "M2 10q5-5 10 0t10 0 M2 15q5-5 10 0t10 0 M2 20q5-5 10 0t10 0",
  river: "M4 2q14 5 0 10t0 10 M10 2q14 5 0 10t0 10",
  spring: "M12 3v7 M7 6l5 4 5-4 M4 13q4-4 8 0t8 0 M4 18q4-4 8 0t8 0",
  reservoir: "M3 20V7l9-4 9 4v13 M3 15q4-4 9 0t9 0 M3 20q4-4 9 0t9 0",
  wetland:
    "M3 21q4-3 9 0t9 0 M7 19V7 M7 12l-3-4 M7 10l4-4 M16 19V5 M16 10l4-4 M16 12l-4-4",
  fishing: "M5 3H15V16Q15 24 6 20L4 14L9 16M12 6L15 8L19 4",
  grazing: "M3 19l5-5 4 3 4-7 5 9 M5 5v6 M2 8h6 M18 3v8 M15 6h6",
  grazingreserve: "M3 20V4h18v16z M8 19l4-6 4 6 M8 8h8 M12 4v7",
  forestreserve: "M12 2 4 13h5L3 19h18l-6-6h5z M12 18v4",
  forest: "M12 2 4 13h5L3 19h18l-6-6h5z M12 18v4",
  nationalpark: "M3 20 9 4l5 9 4-7 3 14z M7 17h12",
  wildlife: "M5 9 3 6 7 5l5 3 5-3 4 1-2 3-2 7-5 5-5-5z M9 13h.5 M15 13h.5",
  crocodilepond: "M2 14q5-8 15-4l5 4-5 4q-10 3-15-4z M4 14l4-1 2 2 2-2 2 2 2-2",
  hotsprings: "M4 19q4-4 8 0t8 0 M8 15q-4-3 0-6t0-6 M14 15q-4-3 0-6t0-6",
  flooding: "M3 4h18v6H3z M3 15q4-4 9 0t9 0 M3 20q4-4 9 0t9 0 M12 5v5",
  erosion: "M3 6h18 M3 10h10l-4 4 3 5 M15 10l6 3-3 8 M3 21h9",
  drought: "M12 2a7 7 0 1 1 0 14 7 7 0 0 1 0-14z M3 22l5-4 4 3 4-3 5 4",
  deforestation: "M12 3 5 14h5l-6 6h16l-6-6h5z M12 16v5 M3 3l18 18",
  siltation: "M3 4h18v7H3z M3 12q5 5 9 0t9 0 M3 18q5-3 9 0t9 0",
  waterpollution:
    "M12 2Q3 13 3 16a9 9 0 0 0 18 0Q21 13 12 2z M7 17h10 M9 13h1 M15 13h1",
  landdegradation: "M3 4l7 7-4 5 7 5 8-7-5-4 3-6 M3 21h18",
  desertification: "M3 19q5-5 10-2t8-3 M4 21h17 M14 4v8 M10 8h8 M7 6l2 2",
  rice: "M12 22V3 M12 7 5 4 M12 11 19 7 M12 15 5 12 M12 19l7-4 M5 4l2 3 M19 7l-2 3 M5 12l2 3",
  maize:
    "M12 3c-4 3-6 7-5 12l5 6 5-6c1-5-1-9-5-12z M9 8h6 M9 12h6 M10 16h4 M7 17 3 8 M17 17l4-9",
  millet:
    "M12 22V3 M12 4l-5 3 M12 7l5 2 M12 10l-5 3 M12 13l5 3 M12 16l-5 3 M5 5l2 2 M17 7l-2 2",
  sorghum:
    "M12 22v-9 M12 13l-8-5 M12 12l7-7 M12 9l-5-5 M8 3l4 4 4-4 M4 8l2 5 M19 5l1 6",
  soybeans: "M5 7q7-7 14 0t0 10q-7 7-14 0T5 7z M8 11h1 M12 14h1 M16 10h1",
  cassava: "M12 3v7 M3 7l9 4 9-4 M12 11l-6 10 M12 11l6 10 M12 11v11",
  yam: "M7 3c-4 3-4 10-2 15 3 6 12 4 14-2 3-9-3-16-12-13z M8 9l5 3 M9 16l5-2",
  groundnut:
    "M10 3c-6 0-6 9-2 10-5 5-2 10 4 9 6 1 9-4 4-9 4-2 4-10-2-10-3 0-4 2-6 2z M9 7l7 10",
  sesame: "M12 22V3 M8 6l-4 3 4 3 4-3z M16 10l4 3-4 3-4-3z",
  cotton: "M12 8c-4-6-9-3-8 3-6 2-2 11 4 8 5 5 10 1 8-3 8-2 5-10 0-9z M12 18v4",
  banana: "M5 3q-5 12 4 18 10 4 12-8Q13 19 5 3z",
  tomato:
    "M12 5C2 4 1 21 12 22c11-1 10-18 0-17z M12 6l-4-4 M12 6l4-4 M5 6l7 0 7 0",
  onion:
    "M12 3C3 8 3 18 12 22c9-4 9-14 0-19z M12 3V1 M8 9q4 6 0 12 M16 9q-4 6 0 12",
  cocoa: "M12 2c-10 5-9 17 0 20 9-3 10-15 0-20z M12 2v20 M7 7l10 10 M17 7 7 17",
  wheat: "M12 22V3 M12 6l-5-3 M12 9l5-3 M12 12l-5-3 M12 15l5-3 M12 18l-5-3",
  sugarcane: "M9 22V3 M15 22V3 M8 8h8 M8 14h8 M9 7l-5-3 M15 12l6-4",
  sheabutter:
    "M12 3c-8 2-10 12-5 17 4 4 10 1 11-4 2-7-1-12-6-13z M9 9q6 6 3 10",
  peanut:
    "M10 3c-6 0-6 9-2 10-5 5-2 10 4 9 6 1 9-4 4-9 4-2 4-10-2-10-3 0-4 2-6 2z",
  beans: "M5 20C-2 11 8 1 16 3S20 15 13 13Q10 12 10 17T5 20ZM7 12Q8 8 12 8",
  cabbage:
    "M3 10Q12 -4 21 10Q22 22 12 21Q2 20 3 10ZM3 9Q15 12 15 20M21 9L12 14M8 7L12 11L16 7",
  carrot: "M3 21L9 6Q15 5 18 13ZM14 8L15 2M16 9L21 4M18 11L22 10M8 11L11 14",
  cashew: "M6 4Q20 0 18 12Q14 15 7 12ZM11 14Q5 21 13 21Q20 19 16 16L13 18",
  citrus: "M12 4A9 9 0 1 0 12.1 4ZM12 4V21M4 8L20 17M4 17L20 8",
  garlic:
    "M10 3Q11 8 4 10Q-1 22 12 20Q25 22 20 10Q14 9 14 3ZM11 9Q5 16 11 20M14 9Q19 16 13 20",
  mango: "M10 6C21 0 25 18 11 21Q-2 22 5 14ZM11 6Q7 1 3 4L9 7",
  melon:
    "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 3C4 9 6 18 12 21C19 17 19 6 12 3Z",
  watermelon:
    "M2 7H22C20 25 4 25 2 7ZM3 10Q12 24 21 10M8 10V11M13 10V12M17 10V11",
  okra: "M3 21Q5 10 12 5L19 12Q10 20 3 21ZM16 9L21 3M4 20L13 11",
  potato: "M4 9C6 1 21 2 21 10Q21 19 10 21Q0 21 4 9ZM9 9h1M15 13h1M8 16h1",
  sweetpotato:
    "M2 19Q6 19 6 11Q8 3 16 5L22 3Q18 6 18 13Q15 21 8 19ZM10 14L13 11",
  palmkernel:
    "M6 10Q11 2 18 7Q23 15 13 21Q1 20 6 10ZM9 15Q9 6 15 10Q19 18 9 15Z",
  oilpalm:
    "M10 22L12 8M2 9Q5 3 12 8Q18 2 22 9M5 15Q5 9 12 8Q19 9 19 15M12 8L10 3",
  leaf: "M4 21L15 10M6 18Q1 4 21 4Q20 23 6 18ZM10 15L10 10M12 13H16",
  apple: "M12 7C24 0 22 21 15 21L12 20L9 21C2 21 0 0 12 7ZM12 7L10 2L16 3Z",
  birds: "M2 6Q10 6 12 14Q16 5 22 7M5 16Q10 15 13 21Q15 16 20 15",
  hippo:
    "M5 10L3 4L9 6H15L21 4L19 10C25 20 17 22 12 20C6 22 -1 19 5 10ZM8 10H9M15 10H16M5 15Q12 12 19 15M9 17H10M14 17H15",
  honey:
    "M2 7L7 4L12 7V13L7 16L2 13ZM12 7L17 4L22 7V13L17 16L12 13M7 16V19L12 22L17 19V16",
  fire: "M12 2Q20 8 20 15A8 7 0 1 1 4 15L7 7L10 12ZM10 20L13 13L16 20",
  mine: "M3 21L17 5M7 3Q20 2 21 16L13 8Z",
  bug: "M7 9Q12 3 17 9V16Q12 25 7 16ZM10 6L7 2M14 6L17 2M3 8L7 11H17L21 8M3 18L7 15H17L21 18M12 11V20",
  conflict: "M2 5L19 20M4 20L21 5M3 13L10 21M14 21L21 13",
  thermo: "M7 14V5A3 3 0 0 1 13 5V14A5 5 0 1 1 7 14ZM10 10V18M17 5H21M17 10H20",
  rain: "M5 13C0 13 1 6 6 7C7 1 17 1 18 7C24 7 23 13 19 13ZM7 16L5 20M13 16L11 21M19 16L17 20",
  shield: "M12 2L21 6L19 15L12 22L5 15L3 6ZM12 8V13M12 16V17",
  people:
    "M4 7A3 3 0 1 0 10 7A3 3 0 1 0 4 7M2 20Q7 7 12 20M14 7A3 3 0 1 0 20 7A3 3 0 1 0 14 7M12 20Q17 7 22 20",
  walk: "M12 7A2 2 0 1 0 12 3A2 2 0 0 0 12 7ZM5 13L10 9L15 13H21M6 22L10 15L11 10M10 15L16 17L18 22",
  power: "M14 2L4 14H11L9 22L21 9H13Z",
  bin: "M4 7H20L18 21H6ZM2 7H22M9 3H15M10 11V17M14 11V17",
  road: "M9 3L3 21M15 3L21 21M12 4V8M12 13V19",
  law: "M3 8L12 3L21 8ZM6 11V18M12 11V18M18 11V18M3 21H21",
  alert: "M12 3L2 21H22ZM12 10V14M12 17V18",
  chain: "M9 8L13 4Q20 0 21 8L16 14M15 16L10 21Q2 23 3 15L7 10M8 16L16 8",
  sand: "M2 20L9 10L14 15L17 12L22 20ZM5 6H6M12 4H13M17 7H18M9 17H10",
  salt: "M3 7L12 3L21 7V17L12 21L3 17ZM3 7L12 12L21 7M12 12V21",
  agate: "M3 11L7 4L17 3L22 13L15 21L6 19ZM8 10L14 7L17 13L12 17L8 14Z",
  bar: "M3 17L7 8H18L22 17ZM4 17V21H21V17M10 8L13 4H19",
  gauge:
    "M5 21V3H14V21M5 8H10M5 13H9M5 18H10M14 14Q17 11 21 14M14 19Q17 16 21 19",
  pump: "M3 8H17L21 12V16H16V13H3ZM11 8V3M7 3H15M18 19V21",
  waterfall:
    "M2 4H13Q20 4 20 11V17M2 8H12Q16 8 16 15V17M7 8V16M11 10V17M4 21Q8 18 12 21T21 21",
  groundwater: "M2 6H22M3 10H9M15 10H21M12 10V18L8 14M12 18L16 14M3 21H21",
  port: "M12 3V21M6 7H18M3 14Q12 27 21 14M3 18V13H7M17 13H21V18",
  sprinkler: "M12 21V11M5 21H19M2 9Q6 3 12 11Q17 3 22 9M12 6V2",
  dyke: "M2 20L7 6H13L18 20ZM14 11H22M16 15H22",
  weather: "M12 22V4M12 4L21 9L12 13M4 6H8M2 12H8M5 17H9",
  weir: "M3 3V21M11 3V21M3 7H11M3 13H11M3 19H11M12 11Q18 11 18 18L22 18",
};
const badges = {
  "cBambara nut": ["groundnut", "#267244"],
  cBeans: ["beans", "#7c421f"],
  cCabbage: ["cabbage", "#267244"],
  cCarrot: ["carrot", "#b14f08"],
  cCashew: ["cashew", "#176a67"],
  cCassava: ["cassava", "#825027"],
  cCitrus: ["citrus", "#267244"],
  cCocoa: ["cocoa", "#b14c20"],
  cCotton: ["cotton", "#825382"],
  cCowpea: ["cowpea", "#267244"],
  cGarlic: ["garlic", "#176a67"],
  cGinger: ["ginger", "#825382"],
  cGroundnut: ["groundnut", "#9c4222"],
  "cIrish potato": ["potato", "#267244"],
  cMaize: ["maize", "#9b6503"],
  cMango: ["mango", "#7c421f"],
  cMelon: ["melon", "#7c421f"],
  cMillet: ["millet", "#7c421f"],
  "cOil palm": ["oilpalm", "#436a21"],
  cOkra: ["okra", "#297539"],
  cOnion: ["onion", "#8b3e74"],
  "cPalm kernel": ["palmkernel", "#176a67"],
  "cPalm oil": ["palmoil", "#436a21"],
  cPepper: ["pepper", "#b14c20"],
  cPlantain: ["plantain", "#537415"],
  "cPlateau potatoes": ["potato", "#486136"],
  cPotato: ["potato", "#825382"],
  cRice: ["rice", "#176a67"],
  cSesame: ["sesame", "#7c421f"],
  "cShea butter": ["sheabutter", "#7c421f"],
  cSorghum: ["sorghum", "#7c421f"],
  cSoybeans: ["soybeans", "#b14c20"],
  cSugarcane: ["sugarcane", "#7c421f"],
  "cSweet potato": ["sweetpotato", "#267244"],
  cTomato: ["tomato", "#b62c29"],
  cVegetables: ["leaf", "#176a67"],
  cWatermelon: ["watermelon", "#197446"],
  cWheat: ["wheat", "#825382"],
  cYam: ["yam", "#436a21"],
  "eAudukenchi grazing reserve": ["grazingreserve", "#6e5471"],
  eBirds: ["birds", "#395738"],
  "eBobi grazing reserve": ["grazingreserve", "#4f7028"],
  "eCrocodile pond": ["crocodilepond", "#195363"],
  "eCyperus rotundus": ["wetland", "#6e5471"],
  eElephants: ["elephants", "#395738"],
  eFish: ["fish", "#4f7028"],
  eFisheries: ["fish", "#725935"],
  eFishing: ["fishing", "#19644a"],
  eForest: ["forest", "#725935"],
  "eForest reserve": ["forestreserve", "#6e5471"],
  "eGame reserve": ["wildlife", "#486686"],
  "eGarungabas grazing reserve": ["grazingreserve", "#056771"],
  eGrazing: ["grazing", "#4f7028"],
  "eGrazing reserve": ["grazingreserve", "#486686"],
  "eGum arabic": ["gumarabic", "#725935"],
  eHippo: ["hippo", "#19644a"],
  eHoney: ["honey", "#725935"],
  "eLocust bean": ["locustbean", "#19644a"],
  eMahogany: ["forest", "#395738"],
  "eMasuga grazing reserve": ["grazingreserve", "#395738"],
  "eNational park": ["nationalpark", "#395738"],
  "eOil palm": ["oilpalm", "#486686"],
  ePterocarpus: ["forest", "#19644a"],
  "eRinga grazing reserve": ["grazingreserve", "#19644a"],
  eRubber: ["forest", "#4f7028"],
  eTamarind: ["forest", "#056771"],
  "eTungan bako grazing reserve": ["grazingreserve", "#725935"],
  "eUgu grazing reserve": ["grazingreserve", "#195363"],
  eWetland: ["wetland", "#19644a"],
  eWildlife: ["wildlife", "#19644a"],
  "eWildlife park": ["wildlife", "#6e5471"],
  mAgate: ["agate", "#886524"],
  mAmethyst: ["amethyst", "#344963"],
  mAquamarine: ["sapphire", "#287065"],
  mAsbestos: ["asbestos", "#166378"],
  mAzurite: ["agate", "#287065"],
  "mBall clay": ["ballclay", "#873348"],
  mBarite: ["barite", "#886524"],
  mBauxite: ["laterite", "#287065"],
  mBentonite: ["bentonite", "#774639"],
  mBeryl: ["beryl", "#57687c"],
  mCalcium: ["salt", "#774639"],
  mCassiterite: ["tin", "#774639"],
  mChalcopyrite: ["copper", "#51528b"],
  mClay: ["clay", "#57687c"],
  mCoal: ["coal", "#323a41"],
  mColumbite: ["columbite", "#886524"],
  mCopper: ["copper", "#a04e21"],
  mCorundum: ["ruby", "#166378"],
  mDiatomite: ["limestone", "#344963"],
  mDolomite: ["dolomite", "#344963"],
  mEmerald: ["gemstone", "#006c4d"],
  mEvaporite: ["salt", "#714a71"],
  mFeldspar: ["feldspar", "#714a71"],
  mFireclay: ["clay", "#886524"],
  mFluorite: ["fluorite", "#886524"],
  mGalena: ["lead", "#166378"],
  mGemstone: ["gemstone", "#57687c"],
  "mGlass sand": ["sand", "#344963"],
  mGold: ["gold", "#986600"],
  mGranite: ["granite", "#873348"],
  mGraphite: ["graphite", "#344963"],
  mGypsum: ["gypsum", "#57687c"],
  mHydrocarbon: ["hydrocarbon", "#51528b"],
  mIlmenite: ["ironore", "#51528b"],
  mIron: ["ironore", "#873348"],
  "mIron ore": ["ironore", "#886524"],
  "mIron stones": ["ironore", "#57687c"],
  mIronstone: ["ironore", "#714a71"],
  mKaolin: ["kaolin", "#873348"],
  mKyanite: ["kyanite", "#886524"],
  mLaterite: ["laterite", "#714a71"],
  mLead: ["lead", "#886524"],
  "mLead-zinc": ["lead", "#774639"],
  mLimestone: ["limestone", "#166378"],
  mLithium: ["lithium", "#604298"],
  mMagnetite: ["magnetite", "#166378"],
  mMalachite: ["agate", "#51528b"],
  mManganese: ["manganese", "#287065"],
  mMarble: ["quartzite", "#344963"],
  mMarl: ["marl", "#774639"],
  mMica: ["mica", "#774639"],
  mMonazite: ["monazite", "#287065"],
  mPetroleum: ["hydrocarbon", "#873348"],
  mPhosphate: ["phosphate", "#51528b"],
  mPotash: ["salt", "#287065"],
  mQuartz: ["quartz", "#166378"],
  mQuartzite: ["quartzite", "#57687c"],
  "mRiver gravels": ["sand", "#714a71"],
  "mRiver sand": ["sand", "#57687c"],
  "mRiverbed sand": ["sand", "#166378"],
  mRuby: ["ruby", "#a22243"],
  mSalt: ["salt", "#166378"],
  "mSand/laterite": ["sand", "#774639"],
  mSapphire: ["sapphire", "#1c4ca3"],
  mShale: ["mica", "#714a71"],
  "mSharp sand": ["sand", "#886524"],
  mSilica: ["quartz", "#873348"],
  "mSilica sand": ["sand", "#287065"],
  mSilver: ["bar", "#166378"],
  "mSmoky quartz": ["smokyquartz", "#51528b"],
  "mSoda ash": ["salt", "#886524"],
  mTalc: ["talc", "#344963"],
  mTantalite: ["tantalite", "#714a71"],
  mThorium: ["uranium", "#57687c"],
  mTin: ["tin", "#287065"],
  mTopaz: ["topaz", "#51528b"],
  mTourmaline: ["tourmaline", "#873348"],
  mUranium: ["uranium", "#166378"],
  mWolframite: ["wolframite", "#57687c"],
  mZinc: ["zinc", "#166378"],
  mZircon: ["zircon", "#166378"],
  "pBiodiversity loss": ["deforestation", "#b54912"],
  "pChemical residue pollution": ["waterpollution", "#784a24"],
  "pChild labour in artisanal mining": ["mine", "#9a5224"],
  "pClimate change": ["thermo", "#784a24"],
  "pClimate variability": ["thermo", "#693548"],
  "pCrop pests": ["bug", "#854032"],
  "pCrop pests and diseases": ["bug", "#693548"],
  "pDam siltation": ["siltation", "#9a5224"],
  pDeforestation: ["deforestation", "#693548"],
  pDesertification: ["desertification", "#784a24"],
  pDrought: ["drought", "#784a24"],
  "pEarly girl marriage": ["people", "#854032"],
  pEncroachment: ["landdegradation", "#693548"],
  "pEnvironmental degradation": ["landdegradation", "#743d65"],
  pErosion: ["erosion", "#693548"],
  "pErratic rainfall": ["rain", "#854032"],
  "pExcessive artisanal mining": ["mine", "#a13730"],
  "pFall armyworm": ["bug", "#784a24"],
  "pFarmer-herder conflict": ["conflict", "#9a5224"],
  pFlooding: ["flooding", "#2b5f87"],
  "pForced migration": ["walk", "#784a24"],
  "pGender-based violence": ["shield", "#9a5224"],
  "pGroundwater scarcity": ["groundwater", "#743d65"],
  "pGully erosion": ["erosion", "#743d65"],
  "pIllegal grazing": ["grazing", "#743d65"],
  "pInadequate extension services": ["people", "#93345e"],
  "pInadequate power supply": ["power", "#854032"],
  pInsecurity: ["shield", "#693548"],
  "pLack of legal coordination": ["law", "#b54912"],
  "pLack of political will": ["law", "#9a5224"],
  "pLand degradation": ["landdegradation", "#9a5224"],
  "pMining pollution": ["mine", "#93345e"],
  "pOpen defecation": ["alert", "#743d65"],
  "pOverlapping functions": ["chain", "#a13730"],
  pPoaching: ["wildlife", "#9a5224"],
  pPollution: ["waterpollution", "#b54912"],
  "pPoor coordination": ["chain", "#9a5224"],
  "pPoor governance": ["law", "#a13730"],
  "pPoor infrastructure": ["road", "#9a5224"],
  "pPoor support for farmers": ["people", "#743d65"],
  "pPoor transport infrastructure": ["road", "#b54912"],
  "pPoor waste management": ["bin", "#9a5224"],
  "pPoor water quality": ["waterpollution", "#743d65"],
  "pQuelea infestation": ["birds", "#9a5224"],
  "pRiver siltation": ["siltation", "#693548"],
  "pRural-urban migration": ["walk", "#a13730"],
  "pSeasonal flooding": ["flooding", "#a13730"],
  pSiltation: ["siltation", "#a13730"],
  "pSoil degradation": ["soildegradation", "#9a5224"],
  "pTypha infestation": ["wetland", "#93345e"],
  "pUncontrolled artisanal mining": ["mine", "#854032"],
  "pUnderused crop value chain": ["chain", "#854032"],
  "pUnregulated artisanal mining": ["mine", "#743d65"],
  "pUnregulated mining": ["mine", "#784a24"],
  "pWater contamination": ["waterpollution", "#693548"],
  "pWater pollution": ["waterpollution", "#9a5224"],
  "pWater shortage": ["hydrocarbon", "#a13730"],
  "pWeak institutions or laws": ["law", "#784a24"],
  wDam: ["dam", "#653889"],
  wDyke: ["dyke", "#136c6d"],
  "wGauging station": ["gauge", "#364e88"],
  "wGeothermal ponds": ["hotsprings", "#136c6d"],
  wGroundwater: ["groundwater", "#653889"],
  "wIrrigation equipment": ["sprinkler", "#14759c"],
  "wIrrigation scheme": ["irrigationscheme", "#215db1"],
  wLake: ["lake", "#006580"],
  wReservoir: ["reservoir", "#14759c"],
  "wRiver port": ["port", "#005883"],
  "wSalt ponds": ["lake", "#005883"],
  wSpring: ["spring", "#215db1"],
  "wWater supply scheme": ["pump", "#14759c"],
  wWaterfall: ["waterfall", "#364e88"],
  wWaterworks: ["pump", "#006580"],
  "wWeather station": ["weather", "#364e88"],
  wWeir: ["weir", "#653889"],
};
// Highlight independently of the expensive river and boundary drawing pass.
const glow = document.createElement("canvas"),
  overlay = glow.getContext("2d");
glow.className = "hover-layer";
glow.setAttribute("aria-hidden", "true");
canvas.after(glow);
function highlight(j) {
  if (j === hover) return;
  hover = j;
  overlay.resetTransform();
  overlay.clearRect(0, 0, glow.width, glow.height);
  if (j < 0) return;
  overlay.setTransform(
    dpr * scale,
    0,
    0,
    dpr * scale,
    dpr * origin[0],
    dpr * origin[1],
  );
  overlay.fillStyle = dark ? "#98f9ba55" : "#ffe77065";
  overlay.strokeStyle = dark ? "#b7ffd1" : "#125843";
  overlay.lineJoin = "round";
  overlay.lineWidth = 2.6 / scale;
  overlay.fill(path(G.c[j]), "evenodd");
  overlay.stroke(path(G.c[j]));
}
function regionAt(x, y) {
  const [u, v] = world(x, y);
  return G.boxes.findIndex(
    ([l, t, r, b], i) =>
      u >= l &&
      u <= r &&
      v >= t &&
      v <= b &&
      ctx.isPointInPath(path(G.c[i]), u, v, "evenodd"),
  );
}
const glyphPaths = new Map();
function symbol(k, v) {
  const pair = badges[k + v];
  if (!pair) return "";
  const [key, color] = pair;
  return (
    '<svg class="badge" aria-hidden="true" width="23" height="23" viewBox="-3 -3 30 30" style="background:' +
    color +
    '"><path d="' +
    pictograms[key] +
    '" stroke="white" fill="none" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
}
function drawBadge(x, y, k, v, size) {
  const [key, color] = badges[k + v];
  if (!glyphPaths.has(key)) glyphPaths.set(key, new Path2D(pictograms[key]));
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, size * 0.27);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#fffcf1";
  ctx.fillStyle = color;
  ctx.fill();
  ctx.stroke();
  ctx.scale(size / 29, size / 29);
  ctx.translate(-12, -12);
  ctx.strokeStyle = "white";
  ctx.lineWidth = size < 21 ? 2.5 : 2.15;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.stroke(glyphPaths.get(key));
  ctx.restore();
}
function drawItems() {
  const groups = new Map();
  for (const [, v, id] of active(card()))
    if (id) {
      if (!groups.has(id)) groups.set(id, new Set());
      groups.get(id).add(v);
    }
  const list = Array.from(groups, ([id, set]) => ({
    id,
    items: [...set],
    anchor: xy(U[idx][id][3]),
  })).sort((a, b) => b.items.length - a.items.length);
  const boxes = [],
    arr = [];
  ctx.font = "600 11px Arial";
  const box = canvas.getBoundingClientRect();
  const controls = ["#bar", "#focus", ".controls", "#key", "#scale"].map(
    (s) => {
      const b = $(s).getBoundingClientRect();
      return [
        b.left - box.x - 3,
        b.top - box.y - 3,
        b.right - box.x + 3,
        b.bottom - box.y + 3,
      ];
    },
  );
  const overlaps = ([x, y, r, b], [l, t, u, v]) =>
    x < u && r > l && y < v && b > t;
  const free = (rect) =>
    !controls.some((b) => overlaps(rect, b)) &&
    !boxes.some((b) => overlaps(rect, b));
  // Reserve the largest groups first. Keep every member, moving the group as a unit.
  for (const {
    id,
    items,
    anchor: [ax, ay],
  } of list) {
    if (ax < 0 || ax > W || ay < 0 || ay > H) continue;
    const count = items.length,
      cols = Math.ceil(Math.sqrt(count)),
      rows = Math.ceil(count / cols);
    const want = Math.round(
      Math.min(
        37,
        (mobile() ? (list.length > 18 ? 22 : 26) : 34) *
          Math.pow(count, -0.2) *
          Math.min(1.42, Math.pow(scale / fitScale, 0.23)),
      ),
    );
    let found;
    for (
      let size = Math.max(17, want);
      size >= 16 && !found;
      size = Math.max(15, size === 17 ? 16 : size - 2)
    ) {
      const step = size + 2,
        w = step * cols + 3,
        h = step * rows + 3;
      const max =
        size <= 17 ? Math.max(W, H) : Math.min(100, Math.max(26, w * 0.75));
      for (let r = 0; r <= max && !found; r += 8) {
        const samples = r ? Math.ceil((2 * Math.PI * r) / 12) : 1;
        for (let i = 0; i < samples; i++) {
          const angle = (i * Math.PI * 2) / samples,
            x = Math.max(
              w / 2 + 3,
              Math.min(W - w / 2 - 3, ax + r * Math.cos(angle)),
            ),
            y = Math.max(
              h / 2 + 3,
              Math.min(H - h / 2 - 3, ay + r * Math.sin(angle)),
            );
          const rect = [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
          if (!free(rect)) continue;
          found = { x, y, id, items, ax, ay, rect, cols, rows, step, size };
          break;
        }
      }
    }
    if (found) {
      arr.push(found);
      boxes.push(found.rect);
      placed.push(found.rect);
    }
  }
  for (const { x, y, ax, ay, rect } of arr) {
    if (ax >= rect[0] && ax <= rect[2] && ay >= rect[1] && ay <= rect[3])
      continue;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(x, y);
    ctx.strokeStyle = "#fffce9";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#304239";
    ctx.stroke();
    ctx.fillStyle = "#304239";
    ctx.beginPath();
    ctx.arc(ax, ay, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const { x, y, id, items, rect, cols, rows, step, size } of arr) {
    if (items.length > 1) {
      ctx.fillStyle = dark ? "#142922e8" : "#fffdf1ee";
      ctx.beginPath();
      ctx.roundRect(rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1], 7);
      ctx.fill();
    }
    items.forEach((v, i) => {
      const row = Math.floor(i / cols),
        width = Math.min(cols, items.length - row * cols);
      const u = x + ((i % cols) - (width - 1) / 2) * step,
        t = y + (row - (rows - 1) / 2) * step;
      drawBadge(u, t, cat, v, size);
      hits.push([u, t, id, v, size]);
    });
  }
  placed.push(...controls);
  if (labels)
    for (const { x, y, id, rect } of arr) {
      const name = U[idx][id][0],
        width = ctx.measureText(name).width / 2 + 5;
      for (const [xx, yy] of [
        [x, rect[3] + 10],
        [x, rect[1] - 10],
        [rect[2] + width, y],
        [rect[0] - width, y],
      ]) {
        if (xx - width < 0 || xx + width > W || yy < 9 || yy > H - 9) continue;
        const before = placed.length;
        label(name, xx, yy, 11);
        if (placed.length > before) break;
      }
    }
}
function stateSummary(lgas) {
  const states = new Set(lgas.map((t) => t[1])),
    fct = states.delete("Abuja Federal Capital Territory");
  return [
    states.size ? states.size + (states.size === 1 ? " state" : " states") : "",
    fct ? "FCT" : "",
  ]
    .filter(Boolean)
    .join(" and ");
}
function byState(a, b) {
  return a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]);
}
function stateList(lgas) {
  const groups = new Map();
  for (const [v, s] of lgas.slice().sort(byState)) {
    if (!groups.has(s)) groups.set(s, []);
    groups.get(s).push(v);
  }
  return [...groups]
    .map(
      ([s, a]) =>
        '<section class="state"><h4>' +
        esc(
          s === "Abuja Federal Capital Territory"
            ? "Federal Capital Territory"
            : s + " State",
        ) +
        "<small>" +
        a.length +
        (a.length === 1 ? " LGA" : " LGAs") +
        "</small></h4><ul>" +
        a.map((n) => "<li>" + esc(n) + "</li>").join("") +
        "</ul></section>",
    )
    .join("");
}
function findings(rows) {
  const places = unique(rows.map((t) => t[2]).filter(Boolean));
  return places.length
    ? stateList(places.map((id) => U[idx][id]))
    : '<p class="wide-note">Reported for the catchment as a whole.</p>';
}

function fit() {
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  dpr = Math.min(devicePixelRatio, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  glow.width = canvas.width;
  glow.height = canvas.height;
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
  highlight(-1);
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
        ? dark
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
  if (!region() && cat !== "a") drawItems();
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
          ...Object.values(U[i])
            .sort(byState)
            .map((t) => t[0] + " · " + t[1]),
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
      " reported types across all themes. Choose a theme to see findings by LGA.</small><h3>River network</h3><p>" +
      n(F[idx].reduce((s, t) => s + t[1], 0) / 1000) +
      ' km of mapped lines inside this boundary.</p><div class="chips">' +
      unique(F[idx].map((t) => R[t[0]][0]).filter(Boolean))
        .map((s) => button("river", s, esc(s)))
        .join("") +
      "</div><details><summary>" +
      lgas.length +
      " LGAs · " +
      stateSummary(lgas) +
      "</summary>" +
      stateList(lgas) +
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
    " mapped by LGA</p><small>" +
    (ids.length
      ? "Select a symbol or a shaded LGA to see what was reported there."
      : "No individual LGA was specified for this selection.") +
    "</small>" +
    (placedTypes.length
      ? '<div class="chips topics">' +
        button("term", "", "All", term ? "" : "on") +
        placedTypes
          .map((v) =>
            button("term", v, symbol(cat, v) + esc(v), term === v ? "on" : ""),
          )
          .join("") +
        "</div>"
      : "") +
    (types.length > placedTypes.length
      ? '<h3>Reported without a specific LGA</h3><div class="chips">' +
        types
          .filter((v) => !placedTypes.includes(v))
          .map((v) =>
            button("term", term === v ? "" : v, esc(v), term === v ? "on" : ""),
          )
          .join("") +
        "</div>"
      : "") +
    (placedTypes.length && (!term || placedTypes.includes(term))
      ? "<h3>LGAs by topic</h3>"
      : "") +
    types
      .filter((v) => placedTypes.includes(v) && (!term || term === v))
      .map(
        (v) =>
          "<details " +
          (term ? "open" : "") +
          "><summary>" +
          symbol(cat, v) +
          esc(v) +
          "</summary>" +
          findings(active(r).filter((t) => t[1] === v)) +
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
      ? '<span><i class="dot"></i>' + "Reported LGA" + "</span>"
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
      "</div></div>";
  panel.scrollTop = 0;
  $("#tip").hidden = true;
  selected = "";
  highlight(-1);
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
      ? '<div class="eyebrow">Using the atlas</div><h2>Follow the water</h2><p>Choose a catchment or use the directory to search for a state, local government area (LGA), river or topic. Drag to move and use the wheel, pinch or + and − to zoom. The target button restores the extent.</p><h3>Read a theme</h3><p>At regional scale, coloured catchments have records for the theme. Select one to see linked LGAs. Symbols identify the items in the topic list. Groups use smaller symbols to fit more items. Select one to see its LGA, or choose a topic to show it on its own.</p><p>Shading shows where items were reported. A line connects a displaced group to its LGA. Symbols indicate an area, not a surveyed site. Size reflects available space, not quantity.</p><p>Unshaded areas may lack evidence. Some catchments extend beyond Nigeria.</p>' +
          button("modal", "sources", "Read about sources", "solid")
      : '<div class="eyebrow">Basin Nexus NG</div><h2>Data & sources</h2><p>Downloads · ' +
          esc(card()?.name || "Regional atlas") +
          '</p><div class="chips">' +
          button("download", "", "Evidence CSV ↓") +
          button("geo", "rivers", "Rivers GeoJSON ↓") +
          button("geo", "areas", "LGA table ↓") +
          '</div><h3>Rivers</h3><p>The river network was derived from the Shuttle Radar Topography Mission (SRTM) 30 m digital elevation model. Each catchment view shows the portion of the network within its boundary.</p><h3>Stakeholder engagement</h3><p>Findings on crops, minerals, threats, ecology, water and policy come from stakeholder engagement with relevant institutions. Locations are indicative and describe the catchment or local government area where each item was reported.</p><h3>Boundaries & reference data</h3><p>SCMP catchments · GRID3 Nigeria State and LGA Boundaries (2022), geoBoundaries gbOpen (CC BY 4.0), clipped and simplified. Natural Earth country and lake context. Boundaries are indicative. NASA POWER climate point samples. <a href="https://doi.org/10.60507/FK2/YLDK1Y">Kouassi et al. (2026), West Africa Dams and Reservoirs Dataset</a>, CC BY 4.0.</p><p>Designed by <a href="https://bahagogabriel.com">Samuel Bahago Gabriel</a></p>' +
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
          source: "SRTM 30 m DEM",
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
            ? Object.values(U[i])
                .sort(byState)
                .map(([v, s, k]) =>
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
  let rows = [["Catchment", "Theme", "Topic", "LGA", "State"]];
  cards.forEach((r, j) => {
    if (region() || j === idx)
      for (let [k, v, id] of r.rows)
        rows.push([
          r.name,
          themes[k],
          v,
          ...(id ? U[j][id].slice(0, 2) : ["", ""]),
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
function areaInfo(id, focus) {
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
      ". Findings are reported at LGA level.</p>" +
      unique(rows.map((t) => t[0]))
        .map(
          (k) =>
            "<h3>" +
            themes[k] +
            '</h3><ul class="findings">' +
            rows
              .filter((t) => t[0] === k)
              .sort((a, b) => (b[1] === focus) - (a[1] === focus))
              .map(
                (t) =>
                  '<li class="' +
                  (t[1] === focus ? "chosen" : "") +
                  '">' +
                  symbol(k, t[1]) +
                  esc(t[1]) +
                  "</li>",
              )
              .join("") +
            "</ul>",
        )
        .join("") +
      (rows.length ? "" : "<p>No local record in this selection.</p>"),
  );
}
function riverInfo(i) {
  let a = F[idx].filter(
    (t) => t[0] === i || (R[i][0] && R[t[0]][0] === R[i][0]),
  );
  modal(
    '<div class="eyebrow">Rivers · ' +
      card().id +
      "</div><h2>" +
      esc(R[i][0] || "Unnamed river feature") +
      "</h2><p>" +
      (a.reduce((s, t) => s + t[1], 0) / 1000).toFixed(2) +
      " km inside " +
      esc(card().name) +
      "</p>",
  );
}
function inspect(x, y, click) {
  if (region()) ctx.resetTransform();
  else geo();
  const under = region() ? regionAt(x, y) : -1;
  highlight(under);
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
    let j = under;
    if (j >= 0) {
      s = cards[j].name + " · " + n(cards[j].area_km2) + " km²";
      action = () => choose(j);
    }
  } else {
    const mark = hits.find(
      ([u, v, , , size]) =>
        Math.abs(x - u) <= size / 2 + 1 && Math.abs(y - v) <= size / 2 + 1,
    );
    let id = mark?.[2];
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
      s = (mark ? mark[3] + " · " : "") + U[idx][id].slice(0, 2).join(" · ");
      action = () => areaInfo(id, mark?.[3]);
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
  highlight(-1);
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
    G.boxes = G.c.map(bounds);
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
