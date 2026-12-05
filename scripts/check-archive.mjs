import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.attributes = {};
    this.handlers = {};
    this.className = '';
    this.classList = { toggle() {} };
  }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, handler) { this.handlers[name] = handler; }
  closest() { return this; }
  focus() { this.focused = true; }
  scrollIntoView(options) { this.scrollOptions = options; }
  getBoundingClientRect() { return this.rect || { top: 2000, bottom: 2200 }; }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [
      ...(child.className.split(' ').includes(selector.slice(1)) ? [child] : []),
      ...child.querySelectorAll(selector),
    ]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0]; }
  get lastElementChild() { return this.children.at(-1); }
}

const roots = {};
const document = {
  createElement: tag => new Element(tag),
  querySelector: selector => roots[selector] ??= new Element('div'),
  querySelectorAll: () => [],
};
const windowHandlers = {};
const frames = [];
const context = { document, URLSearchParams, requestAnimationFrame: fn => frames.push(fn), window: { innerHeight: 800, history: { pushState() {} }, matchMedia: () => ({ matches: false }), location: { hash: '' }, addEventListener: (name, handler) => { windowHandlers[name] = handler; } } };
vm.createContext(context);
const hasStudy = existsSync(new URL('../notes/manifest.js', import.meta.url));
for (const file of ['portfolio-content.js', 'project-visuals.js', ...(hasStudy ? ['notes/manifest.js', 'notes/graph.js', 'study-tree.js'] : []), 'site.js']) {
  vm.runInContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), context);
}
const archive = roots['#project-archive'];
const filters = roots['#filter-bar'];
const more = roots['#load-more'];
const articles = archive.querySelectorAll('.project');
const visible = () => articles.filter(article => !article.hidden);
const select = id => filters.handlers.click({ target: filters.children.find(button => button.dataset.filter === id) });
const allTimelineItems = roots['#project-timeline'].querySelectorAll('.timeline-item');
const timelineItems = allTimelineItems.filter(item => item.dataset.projectId);
assert.equal(allTimelineItems.length - timelineItems.length, context.window.PORTFOLIO_DATA.awards.filter(a => !a.projectId).length);
assert.deepEqual(timelineItems.map(item => item.dataset.projectId), [
  'booth-layout', 'lh-vacancy', 'crane-sphere', 'wine-survey', 'weather-study', 'khd',
  'care-demand', 'sports-location', 'tvspline', 'english-survey',
  'lab-rooms', 'jobis', 'polygram', 'autoresearch', 'worldquant',
  'lg-aimers-9', 'media-trust', 'eumseong-fire', 'gcer', 'port-matching'
]);
for (const item of timelineItems) {
  assert.equal(item.querySelector('.timeline-link').href, `./project.html?id=${item.dataset.projectId}`);
  const project = context.window.PORTFOLIO_DATA.projects.find(project => project.id === item.dataset.projectId);
  assert.equal(item.dataset.category, project.category);
  assert.equal(filters.children.find(button => button.dataset.filter === project.category).dataset.category, project.category);
  const category = context.window.PORTFOLIO_DATA.categories.find(category => category.id === project.category);
  assert.equal(item.querySelector('.timeline-category').textContent, category.title);
}

