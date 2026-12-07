const data = window.PORTFOLIO_DATA;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function appendLinks(target, links) {
  links.forEach(({ label, href }) => {
    const link = element("a", "text-link", `${label} ↗`);
    link.href = href;
    link.target = "_blank";
    link.rel = "noreferrer";
    target.append(link);
  });
}

function renderProfile() {
  const name = document.querySelector("#profile-name");
  if (!name) return;
  name.textContent = data.profile.name;
  const links = document.querySelector("#profile-links");
  const rows = [
    ...data.profile.links.map(({ label, href }) => ({ label, href, text: href.replace(/^https?:\/\//, "").replace(/\/home$/, "") })),
    { label: "Contact", href: `mailto:${data.profile.email}`, text: data.profile.email },
  ];
  for (const row of rows) {
    const value = element("dd");
    const link = element("a", "", row.text);
    link.href = row.href;
    if (row.href.startsWith("http")) { link.target = "_blank"; link.rel = "noreferrer"; }
    value.append(link);
    links.append(element("dt", "", row.label), value);
  }
  const education = document.querySelector("#profile-education");
  data.profile.education.forEach(({ degree, school, period }) => {
    const item = element("li");
    item.append(element("span", "edu-degree", degree), element("span", "edu-school", school), element("span", "edu-period", period));
    education.append(item);
  });
}

// 기간 문자열("2026.09 — …", "2026년 3월 → …")의 시작일을 숫자로 바꾼다. 정렬에 쓴다.
function startKey(project) {
  const [, year, month, day] = project.period.match(/^(\d{4})(?:년\s*|\.)(\d{1,2})(?:(?:월\s*|\.)(\d{1,2}))?/);
  return Number(year) * 10000 + Number(month) * 100 + Number(day || 0);
}

function projectArticle(project) {
  const article = element("article", "project");
  article.dataset.track = project.track;

  const header = element("div", "project-header");
  const identity = element("div", "project-identity");
  const title = element("h4");
  const titleLink = element("a", "project-title-link", project.title);
  titleLink.href = `./project.html?id=${encodeURIComponent(project.id)}`;
  const arrow = element("span", "project-arrow", "↗");
  arrow.setAttribute("aria-hidden", "true");
  titleLink.append(arrow);
  title.append(titleLink);
  const meta = [project.period, project.team].filter(Boolean).join(" · ");
  identity.append(title, element("p", "project-period", meta));
  const actions = element("div", "project-header-actions");
  if (!project.metrics?.length || project.category === "research") actions.append(element("span", `status status-${project.track}`, project.status));
  header.append(identity, actions);

  const body = element("div", "project-body");
  if (project.cardFlow) {
    const flow = element("dl", "card-flow");
    project.cardFlow.forEach(({ label, text, strong }) => {
      const row = element("div", strong ? "is-result" : "");
      row.append(element("dt", "", label), element("dd", "", text));
      flow.append(row);
    });
    body.append(flow);
  } else body.append(element("p", "project-hook", project.hook || project.summary));
  if (project.cardTable) {
    const { caption, columns, rows, highlight } = project.cardTable;
    const wrap = element("div", "card-table-wrap");
    const table = element("table", "card-table");
    table.append(element("caption", "", caption));
    const head = element("tr");
    columns.forEach(column => head.append(element("th", "", column)));
    const thead = element("thead");
    thead.append(head);
    const tbody = element("tbody");
    rows.forEach(row => {
      const tr = element("tr", row[0] === highlight ? "is-highlight" : "");
      row.forEach((cell, index) => tr.append(element(index ? "td" : "th", "", cell)));
      tbody.append(tr);
    });
    table.append(thead, tbody);
    wrap.append(table);
    body.append(wrap);
  } else if (project.metrics?.length && !project.cardFlow) {
    const metrics = element("ul", "project-metrics");
    metrics.setAttribute("aria-label", `${project.title} 핵심 결과`);
    project.metrics.forEach(({ value, label }) => {
      const item = element("li");
      item.append(element("strong", "", value), element("span", "", label));
      metrics.append(item);
    });
    body.append(metrics);
  }
  if (project.roleSummary) body.append(element("p", "project-role", project.roleSummary));

  if (project.links.length) {
    const links = element("div", "project-links");
    appendLinks(links, project.links);
    body.append(links);
  }

  article.append(header, body);
  return article;
}

function renderProjects() {
  const bar = document.querySelector("#filter-bar");
  if (!bar) return;
  const target = document.querySelector("#project-archive");
  const result = document.querySelector("#filter-result");
  const more = document.querySelector("#load-more");
  const groups = [];
  let selectedCategory = "all";
  let visibleLimit = 5;
  const filters = [{ id: "all", title: "전체" }, ...data.categories];
  for (const { id, title } of filters) {
    const count = data.projects.filter(p => id === "all" || p.category === id).length;
    const button = element("button", id === "all" ? "filter active" : "filter");
    button.append(element("span", "filter-label", title), element("span", "filter-count", count));
    button.type = "button";
    button.dataset.filter = id;
    button.dataset.category = id;
    button.setAttribute("aria-pressed", String(id === "all"));
    bar.append(button);
  }
  for (const category of data.categories) {
    const section = element("section", "archive-group");
    section.dataset.category = category.id;
    const heading = element("h3", "archive-group-title", category.title);
    heading.id = `category-${category.id}`;
    section.setAttribute("aria-labelledby", heading.id);
    section.append(heading);
    // 최신 순: 지금도 진행 중인 프로젝트(기간에 '현재')가 맨 앞, 나머지는 시작일이 늦은 것부터.
    const recency = project => (project.period.includes("현재") ? Infinity : startKey(project));
    const articles = data.projects.filter(p => p.category === category.id).sort((a, b) => recency(b) - recency(a)).map(projectArticle);
    articles.forEach(article => section.append(article));
    groups.push({ category: category.id, section, articles });
    target.append(section);
  }
  function updateVisibleProjects() {
    let visibleCount = 0;
    for (const group of groups) {
      let groupCount = 0;
      for (const article of group.articles) {
        const show = selectedCategory === "all"
          ? visibleCount < visibleLimit
          : group.category === selectedCategory;
        article.hidden = !show;
        if (show) { visibleCount += 1; groupCount += 1; }
      }
      group.section.hidden = groupCount === 0;
    }
    more.hidden = selectedCategory !== "all" || visibleCount === data.projects.length;
    return visibleCount;
  }
  updateVisibleProjects();
  more.addEventListener("click", () => {
    const firstNewArticle = groups.flatMap(group => group.articles).find(article => article.hidden);
    visibleLimit += 5;
    updateVisibleProjects();
    result.textContent = "프로젝트를 추가로 표시했습니다.";
    firstNewArticle.querySelector(".project-title-link").focus();
  });
  bar.addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    for (const item of bar.querySelectorAll(".filter")) {
      item.classList.toggle("active", item === button);
      item.setAttribute("aria-pressed", String(item === button));
    }
    selectedCategory = button.dataset.filter;
    visibleLimit = 5;
    updateVisibleProjects();
    const selected = data.categories.find(category => category.id === button.dataset.filter);
    result.textContent = `${selected?.title || "전체"} 프로젝트를 표시했습니다.`;
    // 목록 길이가 바뀌어도 화면이 튀지 않도록, 목록 시작을 지나쳐 있으면 목록 맨 위로 올린다.
    if (target.getBoundingClientRect().top < 0) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    }
  });
}

// 타임라인: 프로젝트와 수상을 날짜순으로 한 줄에 둔다. 프로젝트에서 받은 상은 그 항목에 배지로 붙이고,
// 프로젝트 카드가 없는 수상은 수상일 위치에 따로 넣는다.
// 타임라인 가로 배치: 1개월 = MONTH_PX, 겹치는 기간은 줄(lane)을 나눈다.
const MONTH_PX = 120;

// 연·월(·일)을 "개월" 단위 실수로 바꾼다. 끝 날짜는 그날(일이 없으면 그달)이 끝나는 시점.
function monthPos(year, month, day, isEnd) {
  const base = year * 12 + (month - 1);
  if (!day) return base + (isEnd ? 1 : 0);
  return base + (isEnd ? day : day - 1) / new Date(year, month, 0).getDate();
}

// "2026.07 — 2026.12", "2026년 6월 22일 → 2026년 9월 20일", "2026.08.07–10.23 · …", "2026.03 — 현재"
function periodRange(period) {
  const numbers = text => (text.match(/\d+/g) || []).map(Number);
  const [startText, endText = ""] = period.split(/\s*[—→–]\s*/);
  const [y, m, d] = numbers(startText);
  const start = monthPos(y, m, d, false);
  let end;
  if (/현재/.test(endText)) {
    const today = new Date();
    end = monthPos(today.getFullYear(), today.getMonth() + 1, today.getDate(), true);
  } else {
    let parts = numbers(endText.split("·")[0]);
    if (parts.length && parts[0] < 1000) parts = [y, ...parts];
    end = parts.length >= 2 ? monthPos(parts[0], parts[1], parts[2], true) : monthPos(y, m, d, true);
  }
  return { start, end: Math.max(start, end) };
}

// 글자 폭 대략치(px). 줄 배정에만 쓴다.
const textWidth = text => [...String(text)].reduce((sum, ch) => sum + (/[가-힣]/.test(ch) ? 15 : 8), 0);

function renderTimeline() {
  const timeline = document.querySelector("#project-timeline");
  if (!timeline) return;
  const awards = data.awards || [];
  const awardOf = new Map(awards.filter(a => a.projectId).map(a => [a.projectId, a]));
  const events = [
    ...data.projects.map(project => ({ project, ...periodRange(project.period) })),
    ...awards.filter(a => !a.projectId).map(award => {
      const [y, m] = award.date.split(".").map(Number);
      const point = monthPos(y, m, 0, false) + 0.5;
      return { award, start: point, end: point };
    }),
  ].sort((a, b) => a.start - b.start);

  const origin = Math.floor(events[0].start);
  // 층은 기간이 겹칠 때만 늘린다. 글자 칸이 다음 항목 자리를 막으면 앞 글자 칸을 줄인다(최소 MIN_LABEL).
  const MIN_LABEL = 120;
  const GAP = 10;
  const laneLast = [];
  for (const event of events) {
    const label = event.project ? event.project.title : event.award.title;
    event.x = Math.round((event.start - origin) * MONTH_PX);
    event.w = Math.round((event.end - event.start) * MONTH_PX);
    event.box = Math.max(event.w, Math.min(200, Math.max(140, textWidth(label) + 28)));
    let lane = laneLast.findIndex(last => last.x + last.box + GAP <= event.x);
    if (lane < 0) lane = laneLast.findIndex(last => last.x + Math.max(last.w, MIN_LABEL) + GAP <= event.x);
    if (lane < 0) { lane = laneLast.length; laneLast.push(null); }
    const last = laneLast[lane];
    if (last) last.box = Math.max(last.w, Math.min(last.box, event.x - last.x - GAP));
    laneLast[lane] = event;
    event.lane = lane;
  }
  const lastMonth = Math.ceil(Math.max(...events.map(e => e.end)));

  const track = element("div", "timeline-track");
  track.setAttribute("style", `--track-w:${(lastMonth - origin) * MONTH_PX};--lanes:${laneLast.length};--month:${MONTH_PX}px`);
  const axis = element("div", "timeline-axis");
  axis.setAttribute("aria-hidden", "true");
  for (let month = origin; month < lastMonth; month += 1) {
    const tick = element("span", "timeline-month", `${(month % 12) + 1}월`);
    tick.setAttribute("style", `--x:${(month - origin) * MONTH_PX}`);
    axis.append(tick);
  }
  track.append(axis);
  timeline.append(track);

  let currentYear;
  let list;
  for (const event of events) {
    const year = String(Math.floor(event.start / 12));
    if (year !== currentYear) {
      const group = element("section", "timeline-year");
      const heading = element("h3", "", year);
      heading.id = `timeline-year-${year}`;
      heading.setAttribute("style", `--x:${Math.max(0, (Number(year) * 12 - origin) * MONTH_PX)}`);
      group.setAttribute("aria-labelledby", heading.id);
      list = element("ol", "timeline-list");
      group.append(heading, list);
      track.append(group);
      currentYear = year;
    }
    const item = element("li", event.project ? "timeline-item" : "timeline-item is-award");
    item.setAttribute("style", `--x:${event.x};--w:${event.w};--box:${event.box};--lane:${event.lane}`);
    const span = element("span", "timeline-span");
    span.setAttribute("aria-hidden", "true");
    item.append(span);
    const tags = element("p", "timeline-tags");
    if (event.project) {
      const { project } = event;
      item.dataset.projectId = project.id;
      item.dataset.category = project.category;
      const link = element("a", "timeline-link", project.title);
      link.href = `./project.html?id=${encodeURIComponent(project.id)}`;
      const category = data.categories.find(category => category.id === project.category);
      tags.append(element("span", "timeline-category", category.title));
      const award = awardOf.get(project.id);
      if (award) tags.append(element("span", "timeline-award", award.result));
      item.append(element("p", "timeline-period", project.period), link, tags);
    } else {
      const { award } = event;
      item.dataset.award = award.title;
      tags.append(element("span", "timeline-award", award.result));
      item.append(element("p", "timeline-period", `${award.date} · ${award.org}`), element("p", "timeline-link", award.title), tags);
      if (award.approach) item.append(element("p", "timeline-note", award.approach));
    }
    item.setAttribute("title", event.project ? `${event.project.title}\n${event.project.period}` : `${event.award.title}\n${event.award.date} · ${event.award.org}${event.award.approach ? `\n${event.award.approach}` : ""}`);
    list.append(item);
  }
}

function projectLink(id, label) {
  const link = element("a", "record-link", label);
  link.href = `./project.html?id=${encodeURIComponent(id)}`;
  return link;
}

function renderRecords() {
  const papers = document.querySelector("#paper-list");
  if (!papers) return;
  data.papers.forEach(paper => {
    const item = element("li", "record");
    item.append(element("p", "record-title", paper.title), element("p", "record-meta", [paper.venue, paper.status, paper.role].filter(Boolean).join(" · ")));
    if (paper.approach) item.append(element("p", "record-summary", paper.approach));
    if (paper.projectId) item.append(projectLink(paper.projectId, "자세히 보기"));
    papers.append(item);
  });
  const awards = document.querySelector("#award-list");
  if (awards) data.awards.forEach(award => {
    const item = element("li", "record record-award");
    item.append(element("p", "record-date", award.date));
    const body = element("div");
    body.append(element("p", "record-title", award.title), element("p", "record-meta", `${award.org} · ${award.result}`));
    if (award.approach) body.append(element("p", "record-summary", award.approach));
    if (award.projectId) body.append(projectLink(award.projectId, "자세히 보기"));
    item.append(body);
    awards.append(item);
  });
}

const escapeHtml = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const noteHref = note => `./note.html?n=${encodeURIComponent(note.id)}`;

const RADIUS = { root: 15, cat1: 10, cat2: 7, cat3: 5.5, topic: 4.5, ext: 4 };
const PRIORITY = { root: 0, cat1: 1, cat2: 2, cat3: 3, topic: 4, ext: 5 };

function studyGraph(book) {
  const graph = window.STUDY_GRAPH?.[book.id];
  if (!graph) return null;
  const lookup = new Map(window.STUDY.books.flatMap(b => b.notes.map(note => [note.id, { ...note, bookTitle: b.title }])));
  const majors = [...new Set(book.notes.map(note => note.path[0]).filter(Boolean))];
  const W = 1000, H = 640, pad = 80;
  const items = graph.nodes.map(([id, nx, ny, kind, label], i) => {
    const x = pad + nx * (W - pad * 2), y = 40 + ny * (H - 80);
    const note = kind === "topic" || kind === "ext" ? lookup.get(id) : null;
    const path = note ? note.path : kind.startsWith("cat") ? id.slice(book.id.length + 2).split("/") : [];
    const text = note ? (kind === "ext" ? `${note.title} · ${note.bookTitle}` : note.title) : label;
    return { i, id, kind, note, path, x, y, r: RADIUS[kind], label: text, tone: kind === "ext" ? -1 : Math.max(majors.indexOf(path[0]), 0) % 6 };
  });
  // 이름표가 겹치면 책·대분류·소분류부터 남긴다. 화면이 좁을 때는 글자가 커지므로 따로 계산한다.
  const quietSets = [1, 1.45].map(scale => {
    const boxes = [];
    const quiet = new Set();
    for (const item of [...items].sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind])) {
      const width = [...item.label].reduce((sum, ch) => sum + (ch.charCodeAt(0) < 128 ? 7 : 13), 0) * scale * (item.kind === "topic" || item.kind === "ext" ? 1 : 1.15);
      const box = [item.x + item.r + 3, item.y - 9 * scale, item.x + item.r + 5 + width, item.y + 6 * scale];
      const hit = item.kind === "ext" || (PRIORITY[item.kind] > 1 && boxes.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]));
      if (hit) quiet.add(item.i); else boxes.push(box);
    }
    return quiet;
  });
  const nodes = items.map(item => {
    const classes = ["graph-node", `kind-${item.kind}`, quietSets[0].has(item.i) ? "is-quiet" : "", quietSets[1].has(item.i) ? "is-quiet-sm" : ""].filter(Boolean).join(" ");
    return `<g class="${classes}" data-index="${item.i}" data-tone="${item.tone}" transform="translate(${item.x.toFixed(1)} ${item.y.toFixed(1)})"><circle r="${item.r}"/><text x="${(item.r + 4).toFixed(1)}" y="4">${escapeHtml(item.label)}</text></g>`;
  });
  const edges = graph.edges.map(([a, b, type]) => `<line class="${type ? "edge-ref" : "edge-tree"}" data-a="${a}" data-b="${b}" x1="${items[a].x.toFixed(1)}" y1="${items[a].y.toFixed(1)}" x2="${items[b].x.toFixed(1)}" y2="${items[b].y.toFixed(1)}"/>`);
  const figure = element("figure", "study-graph");
  figure.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(book.title)} 목차와 주제 연결 그래프: 주제 ${book.notes.length}개"><g class="graph-viewport"><g class="graph-edges">${edges.join("")}</g><g class="graph-nodes">${nodes.join("")}</g></g></svg>`;
  const hint = element("p", "graph-hint", "끌어서 움직이고, 눌러서 이동");
  hint.setAttribute("aria-hidden", "true");
  figure.append(hint);
  const svg = figure.querySelector?.("svg");
  if (svg) {
    let dragged = false;
    const highlight = index => {
      svg.classList.toggle("is-focused", index !== null);
      const near = new Set([index]);
      svg.querySelectorAll("line").forEach(line => {
        const on = index !== null && (+line.dataset.a === index || +line.dataset.b === index);
        line.classList.toggle("is-on", on);
        if (on) { near.add(+line.dataset.a); near.add(+line.dataset.b); }
      });
      svg.querySelectorAll(".graph-node").forEach(node => node.classList.toggle("is-on", near.has(+node.dataset.index)));
    };
    svg.addEventListener("pointerover", event => { const node = event.target.closest(".graph-node"); highlight(node ? +node.dataset.index : null); });
    svg.addEventListener("pointerleave", () => highlight(null));
    svg.addEventListener("click", event => {
      const node = event.target.closest(".graph-node");
      if (!node || dragged) return;
      const item = items[+node.dataset.index];
      if (item.note) window.location.href = noteHref(item.note);
      else if (item.kind.startsWith("cat")) {
        const target = [...document.querySelectorAll(".study-tree [data-path]")].find(section => section.dataset.path === item.path.join("/"));
        target?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      }
    });
    if (window.d3) figure.simulation = animateGraph(svg, items, graph.edges, W, H, highlight, moved => { dragged = moved; });
  }
  return figure;
}

