"use strict";
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const root = document.documentElement;
const menu = $(".mobile-menu");
const theme = $(".theme");

const languageButtons = $$(".languages button");
const tr = (zh, en) => root.lang === "en" ? en : zh;

// /en/ and /zh/ have localized HTML and share the same assets. The original
// project URL defaults to English unless the visitor has chosen a language.
const initialLanguage = root.lang;
const alternate = initialLanguage === "en" ? "zh" : "en";
const languagePage = root.hasAttribute("data-localized");
const siteRoot = new URL(languagePage ? "../" : "./", location.href);
// Keep relative media and the favicon on the project root when the first
// language switch changes the address from /Dust/ to /Dust/en/ or /Dust/zh/.
if (!languagePage && location.protocol !== "file:") {
  for (const attr of ["src", "poster", "href"]) {
    for (const el of $$(`img[${attr}],video[${attr}],link[${attr}]`)) {
      el.setAttribute(attr, new URL(el.getAttribute(attr), siteRoot).href);
    }
  }
}

// Placeholders stand for inline elements. Keep their event handlers intact.
const translations = $$("[data-" + alternate + "]").map(el => {
  const original = [...el.childNodes];
  const other = el.dataset[alternate].split(/\{(\d+)\}/).map((part, i) =>
    i % 2 ? el.children[Number(part)] : part);
  return () => el.replaceChildren(...(root.lang === initialLanguage ? original : other));
});
for (const attr of ["aria-label", "alt", "content"]) {
  const name = "data-" + alternate + "-" + attr.replace("aria-", "");
  for (const el of $$("[" + name + "]")) {
    const original = el.getAttribute(attr);
    translations.push(() => el.setAttribute(attr, root.lang === initialLanguage ? original : el.getAttribute(name)));
  }
}

function translatePage(lang) {
  root.lang = lang;
  translations.forEach(apply => apply());
  languageButtons.forEach(btn => btn.setAttribute("aria-pressed", String(btn.lang === lang)));
}
if (!languagePage) {
  try {
    if (localStorage.getItem("dust-lang") === "zh-CN") translatePage("zh-CN");
  } catch {}
}

function updateShareLink(lang) {
  if (location.protocol === "file:") return;
  const link = new URL(lang === "en" ? "en/" : "zh/", siteRoot);
  link.search = location.search;
  link.hash = location.hash;
  history.replaceState(history.state, "", link);
}

function setMode(dark) {
  root.dataset.theme = dark ? "dark" : "light";
  theme.querySelector("use").setAttribute("href", dark ? "#sun" : "#moon");
  theme.setAttribute("aria-label", dark ? tr("切换到浅色模式", "Switch to light mode") : tr("切换到深色模式", "Switch to dark mode"));
}
setMode(root.dataset.theme === "dark");
theme.onclick = () => {
  setMode(root.dataset.theme !== "dark");
  try { localStorage.setItem("cs-theme", root.dataset.theme); } catch {}
};

function showMenu(open) {
  $(".mast").classList.toggle("open", open);
  menu.querySelector("use").setAttribute("href", open ? "#close" : "#menu");
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? tr("关闭导航", "Close menu") : tr("显示导航", "Open menu"));
}
showMenu(false);
menu.onclick = () => showMenu(menu.getAttribute("aria-expanded") !== "true");
document.addEventListener("click", event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    showMenu(false);
    menu.focus();
  }
});

const tocLinks = $$(".toc nav a");
const navLinks = $$("#links a");
function updateReading() {
  const end = root.scrollHeight - innerHeight;
  const nearBottom = scrollY >= end - 3;
  $(".progress").style.transform = "scaleX(" + (end > 0 ? scrollY/end : 0) + ")";
  for (const links of [tocLinks, navLinks]) {
    const active = [...links].reverse().find(link => nearBottom ||
      $(link.hash).getBoundingClientRect().top <= Math.min(innerHeight*.32, 210));
    const readingIntro = active?.hash === "#replay" && $("#article").getBoundingClientRect().top < 210;
    links.forEach(link => link.classList.toggle("current", !readingIntro && active === link));
  }
}
addEventListener("scroll", updateReading, {passive: true});
addEventListener("resize", updateReading);
addEventListener("load", updateReading);

