/* اختبار منطق content-boot.js في node (بدون متصفح) */
const fs = require('fs');
const vm = require('vm');

const BOOT = fs.readFileSync(__dirname + '/../content-boot.js', 'utf8');
const CONTENT = fs.readFileSync(__dirname + '/../content.json', 'utf8');

function makeEnv(opts) {
  const store = Object.assign({}, opts.store || {});
  const els = {};
  const win = {};
  const doc = {
    readyState: 'complete',
    body: { attrs: {}, getAttribute(k) { return this.attrs[k] || ''; }, setAttribute(k, v) { this.attrs[k] = v; } },
    getElementById: (id) => els[id] || null,
    createElement: () => {
      const el = { style: {}, setAttribute() {}, innerHTML: '', id: '' };
      return el;
    },
    addEventListener() {},
  };
  doc.body.appendChild = (el) => { els[el.id] = el; };
  win.document = doc;
  win.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  win.addEventListener = () => {};
  win.setTimeout = (fn, ms) => setTimeout(fn, 0);
  win.clearTimeout = clearTimeout;
  win.location = { reload() { win.__reloaded = true; } };
  win.fetch = opts.fetch;
  win.AbortController = opts.fetch ? function () { this.abort = () => {}; } : undefined;
  win.__store = store;
  win.__els = els;
  return win;
}

function run(win) {
  const ctx = vm.createContext(win);
  ctx.window = win;
  ctx.localStorage = win.localStorage;
  ctx.document = win.document;
  ctx.fetch = win.fetch;
  ctx.AbortController = win.AbortController;
  ctx.setTimeout = win.setTimeout;
  ctx.clearTimeout = clearTimeout;
  ctx.console = console;
  vm.runInContext(BOOT, ctx);
  return win;
}

function seedBuiltin(win) {
  win.ATHKAR_DATA = { categories: [{ id: 27, title: 'builtin', items: [{ t: 'x', r: 1 }] }] };
  win.SUNAN = { items: [{ t: 'builtin hadith', g: 'g', s: 's' }] };
  win.VIDEOS = { items: [{ id: 'aaaaaaaaaaa', t: 'builtin vid' }] };
  win.ADHAN_NOTE = 'builtin note';
}

const results = [];
function check(name, cond, extra) {
  results.push([cond ? 'PASS' : 'FAIL', name, extra || '']);
}