// d3가 있으면 그래프를 살아 움직이게 한다: 점 끌기, 빈 곳 끌어 이동, Ctrl(⌘)+휠 확대.
function animateGraph(svg, items, edges, W, H, highlight, setDragged) {
  const d3 = window.d3;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 계산해 둔 자리(x0, y0)로 약하게 당겨 배치를 유지한다. 처음에는 가운데에서 퍼지며 자리를 잡는다.
  const nodes = items.map(item => ({
    index: item.i, x0: item.x, y0: item.y, r: item.r,
    x: still ? item.x : W / 2 + (item.x - W / 2) * 0.25, y: still ? item.y : H / 2 + (item.y - H / 2) * 0.25,
  }));
  const links = edges.map(([a, b, type]) => ({ source: a, target: b, type, length: Math.hypot(items[a].x - items[b].x, items[a].y - items[b].y) }));
  const nodeEls = [...svg.querySelectorAll(".graph-node")];
  const lineEls = [...svg.querySelectorAll(".graph-edges line")];
  const simulation = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(links).distance(l => Math.max(30, l.length)).strength(l => l.type ? 0.04 : 0.2))
    .force("charge", d3.forceManyBody().strength(-30).distanceMax(120))
    .force("collide", d3.forceCollide(d => d.r + 3))
    .force("x", d3.forceX(d => d.x0).strength(0.07))
    .force("y", d3.forceY(d => d.y0).strength(0.07))
    .alpha(still ? 0 : 1)
    .alphaDecay(0.03)
    .on("tick", () => {
      nodes.forEach((d, i) => nodeEls[i].setAttribute("transform", `translate(${d.x.toFixed(1)} ${d.y.toFixed(1)})`));
      links.forEach((l, i) => {
        lineEls[i].setAttribute("x1", l.source.x.toFixed(1)); lineEls[i].setAttribute("y1", l.source.y.toFixed(1));
        lineEls[i].setAttribute("x2", l.target.x.toFixed(1)); lineEls[i].setAttribute("y2", l.target.y.toFixed(1));
      });
    });
  if (still) simulation.stop();
  const drag = d3.drag()
    .clickDistance(4)
    .on("start", (event, d) => { setDragged(false); if (!event.active) simulation.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; highlight(d.index); })
    .on("drag", (event, d) => { setDragged(true); d.fx = event.x; d.fy = event.y; })
    .on("end", (event, d) => { if (!event.active) simulation.alphaTarget(0); d.fx = null; d.fy = null; setTimeout(() => setDragged(false), 0); });
  d3.selectAll(nodeEls).data(nodes).call(drag);
  if (window.matchMedia("(pointer: fine)").matches) {
    const viewport = d3.select(svg.querySelector(".graph-viewport"));
    d3.select(svg).call(d3.zoom()
      .scaleExtent([0.5, 4])
      .filter(event => (!event.button && event.type !== "wheel") || (event.type === "wheel" && (event.ctrlKey || event.metaKey)))
      .on("zoom", event => viewport.attr("transform", event.transform)));
  }
  return simulation;
}

