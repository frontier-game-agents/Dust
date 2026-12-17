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
const players = $$(".stage video");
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
    player.preload = !player.hidden && player.controls ? "auto" : "none";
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
// Keep the two reels independently shareable, including on the localized pages.
const filmTabs = $(".film-tabs");
selectFilm(location.hash === "#online" ? "human" : "computer");
bigPlay.onclick = () => playFrom(0);
for (const btn of filmTabs.querySelectorAll("button")) {
  btn.onclick = () => {
    selectFilm(btn.dataset.film);
    const hash = video.id === "human" ? "#online" : "#replay";
    history.replaceState(history.state, "", hash);
  };
}
enableArrows(filmTabs);
filmTabs.hidden = false;
addEventListener("hashchange", () => {
  if (location.hash === "#online") selectFilm("human");
  if (location.hash === "#replay") selectFilm("computer");
});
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

enableArrows($("#stream-demo .demo-controls"));
$("#latency-test a").addEventListener("click", event => {
  if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
    $("#stream-demo button[data-state=engines]").click();
});

// Two illustrative completion times, never the agents' measured latencies.
const clockDemo = $("#cycle-demo");
const readyAt = $("#ready-at");
const cycleRows = $$("#cycle-demo .cycle-row");
const presets = $$("#cycle-demo [data-ready]");
function renderCycle() {
  const period = 1000 / 30;
  const first = Number(readyAt.value);
  const second = first + 4;
  const ready = [first, second];
  const sent = ready.map(t => Math.ceil(t / period) * period);
  cycleRows.forEach((row, i) => {
    row.querySelector("strong").textContent = ready[i] + " ms";
    row.style.setProperty("--ready", ready[i] / (2 * period) * 100 + "%");
    row.style.setProperty("--send", sent[i] / (2 * period) * 100 + "%");
  });
  presets.forEach(button => button.setAttribute("aria-pressed", String(first === Number(button.dataset.ready))));
  readyAt.setAttribute("aria-valuetext", tr(first + " 毫秒", first + " milliseconds"));
  const together = sent[0] === sent[1];
  const t1 = sent[0].toFixed(1), t2 = sent[1].toFixed(1);
  const statement = clockDemo.querySelector('[role="status"]');
  statement.querySelector("strong").textContent = together
    ? tr("两组同时发出", "Both inputs sent together")
    : tr("发送时间相差 " + (sent[1]-sent[0]).toFixed(1) + " 毫秒", "Inputs sent " + (sent[1]-sent[0]).toFixed(1) + " ms apart");
  statement.querySelector("span").textContent = tr(
    `两组动作分别在第 ${first} 和 ${second} 毫秒就绪。` + (together
      ? `两组都在第 ${t1} 毫秒发出。` : `第一组在第 ${t1} 毫秒发出，第二组要等到第 ${t2} 毫秒。`),
    `The results are ready at ${first} and ${second} ms. ` + (together
      ? `Both go out at ${t1} ms.` : `The first goes out at ${t1} ms and the second at ${t2} ms.`));
}
readyAt.addEventListener("input", renderCycle);
for (const button of presets) {
  button.onclick = () => {
    readyAt.value = button.dataset.ready;
    renderCycle();
  };
}
clockDemo.querySelector(".cycle-scrub").hidden = false;
clockDemo.querySelector(".cycle-presets").hidden = false;
renderCycle();