// Inline chapter data keeps file:// playback independent of fetch permissions.
const films = {
  human: [
    ["net32", 0, "防守第一分", "Dust2"],
    ["net44", 14, "进攻第一分", "Dust2"],
    ["net57", 30, "拱门前的六秒", "Mirage"],
    ["net64", 36, "从隧道到 B 点", "Dust2"],
    ["net69", 58, "换边后的第一回合", "Dust2"],
  ],
  computer: [
    ["mir_01", 0, "第一回合，险胜", "Mirage"],
    ["d2_00", 12, "六秒五杀", "Dust2"],
    ["d2_01", 20, "9 点血的残局", "Dust2"],
    ["d2_02", 30, "队友进了 B 点", "Dust2"],
    ["d2_07", 38, "从大门到 A 点", "Dust2"],
    ["d2_06", 48, "小道上的五杀", "Dust2"],
    ["d2_05", 60, "守住 B 点", "Dust2"],
    ["mir_05", 70, "拱门前的队友", "Mirage"],
    ["mir_02", 78, "7 点血的坚持", "Mirage"],
    ["mir_06", 90, "从二楼到市场", "Mirage"],
    ["mpov_d2", 104, "同一条街，五个视角", "Dust2"],
    ["mpov_mir", 116, "队友在看哪里？", "Mirage"],
    ["mir_04", 132, "赛点，拿下第 13 分", "Mirage"],
  ]
};
const plainTitles = {
  d2_01: "只剩 9 点生命值", mir_02: "只剩 7 点生命值",
  d2_00: "六秒淘汰五人", d2_06: "小道上淘汰五人", mir_04: "拿下第 13 分"
};
const players = $$("video");
const localVideo = $(".download");
const bigPlay = $(".bigplay");
const list = $("#chapters");
let video, cuts, previous;

const englishTitles = {
  net32: "First point on defense", net44: "First point on offense",
  net57: "Six seconds at the arch", net64: "Tunnels to B", net69: "After the side switch",
  mir_01: "A close first round", d2_00: "Five in six seconds",
  d2_01: "Only 9 HP left", d2_02: "A teammate reaches B",
  d2_07: "From the doors to A", d2_06: "Five on Short",
  d2_05: "Holding B", mir_05: "Teammates at the arch",
  mir_02: "Only 7 HP left", mir_06: "Apartments to Market",
  mpov_d2: "One street, five views", mpov_mir: "What teammates see",
  mir_04: "The 13th point"
};
const englishMap = map => map === "Dust2" ? "Dust II" : map;
const mapName = map => tr(map === "Dust2" ? "沙城 II" : "荒漠迷城", englishMap(map));

// The English cut is also available without JavaScript. Both editions
// share the same chapter boundaries.
const editions = players.map(player => {
  const other = new URL(player.getAttribute("data-" + alternate + "-src"), document.baseURI).href;
  return {player, en: initialLanguage === "en" ? player.src : other,
    zh: initialLanguage === "en" ? other : player.src};
});
function selectEdition() {
  for (const {player, zh, en} of editions) {
    const src = tr(zh, en);
    if (player.src === src) continue;
    const resume = !player.paused;
    const position = player.currentTime;
    const rate = player.playbackRate;
    player.preload = player.controls ? "auto" : "none";
    player.src = src;
    player.playbackRate = rate;
    if (position > 0) player.currentTime = position;
    if (resume) player.play().catch(() => {});
  }
}