const FOLDER_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 5.5a1.5 1.5 0 0 1 1.5-1.5h3.6l1.8 2H16a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 16 16H4a1.5 1.5 0 0 1-1.5-1.5z"/></svg>';
const FILE_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 2.5h6l3.5 3.5v10a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 4 16V4a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M11.5 2.5V6H15"/></svg>';

function icon(svg, className) {
  const span = element("span", className);
  span.innerHTML = svg;
  return span;
}

// 공부방 목차는 두 단계까지만: 분야 폴더 안에 대분류. 대분류를 누르면 오른쪽 목차의 그 카드로 간다.
const countNotes = node => node.notes.length + node.children.reduce((sum, child) => sum + countNotes(child), 0);

function explorerMajors(book, onPick) {
  const tree = window.buildStudyTree(book.notes);
  const list = element("ul", "explorer-list");
  for (const note of tree.notes) {
    const item = element("li");
    const link = element("a", "explorer-sub is-file");
    link.href = noteHref(note);
    link.append(icon(FILE_ICON, "explorer-icon is-file"), element("span", "explorer-name", note.title));
    item.append(link);
    list.append(item);
  }
  for (const child of tree.children) {
    const item = element("li");
    const link = element("a", "explorer-sub");
    link.href = "#book-detail";
    link.append(icon(FOLDER_ICON, "explorer-icon is-folder"), element("span", "explorer-name", child.name), element("span", "explorer-count", String(countNotes(child))));
    link.addEventListener("click", event => { event.preventDefault(); onPick(book, child.name); });
    item.append(link);
    list.append(item);
  }
  return list;
}