assert.equal(visible().length, 5);
assert.equal(more.hidden, false);
const total = context.window.PORTFOLIO_DATA.projects.length;
for (const expected of [10, 15, 20, total].filter((n, i, all) => n <= total && all.indexOf(n) === i)) {
  const firstNew = articles.find(article => article.hidden);
  more.handlers.click();
  assert.equal(visible().length, expected);
  assert.equal(firstNew.querySelector('.project-title-link').focused, true);
  assert.equal(more.hidden, expected === total);
}
for (const category of context.window.PORTFOLIO_DATA.categories) {
  select(category.id);
  assert.equal(visible().length, context.window.PORTFOLIO_DATA.projects.filter(p => p.category === category.id).length);
  assert.equal(more.hidden, true);
  for (const section of archive.children) assert.equal(section.hidden, section.dataset.category !== category.id);
}
select('all');
assert.equal(roots['#project-timeline'].querySelectorAll('.timeline-item').filter(item => item.dataset.projectId).length, total);
assert.equal(visible().length, 5);
assert.equal(more.hidden, false);
for (const section of archive.children) {
  assert.equal(section.hidden, section.querySelectorAll('.project').every(article => article.hidden));
}
assert.equal(roots['#paper-list'].children.length, context.window.PORTFOLIO_DATA.papers.length);
for (const article of articles) {
  assert.ok(!article.querySelector('.project-expand'));
  assert.ok(article.querySelector('.project-hook')?.textContent || article.querySelector('.card-flow'));
  assert.equal(article.querySelectorAll('.project-media').length, 0);
}
if (hasStudy) {
const { books } = context.window.STUDY;
const folders = roots['#study-toc'].children.map(item => item.children[0]);
const summaries = folders.map(folder => folder.children[0]);
const detail = roots['#book-detail'];
assert.equal(summaries.length, books.length);
assert.equal(summaries[0].attributes['aria-current'], 'true');
assert.equal(folders[0].querySelectorAll('.explorer-sub').length, new Set(books[0].notes.map(n => n.path[0])).size);
assert.equal(folders[0].querySelectorAll('.explorer-folder').length, 0);  // only two levels: field folder, then majors
let prevented = false;
summaries[6].handlers.click({ preventDefault() { prevented = true; } });
assert.ok(prevented);
assert.equal(summaries[6].attributes['aria-current'], 'true');
assert.equal(summaries[0].attributes['aria-current'], 'false');
assert.equal(detail.style['--book'], context.window.studyColor(6));
assert.ok(detail.querySelectorAll('.study-tree').length >= 1);
}
console.log('PASS: pagination to all projects; categories; focus; hook-first cards; papers and contests; bookshelf selection');
const detailScript = readFileSync(new URL('../project-page.js', import.meta.url), 'utf8');
for (const project of context.window.PORTFOLIO_DATA.projects) {
  const target = new Element('main');
  const detailHandlers = {};
  const location = { search: `?id=${project.id}`, hash: '' };
  vm.runInNewContext(detailScript, {
    window: { PORTFOLIO_DATA: context.window.PORTFOLIO_DATA, PROJECT_VISUALS: context.window.PROJECT_VISUALS, location, addEventListener: (name, handler) => { detailHandlers[name] = handler; } },
    document: { ...document, querySelector: () => target },
    URLSearchParams,
  });
  assert(target.children.length > 2, project.id);
  const sections = target.querySelectorAll('.case-section');
  const links = target.querySelectorAll('.case-map-link');
  assert.equal(sections.length, project.validation ? 4 : 3);
  assert.equal(links.length, sections.length);
  links.forEach((link, index) => assert.equal(link.href, `#${sections[index].id}`));
  location.hash = '#case-approach';
  detailHandlers.hashchange();
  assert.equal(links[1].attributes['aria-current'], 'step');
  assert.equal(links[0].attributes['aria-current'], 'false');
  const visuals = context.window.PROJECT_VISUALS[project.id];
  assert.equal(target.querySelectorAll('.project-visual').length, visuals.length);
  for (const section of sections) {
    const placement = section.id.replace('case-', '');
    assert.equal(section.querySelectorAll('.project-visual').length, visuals.filter(v => v.placement === placement).length);
  }
  const tableRegions = target.querySelectorAll('.table-scroll');
  assert.equal(tableRegions.length, visuals.filter(v => v.type === 'table').length);
  for (const region of tableRegions) {
    assert.equal(region.attributes.tabindex, '0');
    assert.equal(region.attributes.role, 'region');
    assert(region.attributes['aria-labelledby']);
  }
  const imageVisuals = visuals.filter(visual => visual.type === 'image');
  const imageLinks = target.querySelectorAll('.paper-figure-link');
  assert.equal(imageLinks.length, imageVisuals.length);
  imageLinks.forEach((link, index) => {
    assert.equal(link.href, imageVisuals[index].src);
    assert.equal(link.children[0].src, imageVisuals[index].src);
    assert.equal(link.children[0].alt, imageVisuals[index].alt);
  });
  assert.equal(target.querySelectorAll('.workflow-figure').length, project.workflow && !visuals.some(v => v.replacesWorkflow) ? 1 : 0);
  assert.equal(target.querySelectorAll('.architecture-figure').length, project.architectureDiagram && !visuals.some(v => v.replacesArchitecture) ? 1 : 0);
  assert.equal(target.querySelectorAll('.project-media').length, project.media ? 1 : 0);
  const textOf = node => [node.textContent || '', ...node.children.map(textOf)].join(' ');
  const normalized = textOf(target).replace(/\s+/g, '');
  for (const field of ['problem', 'role', 'decision', 'process', 'validation', 'result', 'limitation']) {
    for (const text of [project[field]].flat().filter(Boolean)) {
      assert(normalized.includes(text.replace(/\s+/g, '')), `${project.id}: missing ${field}`);
    }
  }
}
const missing = new Element('main');
vm.runInNewContext(detailScript, {
  window: { PORTFOLIO_DATA: context.window.PORTFOLIO_DATA, location: { search: '?id=fire-law-search' } },
  document: { ...document, querySelector: () => missing }, URLSearchParams,
});
assert.equal(missing.lastElementChild.href, hasStudy ? './portfolio.html#projects' : './index.html#projects');
console.log(`PASS: ${total} detail flows, links, figures, full source text and removed-project fallback`);