// Each series gets its labels and measurements from the visible results table.
const chartTypes = {
  matches: {first: 1, metrics: [
    {column: 3, scale: 100, places: 1, percentage: true},
    {column: 4, scale: 100, places: 1, percentage: true},
    {column: 5, scale: 1.6, places: 2, ratio: true}
  ]},
  trials: {first: 4, bars: true, metrics: [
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
// Keep links attached to the run, independent of chart order and language.
const runs = new Map();
function setupStudy(panel) {
  const {metrics, first, bars} = chartTypes[panel.id];
  const fullMatches = panel.id === "matches";
  const table = panel.querySelector("table");
  const rows = [...table.tBodies[0].rows];
  // The chart reorders rows for each metric. Keep the baseline tied to its run.
  const baseline = rows.findIndex(row => row.dataset.run === "imitation");
  // Every run has a score and a link, even if it has no written breakdown.
  const hashes = rows.map(row => "#run-" + row.dataset.run);
  const details = panel.querySelector(".observations");
  const observations = hashes.map(hash => details.querySelector(hash));
  const findings = observations.map(el => el?.querySelector(".finding"));
  const plot = panel.querySelector(".plot");
  const measures = panel.querySelector(".measures");
  const curve = panel.querySelector(".curve");
  const notes = node("div","chart-notes");
  const focus = node("div","comparison");
  focus.setAttribute("aria-live","polite");
  const comparison = node("span","compare-with");
  const definition = node("div","definition");
  notes.append(focus);
  if (fullMatches) notes.append(comparison);
  curve.prepend(notes);
  // Keep the plot stationary when the selected result has a longer explanation.
  const analysis = node("div","findings");
  analysis.setAttribute("aria-live","polite");
  analysis.append(...findings.filter(Boolean));
  curve.append(definition, analysis);
  curve.hidden = false;
  panel.querySelector("h3, .study-title").hidden = true;
  panel.querySelector(".scores").open = false;
  const cell = (i, col) => rows[i].cells[col].textContent;
  const stage = i => cell(i,0);
  const value = (i,m) => parseFloat(cell(i,m.column));
  const title = m => table.tHead.rows[0].cells[m.column].textContent;
  let selected = first, metric = metrics[0];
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
    const compare = fullMatches && index !== baseline;
    const caption = stage(index);
    const count = cell(index,1).split(fullMatches ? "/" : "–").reduce((sum,n)=>sum + Number(n),0);
    const sample = fullMatches ? tr(count+" 场",count+" matches") : tr(count+" 回合",count+" rounds");
    focus.textContent = [caption, sample].filter(Boolean).join(" · ");
    metrics.forEach((m,j) => {
      const button = metricButtons[j];
      button.setAttribute("aria-pressed",String(m === metric));
      button.children[0].textContent = title(m);
      button.children[1].textContent = cell(index,m.column);
      const delta = button.children[2];
      if (compare) {
        const diff = +(value(index,m) - value(baseline,m)).toFixed(m.places);
        const unit = m.percentage ? tr(" 个百分点"," pp") : "";
        const sign = diff > 0 ? "+" : "−";
        delta.textContent = diff ? sign + Math.abs(diff).toFixed(m.places) + unit : tr("持平","No change");
        delta.dataset.direction = diff > 0 ? "up" : diff < 0 ? "down" : "";
      } else {
        const [wins,losses] = cell(index,1).split("–");
        delta.textContent = bars ? (m.percentage ? tr(wins+" 胜 "+losses+" 负",cell(index,1)+" W–L") : tr("每次阵亡","per death")) : tr("基准","Baseline");
        delta.dataset.direction = "";
      }
    });
    details.hidden = !observations[index];
    observations.forEach((el,i) => {
      if (el) el.hidden = i !== selected;
      if (findings[i]) findings[i].hidden = i !== selected;
      points[i].setAttribute("aria-pressed",String(i === selected));
      rows[i].classList.toggle("selected",i === selected);
    });
    const orderNote = fullMatches ? tr("成绩从低到高排列。", "Results are sorted from low to high. ") : "";
    const metricNote = metric.ratio ? tr("淘汰比是平均每次阵亡淘汰的对手人数。","K/D is the number of eliminations per death.") :
      fullMatches ? tr("胜率差按图中数值计算，单位为百分点。","Changes in percentage points (pp) use the displayed rates.") :
      tr("选择柱子查看对应的地图和测试条件。","Select a bar to see the map and test conditions.");
    definition.textContent = orderNote + metricNote;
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
    order.sort((a,b) => value(a,metric) - value(b,metric));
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
      const point = chartButton("point","",() => {
        select(i);
        if (location.protocol !== "file:")
          history.replaceState(history.state, "", hashes[i]);
      });
      point.style.setProperty("--height", (100-y)+"%");
      const label = stage(i);
      const amount = cell(i,metric.column);
      const split = rows[i].cells[0].dataset.split;
      if (split) point.dataset.split = split;
      point.setAttribute("aria-label",[label,split?.toUpperCase(),title(metric)+" "+amount].filter(Boolean).join(" · "));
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
  hashes.forEach((hash, i) => {
    runs.set(hash, {panel, show() {
      metric = metrics[0];
      draw();
      select(i);
    }});
  });
  enableArrows(measures);
  enableArrows(plot);
  return () => {
    rows.forEach(row => [...row.cells].slice(1).forEach((cell,i) => {
      cell.dataset.label = table.tHead.rows[0].cells[i+1].textContent;
    }));
    if (fullMatches) {
      comparison.textContent = tr("与" + stage(baseline) + " 比", "vs. " + stage(baseline));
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
  function followHash() {
    const run = runs.get(location.hash);
    const id = run?.panel.id || location.hash.slice(1);
    const target = buttons.find(b => b.getAttribute("aria-controls") === id);
    if (!target) return;
    activate(target);
    run?.show();
    $("#experts").scrollIntoView({behavior:"instant"});
  }
  buttons.forEach(button => button.onclick = () => {
    activate(button);
    if (location.protocol !== "file:") {
      history.replaceState(history.state, "", "#" + button.getAttribute("aria-controls"));
    }
  });
  enableArrows(group);
  activate(buttons[0]);
  group.hidden = false;
  followHash();
  addEventListener("hashchange",followHash);
  addEventListener("load",followHash,{once:true});
  // Open the correct plot before scrolling, including repeated links to the same run.
  for (const a of $$('a[href^="#run-"]')) {
    a.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (location.hash !== a.hash) history.pushState(history.state, "", a.hash);
      event.preventDefault();
      followHash();
      $("#experts").focus({preventScroll:true});
    });
  }
}
refreshCharts.forEach(render=>render());
setupSwitch($(".format-switch"));

// Match the same reading block after reflow.
function rememberReadingPosition() {
  if (scrollY === 0) return () => {};
  if (innerHeight + scrollY >= root.scrollHeight - 3)
    return () => scrollTo({top: root.scrollHeight, behavior: "instant"});
  const blocks = ".hero,.highlights-bar,.screen-head,.screen,.screening .caption p,.screening p[data-caption]," +
    ".byline,article h2,article h3,article p,.overview,.contributions li,.tech-copy>div,.tech-demo,.test-pair,.run-list,.format-switch,.measures,.plot," +
    ".observations,.scores,.match-notes,.method-table,.benchmark,.cycle-demo,.bibliography li,.citation-box,footer";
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
    renderCycle();
    clearCopyStatus();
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

// Leave the BibTeX readable and selectable even on local HTTP or file URLs.
const copyButton = $("#copy-citation");
const citation = $("#bibtex");
const copyStatus = $("#copy-status");
let copyTimer;
function clearCopyStatus() {
  clearTimeout(copyTimer);
  copyStatus.textContent = "";
}
function copySelection() {
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(citation);
  selection.removeAllRanges();
  selection.addRange(range);
  try {
    if (document.execCommand("copy")) {
      selection.removeAllRanges();
      return true;
    }
  } catch {}
  return false;
}
copyButton.hidden = false;
copyButton.onclick = async () => {
  clearCopyStatus();
  let copied;
  try {
    await navigator.clipboard.writeText(citation.textContent);
    copied = true;
  } catch {
    copied = copySelection();
  }
  copyStatus.textContent = copied ? tr("已复制引用", "Citation copied") :
    tr("已选中引用，请使用设备的复制功能。", "The citation is selected. Use your device's Copy command.");
  if (copied) copyTimer = setTimeout(clearCopyStatus, 2500);
};