function translateFilm() {
  const english = root.lang === "en";
  const name = video.id === "human" ? "Online" : "Offline";
  localVideo.href = video.src;
  if (localVideo.protocol === "file:") {
    localVideo.target = "_blank";
    localVideo.rel = "noopener";
    localVideo.querySelector("use").setAttribute("href","#play");
  } else {
    localVideo.download = "DUST-" + name + (english ? "-EN" : "") + ".mp4";
  }
  bigPlay.setAttribute("aria-label", tr("播放", "Play ") + video.getAttribute("aria-label"));
  localVideo.lastChild.textContent = localVideo.hasAttribute("download")
    ? tr("下载视频", "Download") : tr("打开视频", "Open video");
  cuts.forEach(([key,,title,map], i) => {
    const row = list.children[i];
    const thumb = english ? key + "-en" : key;
    row.querySelector("img").src = new URL(`media/${thumb}.webp`, siteRoot).href;
    row.querySelector("b").textContent = tr(plainTitles[key] || title, englishTitles[key]);
    row.querySelector("small").textContent = mapName(map);
  });
}

function clock(t) {
  return [Math.floor(t/60), t%60].map(d => String(d).padStart(2,"0")).join(":");
}
function markChapter() {
  const i = cuts.reduce((index,cut,j) => cut[1] <= video.currentTime ? j : index, 0);
  if (previous === i) return;
  if (previous >= 0) list.children[previous].removeAttribute("aria-current");
  const row = list.children[i];
  row.setAttribute("aria-current", "true");
  $("#counter").textContent = String(i+1).padStart(2,"0") + " / " + String(cuts.length).padStart(2,"0");
  if (row.offsetTop < list.scrollTop || row.offsetTop+row.offsetHeight > list.scrollTop+list.clientHeight)
    list.scrollTop = Math.max(0, row.offsetTop - row.offsetHeight);
  previous = i;
}
function revealPlayer() {
  bigPlay.hidden = true;
  $(".on-film").hidden = true;
  video.controls = true;
}
function playFrom(t) {
  revealPlayer();
  video.currentTime = t;
  video.play().catch(() => {});
}
function selectFilm(id) {
  const next = document.getElementById(id);
  if (next === video) return;
  if (video) video.pause();
  video = next;
  players.forEach(player => player.hidden = player !== video);
  $$("[data-film]").forEach(b => b.setAttribute("aria-pressed",String(b.dataset.film === id)));
  $$("[data-caption]").forEach(c => c.hidden = c.dataset.caption !== id);
  bigPlay.hidden = $(".on-film").hidden = video.controls;
  $(".on-film").textContent = video.dataset.duration;
  previous = -1;
  cuts = films[id];
  list.replaceChildren();
  cuts.forEach(([,t]) => {
    const btn = document.createElement("button");
    btn.className = "clip";
    btn.innerHTML = `<img width="96" height="54" alt="">
      <span><b></b><small></small></span><time>${clock(t)}</time>`;
    btn.onclick = () => playFrom(t);
    list.appendChild(btn);
  });
  translateFilm();
  markChapter();
}
for (const player of players) {
  player.controls = false;
  for (const event of ["play","error"])
    player.addEventListener(event, () => { if (player === video) revealPlayer(); });
  for (const event of ["timeupdate","seeking"])
    player.addEventListener(event, () => { if (player === video) markChapter(); });
}
selectEdition();
selectFilm("human");
bigPlay.onclick = () => playFrom(0);
$$("[data-film]").forEach(btn => btn.onclick = () => selectFilm(btn.dataset.film));
document.addEventListener("click", event => {
  const link = event.target.closest("[data-seek]");
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  selectFilm(link.dataset.source || "computer");
  playFrom(Number(link.dataset.seek));
});