(async function () {
  /* 1) مفيش كاش ومفيش نت: البيانات المدمجة تفضل زي ما هي، ومفيش كراش */
  {
    const win = run(Object.assign(makeEnv({ fetch: (u, o) => Promise.reject(new Error('offline')) }), {}));
    seedBuiltin(win);
    await new Promise((r) => setTimeout(r, 60));
    check('offline: builtin data intact', win.ATHKAR_DATA.categories[0].title === 'builtin');
    check('offline: no cache written', !win.__store['tabsira.content.v1']);
  }

  /* 2) كاش موجود: التطبيق ياخد الكاش قبل أي شبكة */
  {
    const parsed = JSON.parse(CONTENT);
    const win = makeEnv({ fetch: (u, o) => Promise.reject(new Error('offline')), store: { 'tabsira.content.v1': CONTENT } });
    seedBuiltin(win);
    run(win);
    const items = win.ATHKAR_DATA.categories.reduce((n, c) => n + c.items.length, 0);
    check('cache: categories applied', win.ATHKAR_DATA.categories.length === parsed.adhkar.categories.length, 'cats=' + win.ATHKAR_DATA.categories.length);
    check('cache: items applied', items === 266, 'items=' + items);
    check('cache: sunan applied', win.SUNAN.items.length === parsed.sunan.items.length);
    check('cache: videos applied', win.VIDEOS.items.length === parsed.videos.items.length);
  }

  /* 3) نت شغال ومفيش كاش: يحفظ الكاش ويعرض شريط «محتوى جديد» */
  {
    const win = makeEnv({
      fetch: () => Promise.resolve({ ok: true, text: () => Promise.resolve(CONTENT) }),
    });
    seedBuiltin(win);
    run(win);
    await new Promise((r) => setTimeout(r, 120));
    check('online: cache saved', !!win.__store['tabsira.content.v1']);
    check('online: fresh bar shown', !!win.__els['tabsiraFresh'], Object.keys(win.__els).join(','));
    check('online: version stored', JSON.parse(win.__store['tabsira.content.v1'] || '{}').contentVersion === 1);
  }

  /* 4) ملف باظ (JSON غلط): ميعملش كراش وميكتبش كاش */
  {
    const win = makeEnv({ fetch: () => Promise.resolve({ ok: true, text: () => Promise.resolve('{"schemaVersion":1,"adhkar":') }) });
    seedBuiltin(win);
    run(win);
    await new Promise((r) => setTimeout(r, 120));
    check('malformed: no cache written', !win.__store['tabsira.content.v1']);
    check('malformed: builtin intact', win.ATHKAR_DATA.categories[0].title === 'builtin');
  }

  /* 5) سكيما مختلفة: مرفوضة */
  {
    const bad = JSON.stringify({ schemaVersion: 99, contentVersion: 5, adhkar: { categories: [{ id: 1, title: 'a', items: [{ t: 'b', r: 1 }] }] } });
    const win = makeEnv({ fetch: () => Promise.resolve({ ok: true, text: () => Promise.resolve(bad) }) });
    seedBuiltin(win);
    run(win);
    await new Promise((r) => setTimeout(r, 120));
    check('schema 99 rejected', !win.__store['tabsira.content.v1']);
    check('schema 99: builtin intact', win.ATHKAR_DATA.categories[0].title === 'builtin');
  }

  /* 6) عناصر ناقصة: بتتنضف والبااقي بيتطبق */
  {
    const messy = JSON.stringify({
      schemaVersion: 1, contentVersion: 3,
      adhkar: { categories: [
        { id: 1, title: '', items: [{ t: '  ', r: 1 }, { t: 'ذكر', r: 0 }, { t: 'ذكر تاني', r: '9999' }] },
        { id: 2, title: 'باب', items: [] },
      ] },
      sunan: { items: [{ t: '', g: 'x' }] },
      videos: { items: [{ id: 'short', t: 'bad' }, { id: 'qO06IkMFwQw', t: 'ok' }] },
    });
    const win = makeEnv({ fetch: () => Promise.resolve({ ok: true, text: () => Promise.resolve(messy) }) });
    seedBuiltin(win);
    run(win);
    await new Promise((r) => setTimeout(r, 120));
    const saved = JSON.parse(win.__store['tabsira.content.v1'] || '{}');
    check('messy: empty texts dropped', saved.adhkar && saved.adhkar.categories[0].items.length === 2,
      JSON.stringify(saved.adhkar && saved.adhkar.categories[0].items));
    check('messy: r clamped', saved.adhkar && saved.adhkar.categories[0].items[1].r === 1000);
    check('messy: r min 1', saved.adhkar && saved.adhkar.categories[0].items[0].r === 1);
    check('messy: empty category dropped', saved.adhkar.categories.length === 1);
    check('messy: bad video id dropped', saved.videos.items.length === 1);
    check('messy: empty sunan dropped, builtin kept', win.SUNAN.items[0].t === 'builtin hadith');
  }

  /* 7) إشعار: يظهر على الرئيسية، ويتخفي بعد «تمام» */
  {
    const withNotice = JSON.parse(CONTENT);
    withNotice.contentVersion = 7;
    withNotice.notice = { on: true, text: 'إشعار تجريبي', btn: 'افتح', url: 'https://example.com' };
    const win = makeEnv({ fetch: () => Promise.resolve({ ok: true, text: () => Promise.resolve(JSON.stringify(withNotice)) }) });
    seedBuiltin(win);
    win.document.body.attrs['data-route'] = 'home';
    run(win);
    await new Promise((r) => setTimeout(r, 150));
    check('notice: bar shown on home', !!win.__els['tabsiraNotice'], Object.keys(win.__els).join(','));
    const again = makeEnv({ fetch: () => Promise.reject(new Error('x')), store: win.__store });
    seedBuiltin(again);
    again.__store['tabsira.notice.dismissed'] = ('إشعار تجريبي'.length) + ':' + 'إشعار تجريبي'.slice(0,40);
    run(again);
    await new Promise((r) => setTimeout(r, 60));
    check('notice: dismissed stays hidden', !again.__els['tabsiraNotice']);
  }

  let fails = 0;
  for (const [st, name, extra] of results) {
    if (st === 'FAIL') fails++;
    console.log(st + '  ' + name + (extra ? '   [' + extra + ']' : ''));
  }
  console.log('\n' + (results.length - fails) + '/' + results.length + ' passed');
  process.exit(fails ? 1 : 0);
})();
