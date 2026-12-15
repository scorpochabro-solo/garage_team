// After building with --car-catalog DIR, run with Node 20+ and Playwright:
// node tools/check_request.cjs http://127.0.0.1:5296/ http://127.0.0.1:5297/versionX/
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function checkSeason(p, url) {
  const panel = p.locator('#zima');
  const tab = p.locator('#tab-zima');
  for (const [date, shown] of [
    ['2026-08-31T20:59:59Z', false], ['2026-08-31T21:00:00Z', true],
    ['2026-11-30T20:59:59Z', true], ['2026-11-30T21:00:00Z', false],
    ['2027-01-03T11:00:00Z', false], ['2027-09-10T12:00:00Z', true]
  ]) {
    await p.clock.setFixedTime(new Date(date));
    await p.goto(url + '?check=' + Date.parse(date) + '#zima', {waitUntil:'domcontentloaded'});
    await p.waitForFunction(() => window.G?.postForm !== undefined);
    assert.equal(await panel.isVisible(), shown, date);
    if (await tab.count()) assert.equal(await tab.isVisible(), shown, date);
  }
  await p.clock.setFixedTime(new Date('2027-11-30T21:00:00Z'));
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await panel.isVisible(), false);
  if (await tab.count()) {
    assert.equal(await tab.isVisible(), false);
    await p.locator('[role="tab"][aria-selected="true"]').first().press('End');
    assert.equal(await panel.isVisible(), false);
    assert.equal(await p.locator('.tools [role="tabpanel"]:visible').count(), 1);
  }
}

async function checkReviews(p, selector) {
  const block = p.locator(selector);
  assert.equal(await block.locator('.review .avatar').count(), 8);
  assert.deepEqual(await block.locator('.review__who b').allTextContents(), [
    'Александр Титов', 'Сергей Гундаров', 'Артем Полунин', 'Pavel Denzhonkov', 'Анна Гордеева',
    'Дмитрий Овчинников', 'Сергей Коскин', 'Антон Савелий', 'Алина Дронова', 'Андрей'
  ]);
}

async function checkRequest(p, url, mobile) {
  let payload;
  await p.route('**/call/request', async route => {
    const req = route.request();
    assert.equal(req.method(), 'POST');
    const data = await new Response(req.postDataBuffer(),{headers:{'Content-Type':req.headers()['content-type']}}).formData();
    payload = Object.fromEntries(data);
    await route.fulfill({ json:{success:true} });
  });
  const click = async el => mobile ? el.tap() : el.click();
  const next = p.locator('[data-rq] .is-active [data-next]');
  const brand = p.locator('#tecdoc_car_brand');
  const model = p.locator('#tecdoc_car_model');
  const year = p.locator('#tecdoc_car_year');
  const type = p.locator('#tecdoc_car_type');
  const km = p.locator('#car_mileage');
  const step = n => p.locator('[data-rq] [data-panel="'+n+'"].is-active').waitFor();
  await p.goto(url, {waitUntil:'domcontentloaded'});
  assert.equal(await km.isVisible(), true);
  await checkReviews(p, '#reviews-track');
  assert.equal(await p.locator('.arch__wall, .arch__bars, .arch__ring').count(), 0);
  assert.equal(await p.locator('#inside .arch__win').first().evaluate(el => getComputedStyle(el).borderTopLeftRadius), '0px');
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1));

  await brand.fill('xxxxxxxx');
  await p.locator('#tecdoc_car_brand_list [role="status"]').waitFor();
  await brand.press('Escape');
  await click(next);
  await step(1);
  await brand.fill('бм');
  await brand.press('ArrowDown');
  await brand.press('Enter');
  assert.equal(await brand.inputValue(), 'BMW');
  await model.fill('х5');
  await click(p.locator('#tecdoc_car_model_list [role="option"]').filter({hasText:'X5 IV'}).first());
  await year.fill('2021');
  await year.press('Enter');
  await type.fill('40i');
  await click(p.locator('#tecdoc_car_type_list [role="option"]').filter({hasText:'xDrive40i'}).first());
  assert((await type.inputValue()).includes('40i'));
  await brand.fill('ауди');
  assert.equal(await model.inputValue(),'');
  assert.equal(await year.inputValue(),'');
  assert.equal(await type.inputValue(),'');
  await brand.fill('bmw');
  await brand.press('Enter');
  await model.fill('x5 iv');
  await model.press('Enter');
  await year.fill('2021');
  await year.press('Enter');
  await type.fill('40i');
  await click(p.locator('#tecdoc_car_type_list [role="option"]').filter({hasText:'xDrive40i'}).first());
  await km.fill('-5');
  await click(next);
  await step(1);
  assert.equal(await km.getAttribute('aria-invalid'), 'true');
  await km.fill(mobile ? '82 400' : '');
  await click(next);
  await step(2);
  await p.fill('#request_what','Тестовая диагностика');
  await click(next);
  await step(3);
  await p.fill('#contact_name','Тест');
  await p.fill('#contact_phone','+70000000000');
  await p.fill('#contact_comment','Тестовый комментарий');
  await click(p.locator('[data-rq] .check__box'));
  await click(p.locator('[data-rq] [type=submit]'));
  await p.locator('[data-rq] [data-success].is-visible').waitFor();
  const field = key => payload['request_part['+key+']'];
  assert.equal(field('tecdoc_car_brand'),'17');
  assert.equal(field('tecdoc_car_model'),'557');
  assert.equal(field('tecdoc_car_year'),'2021');
  assert.equal(field('tecdoc_car_type'),'4853');
  assert.equal(field('comment').replace(/\r\n/g, '\n'),(mobile ? 'Пробег 82400 км\n' : '')+'Тестовый комментарий');
  assert.equal(field('what'),'Тестовая диагностика');
  await p.goto(url+'call/request/', {waitUntil:'domcontentloaded'});
  await click(p.locator('[data-mode-toggle]'));
  for (const [key, value] of Object.entries({brand:'Тест',model:'Седан',year:'2018',type:'2.0'}))
    await p.fill('#text_car_'+key, value);
  await click(next);
  await step(2);
  await p.goto(url+'otzyvy.html',{waitUntil:'domcontentloaded'});
  await checkReviews(p, '.reviews-grid');
}

async function verify(browser, url) {
  const origin = new URL(url);
  assert(['127.0.0.1','localhost'].includes(origin.hostname));
  for (const mobile of [false,true]) {
    const p = await browser.newPage({serviceWorkers:'block', viewport: mobile ? {width:390,height:844} : {width:1360,height:910},
      hasTouch:mobile, isMobile:mobile, reducedMotion:'reduce',timezoneId:'America/New_York'});
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on('pageerror',err=>errors.push(err.message));
    await p.route('**/*',r => r.request().method()==='GET' && r.request().url().startsWith(url)
      && !r.request().url().includes('/api/') ? r.continue() : r.abort());
    if (!mobile) await checkSeason(p,url);
    await checkRequest(p,url,mobile);
    assert.deepEqual(errors,[]);
    console.log('OK',url,mobile?'mobile':'desktop');
    await p.close();
  }
}

(async () => {
  assert(process.argv.length > 2, 'Pass a loopback URL including the trailing slash');
  const b = await chromium.launch();
  try { for (const url of process.argv.slice(2)) await verify(b,url); }
  finally {await b.close();}
})().catch(err=>{console.error(err);process.exit(1);});