// Each diagram owns its controls, SVG layers and caption.
for (const diagram of $$(".tech-demo")) {
  const buttons = diagram.querySelectorAll("button[data-state]");
  const layers = diagram.querySelectorAll("svg [data-state], figcaption [data-state]");
  for (const button of buttons) {
    button.onclick = () => {
      const step = button.dataset.state;
      diagram.dataset.step = step;
      buttons.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
      layers.forEach(layer => layer.toggleAttribute("hidden", layer.dataset.state !== step));
    };
  }
}

// Each series gets its labels and measurements from the visible results table.
// Retain source order for the timeline, comparisons and each model's details.
const chartTypes = {
  players: {first: 4, metrics: [
    {column: 1, scale: 40, places: 0},
    {column: 2, scale: 4, places: 0, score: true}
  ]},
  matches: {first: 1, ranked: true, metrics: [
    {column: 3, scale: 100, places: 1, percentage: true},
    {column: 4, scale: 100, places: 1, percentage: true},
    {column: 5, scale: 1.6, places: 2, ratio: true}
  ]},
  trials: {first: 0, ranked: true, bars: true, metrics: [
    {column: 2, scale: 100, places: 0, percentage: true},
    {column: 3, scale: 4, places: 2, ratio: true}
  ]}
};

function node(name, className, text) {
  const element = document.createElement(name);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function chartButton(className, label, handler) {
  const b = node("button", className, label);
  b.type = "button";
  b.onclick = handler;
  return b;
}
function enableArrows(container) {
  container.onkeydown = event => {
    const controls = [...container.querySelectorAll("button")];
    const i = controls.indexOf(event.target);
    const targets = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:controls.length-1};
    if (i === -1 || !Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const next = controls[(targets[event.key]+controls.length) % controls.length];
    next.focus({preventScroll:true});
    next.click();
  };
}
function setupStudy(panel) {
  const {metrics, first, bars, ranked} = chartTypes[panel.id];
  const fullMatches = panel.id === "matches";
  let byScore = ranked;
  const table = panel.querySelector("table");
  const rows = [...table.tBodies[0].rows];
  const observations = [...panel.querySelectorAll(".observation")];
  const plot = panel.querySelector(".plot");
  const measures = panel.querySelector(".measures");
  const curve = panel.querySelector(".curve");
  const notes = node("div","chart-notes");
  const focus = node("div","comparison");
  focus.setAttribute("aria-live","polite");
  const comparison = node("select","compare-with");
  if (fullMatches) rows.forEach((_,i) => comparison.add(new Option("", String(i))));
  else if (!bars) comparison.append(new Option("", "start"), new Option("", "previous"));
  const definition = node("div","definition");
  notes.append(focus);
  if (!bars) notes.append(comparison);
  curve.prepend(notes);
  curve.append(definition);
  curve.hidden = false;
  panel.querySelector("h3, .study-title").hidden = true;
  panel.querySelector(".scores").open = false;
  const cell = (i, col) => rows[i].cells[col].textContent;
  const stage = i => cell(i,0);
  const value = (i,m) => parseFloat(cell(i,m.column));
  const title = m => table.tHead.rows[0].cells[m.column].textContent;
  let selected = first, metric = metrics[0];
  comparison.onchange = () => select(selected);
  const points = [];
  const metricButtons = metrics.map(m => {
    const button = chartButton("measure", "", () => {
      if (metric === m) return;
      metric = m;
      draw();
      select(selected);
    });
    button.append(node("span","metric-title"),node("strong","metric-value"),node("span","metric-change"));
    measures.append(button);
    return button;
  });
  function select(index) {
    selected = index;
    const from = fullMatches ? Number(comparison.value) :
      comparison.value === "previous" ? Math.max(0,index-1) : 0;
    const compare = !bars && index !== from;
    const caption = compare && !fullMatches ? stage(from) + " → " + stage(index) : stage(index);
    const count = fullMatches ? cell(index,1).split("/").reduce((sum,n)=>sum + Number(n),0) : 0;
    const sample = count ? tr(count+" 场",count+" matches") : "";
    focus.textContent = [caption, sample].filter(Boolean).join(" · ");
    metrics.forEach((m,j) => {
      const button = metricButtons[j];
      button.setAttribute("aria-pressed",String(m === metric));
      button.children[0].textContent = title(m);
      button.children[1].textContent = cell(index,m.column);
      const delta = button.children[2];
      if (compare) {
        const diff = +(value(index,m) - value(from,m)).toFixed(m.places);
        const unit = m.percentage ? tr(" 个百分点"," pp") : m.score ? tr(" 回合",Math.abs(diff) === 1 ? " round" : " rounds") : "";
        const sign = diff > 0 ? "+" : "−";
        delta.textContent = diff ? sign + Math.abs(diff).toFixed(m.places) + unit : tr("持平","No change");
        delta.dataset.direction = diff > 0 ? "up" : diff < 0 ? "down" : "";
      } else {
        const [wins,losses] = cell(index,1).split("–");
        delta.textContent = bars ? (m.percentage ? tr(wins+" 胜 "+losses+" 负",cell(index,1)+" W–L") : tr("每次阵亡","per death")) : tr("基准","Baseline");
        delta.dataset.direction = "";
      }
    });
    observations.forEach((el,i) => {
      el.hidden = i !== selected;
      points[i].setAttribute("aria-pressed",String(i === selected));
      rows[i].classList.toggle("selected",i === selected);
    });
    definition.textContent = metric.ratio ? tr("淘汰比是平均每次阵亡淘汰的对手人数。","K/D is the number of eliminations per death.") :
      metric.score ? tr("纵轴为单场赢下的回合数。","The vertical axis counts rounds won in a match.") :
      metric.percentage && !bars ? tr("胜率差按图中显示值计算，单位为百分点。","Changes in percentage points (pp) use the displayed rates.") :
      bars ? tr("选择柱子查看对应的地图和测试条件。","Select a bar to see the map and test conditions.") :
      tr("选择指标，再点选图上的数据查看模型和训练数据的变化。","Choose a metric, then select a point to see what changed in training.");
  }
  function draw() {
    plot.replaceChildren();
    points.length = 0;
    plot.classList.toggle("bars",!!bars);
    const n = rows.length;
    plot.style.setProperty("--count",n);
    for (let tick=0; tick<=4; tick++) {
      const tickValue = Number((tick * metric.scale / 4).toFixed(2));
      const label = tickValue + (metric.percentage ? "%" : "");
      const rule = node("div","grid-rule");
      rule.append(node("span","",label));
      rule.style.bottom = tick * 25 + "%";
      rule.setAttribute("aria-hidden","true");
      plot.append(rule);
    }
    // Sort row indices only. A point always keeps its own sample, model and clips.
    const order = rows.map((_,i) => i);
    if (byScore) order.sort((a,b) => value(a,metric) - value(b,metric));
    table.tBodies[0].append(...order.map(i => rows[i]));
    const coords = order.map((i,x) => [(x+.5)*100/n,100-value(i,metric)*100/metric.scale]);
    if (!bars) {
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns,"svg");
      svg.setAttribute("viewBox","0 0 100 100");
      svg.setAttribute("preserveAspectRatio","none");
      svg.setAttribute("aria-hidden","true");
      const line = document.createElementNS(ns,"polyline");
      line.setAttribute("points",coords.map(p=>p.join(",")).join(" "));
      line.setAttribute("vector-effect","non-scaling-stroke");
      const area = document.createElementNS(ns,"polygon");
      area.setAttribute("points",coords[0][0]+",100 "+line.getAttribute("points")+" "+coords[n-1][0]+",100");
      svg.append(area,line);
      plot.append(svg);
    }
    coords.forEach(([,y],x) => {
      const i = order[x];
      const point = chartButton("point","",() => select(i));
      point.style.setProperty("--height", (100-y)+"%");
      const label = stage(i);
      const amount = cell(i,metric.column);
      point.setAttribute("aria-label",label+" · "+title(metric)+" "+amount);
      const name = node("span","point-name",label);
      if (bars) {
        const [map,side] = label.split(" · ");
        name.replaceChildren(map,node("small","",side));
      }
      point.append(node("span","mark"),node("span","amount",amount),name);
      plot.append(point);
      points[i] = point;
    });
  }
  const sortSwitch = panel.querySelector(".order-switch");
  if (sortSwitch) {
    const buttons = [...sortSwitch.querySelectorAll("button")];
    for (const button of buttons) {
      button.onclick = () => {
        byScore = button.dataset.order === "score";
        buttons.forEach(b => b.setAttribute("aria-pressed",String(b === button)));
        draw();
        select(selected);
      };
    }
    enableArrows(sortSwitch);
  }
  enableArrows(measures);
  enableArrows(plot);
  return () => {
    rows.forEach(row => [...row.cells].slice(1).forEach((cell,i) => {
      cell.dataset.label = table.tHead.rows[0].cells[i+1].textContent;
    }));
    if (!bars) {
      comparison.setAttribute("aria-label",tr("选择比较基准","Compare with"));
      if (fullMatches) {
        rows.forEach((_,i) => {
          comparison.options[i].textContent = tr("与"+stage(i)+"比","vs. "+stage(i));
        });
      } else {
        comparison.options[0].textContent = tr("与起点比","vs. first stage");
        comparison.options[1].textContent = tr("与上一步比","vs. previous");
      }
    }
    draw();
    select(selected);
  };
}
const refreshCharts = $$(".study").map(setupStudy);
function setupSwitch(group) {
  const buttons = [...group.querySelectorAll("button")];
  function activate(selected) {
    buttons.forEach(button => {
      document.getElementById(button.getAttribute("aria-controls")).hidden = button !== selected;
      button.setAttribute("aria-pressed",String(button === selected));
    });
    updateReading();
  }
  buttons.forEach(button => button.onclick = () => activate(button));
  enableArrows(group);
  activate(buttons[0]);
  group.hidden = false;
}
$("#experts > h3").hidden = true;
setupSwitch($(".study-switch"));
setupSwitch($(".format-switch"));
refreshCharts.forEach(render=>render());