function renderStudy() {
  const toc = document.querySelector("#study-toc");
  if (!toc || !window.STUDY) return;
  const detail = document.querySelector("#book-detail");
  const { books } = window.STUDY;
  const entries = [];
  let current = null;

  let activeGraph = null;
  function openBook(book, fromClick) {
    activeGraph?.simulation?.stop();
    current = book;
    for (const entry of entries) {
      const selected = entry.book === book;
      entry.item.className = selected ? "explorer-book is-current" : "explorer-book";
      entry.summary.setAttribute("aria-current", selected ? "true" : "false");
      if (selected) entry.folder.open = true;
    }
    detail.style.setProperty("--book", window.studyColor(books.indexOf(book)));
    detail.textContent = "";
    const heading = element("div", "book-detail-heading");
    const start = element("a", "study-start", "처음부터 공부하기");
    start.href = noteHref(book.notes[0]);
    heading.append(element("h3", "", book.title), element("span", "book-detail-count", `${book.notes.length}개 주제`), start);
    detail.append(heading);
    const graph = studyGraph(book);
    activeGraph = graph;
    if (graph) detail.append(graph);
    detail.append(window.renderStudyTree(book.notes, { linkFor: noteHref }));
    if (fromClick && detail.getBoundingClientRect().top < 0) detail.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  function pickMajor(book, name) {
    if (current !== book) openBook(book, false);
    const card = [...detail.querySelectorAll(".study-tree [data-path]")].find(section => section.dataset.path === name);
    card?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  books.forEach((book, index) => {
    const item = element("li", "explorer-book");
    item.style.setProperty("--book", window.studyColor(index));
    const folder = element("details", "explorer-folder is-book");
    const summary = element("summary", "explorer-row");
    summary.setAttribute("aria-controls", "book-detail");
    summary.append(icon(FOLDER_ICON, "explorer-icon is-folder"), element("span", "explorer-name", book.title), element("span", "explorer-count", String(book.notes.length)));
    folder.append(summary, explorerMajors(book, pickMajor));
    // 다른 분야를 누르면 펼치고 오른쪽에 연다. 이미 열린 분야를 누르면 폴더만 접고 편다.
    summary.addEventListener("click", event => {
      if (current !== book) {
        event.preventDefault();
        openBook(book, true);
      }
    });
    item.append(folder);
    entries.push({ book, item, folder, summary });
    toc.append(item);
  });
  const requested = new URLSearchParams(window.location.search || "").get("book")?.normalize("NFC");
  openBook(books.find(book => book.id === requested) || books[0], false);
  if (!window.matchMedia("(min-width: 801px)").matches) entries.forEach(entry => { entry.folder.open = false; });
}

renderProfile();
renderStudy();
renderRecords();
renderProjects();
renderTimeline();

function setupTimelineScroll() {
  const track = document.querySelector("#project-timeline");
  const buttons = [...document.querySelectorAll("[data-timeline-scroll]")];
  if (!track || !buttons.length) return;
  const update = () => buttons.forEach(button => {
    const forward = Number(button.dataset.timelineScroll) > 0;
    button.disabled = forward ? track.scrollLeft + track.clientWidth >= track.scrollWidth - 1 : track.scrollLeft <= 1;
  });
  buttons.forEach(button => button.addEventListener("click", () => {
    track.scrollBy({ left: Number(button.dataset.timelineScroll) * track.clientWidth * 0.8, behavior: "smooth" });
  }));
  track.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
}
setupTimelineScroll();

function scrollToCurrentHash() {
  if (!window.location.hash) return;
  document.querySelector(window.location.hash)?.scrollIntoView({ block: "start" });
}

if (window.location.hash) {
  requestAnimationFrame(() => requestAnimationFrame(scrollToCurrentHash));
  window.addEventListener("load", scrollToCurrentHash, { once: true });
  document.querySelectorAll("img").forEach((image) => {
    if (!image.complete) image.addEventListener("load", scrollToCurrentHash, { once: true });
  });
}