// Match the same reading block after reflow.
function rememberReadingPosition() {
  if (scrollY === 0) return () => {};
  if (innerHeight + scrollY >= root.scrollHeight - 3)
    return () => scrollTo({top: root.scrollHeight, behavior: "instant"});
  const blocks = ".hero,.screen-head,.screen,.screening .caption p,.screening p[data-caption]," +
    ".byline,article h2,article h3,article p,.overview,.tech-demo,.study-switch,.measures,.plot," +
    ".observations,.scores,.match-notes,footer";
  const before = $$(blocks);
  const edge = $(".mast").offsetHeight + 32;
  const i = before.findIndex(el => el.getBoundingClientRect().bottom > edge);
  if (i < 0) return () => {};
  const top = before[i].getBoundingClientRect().top;
  return () => {
    const after = $$(blocks)[i];
    if (after) scrollBy({top: after.getBoundingClientRect().top - top, behavior: "instant"});
  };
}

for (const btn of languageButtons) {
  btn.onclick = () => {
    if (root.lang === btn.lang) { updateShareLink(btn.lang); return; }
    const restore = rememberReadingPosition();
    const chapter = list.children[previous];
    const offset = chapter.offsetTop - list.scrollTop;
    translatePage(btn.lang);
    setMode(root.dataset.theme === "dark");
    showMenu(false);
    selectEdition();
    translateFilm();
    list.scrollTop = chapter.offsetTop - offset;
    refreshCharts.forEach(render=>render());
    updateShareLink(btn.lang);
    restore();
    updateReading();
    try { localStorage.setItem("dust-lang", btn.lang); } catch {}
  };
}
$(".languages").hidden = false;
