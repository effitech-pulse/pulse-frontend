import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,mkdirSync} from 'node:fs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TABLE_EXPORT_TEST_URL||'http://127.0.0.1:5188',artifacts=process.env.TABLE_EXPORT_ARTIFACTS||'/tmp/pulse-table-export-browser';mkdirSync(artifacts,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})});
try{
 for(const color of ['light','dark'])for(const scrollSide of ['start','end'])for(const width of ['640','318']){
  const context=await browser.newContext({viewport:{width:1100,height:800},reducedMotion:'reduce'}),page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(String(error)));
  await page.route('**/api/v1/auth/me',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({mode:'local',principal:{account_id:11,name:'QA',role:'admin',scope:{funds:['operational','presentation'],ngdus:null,departments:null},authenticated:true,mechanism:'local'}})}));
  await page.goto(`${base}/tests/browser/table-export-harness.html?theme=${color}&controls=true&width=${width}`);await page.waitForLoadState('networkidle');
  const exportButton=page.getByRole('button',{name:'Экспорт текущей выборки',exact:true});await exportButton.waitFor();
  const port=page.locator('.pulse-table .ant-table-content');await port.evaluate((el,side)=>{el.scrollLeft=side==='end'?el.scrollWidth:0;},scrollSide);
  const geometry=await page.locator('th.pulse-table-actions-sticky').evaluate(el=>{const p=el.closest('.ant-table-content').getBoundingClientRect(),r=el.getBoundingClientRect();return {left:r.left,port:p.left,width:r.width};});assert.ok(Math.abs(geometry.left-geometry.port)<=1);assert.ok(Math.abs(geometry.width-120)<=1);
  assert.equal(await page.locator('th.pulse-table-actions-sticky').count(),1);assert.equal(await page.locator('thead tr').first().locator('th').count(),3);
  const refresh=page.getByRole('button',{name:'Обновить',exact:true});await refresh.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('[data-refreshed]').getAttribute('data-refreshed'),'1');
  await page.getByRole('button',{name:'Сбросить сортировку',exact:true}).click();let query=JSON.parse(await page.locator('[data-current-query]').getAttribute('data-current-query'));assert.deepEqual(query.sort,[]);assert.equal(query.filters.length,1);
  await page.getByRole('button',{name:'Сбросить фильтры',exact:true}).click();query=JSON.parse(await page.locator('[data-current-query]').getAttribute('data-current-query'));assert.deepEqual(query.filters,[]);assert.deepEqual(query.sort,[]);
  const filter=page.locator('.pulse-table-filter-trigger').first();await filter.focus();const afterFocus=await filter.evaluate(el=>{const r=el.getBoundingClientRect(),p=el.closest('.ant-table-content').getBoundingClientRect(),s=el.closest('.ant-table-content').querySelector('th.pulse-table-actions-sticky').getBoundingClientRect();return {left:r.left,right:r.right,availableLeft:Math.max(p.left,s.right)+4,availableRight:p.right-4};});assert.ok(afterFocus.left>=afterFocus.availableLeft-1);assert.ok(afterFocus.right<=afterFocus.availableRight+1);
  const stable=await port.evaluate(el=>el.scrollLeft);await filter.focus();assert.equal(await port.evaluate(el=>el.scrollLeft),stable);
  await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');assert.equal(await filter.evaluate(el=>el===document.activeElement),true);
  await port.evaluate(el=>el.scrollLeft=0);

  const exportBox=await exportButton.boundingBox();assert.equal(Math.round(exportBox.width),32);assert.equal(Math.round(exportBox.height),32);
  assert.equal(Math.round((await page.locator('.pulse-table').boundingBox()).width),Number(width));
  await exportButton.focus();await page.keyboard.press('Enter');
  await page.getByRole('menuitem',{name:'Excel (.xlsx)',exact:true}).waitFor();
  await page.waitForFunction(()=>document.activeElement?.textContent==='Excel (.xlsx)');assert.equal(await page.getByRole('menuitem',{name:'Excel (.xlsx)',exact:true}).evaluate(el=>el===document.activeElement),true,'keyboard entry focuses first format');
  await page.keyboard.press('ArrowDown');await page.waitForFunction(()=>document.activeElement?.textContent==='CSV (.csv)');assert.equal(await page.getByRole('menuitem',{name:'CSV (.csv)',exact:true}).evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Home');await page.waitForFunction(()=>document.activeElement?.textContent==='Excel (.xlsx)');assert.equal(await page.getByRole('menuitem',{name:'Excel (.xlsx)',exact:true}).evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('End');await page.waitForFunction(()=>document.activeElement?.textContent==='CSV (.csv)');assert.equal(await page.getByRole('menuitem',{name:'CSV (.csv)',exact:true}).evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Escape');assert.equal(await exportButton.evaluate(el=>el===document.activeElement),true);
  const firstHeader=page.locator('thead tr').first().locator('th').first();assert.ok(Math.abs((await firstHeader.boundingBox()).width-120)<=1,'service width including table border');
  const rowButton=page.getByRole('button',{name:'Действия с НГДУ 0',exact:true});const rowBox=await rowButton.boundingBox();assert.equal(Math.round(rowBox.height),44);assert.equal(Math.round(rowBox.width),44);
  await rowButton.click();await page.getByRole('menuitem',{name:'Открыть 0',exact:true}).waitFor();assert.ok((await page.locator('.pulse-table-row-menu:not(.ant-dropdown-hidden)').boundingBox()).width>=220);await page.keyboard.press('Escape');assert.equal(await rowButton.evaluate(el=>el===document.activeElement),true);
  await rowButton.click();await page.getByRole('menuitem',{name:'Открыть 0',exact:true}).click();await page.getByRole('menuitem',{name:'Открыть 0',exact:true}).waitFor({state:'hidden'});assert.equal(await page.locator('[data-row-clicks]').getAttribute('data-row-clicks'),'0');assert.equal(await page.locator('[data-actions]').getAttribute('data-actions'),'1');
  await rowButton.focus();await page.keyboard.press('Enter');await page.getByRole('menuitem',{name:'Перейти к скважине',exact:true}).waitFor();await page.waitForFunction(()=>document.activeElement?.textContent==='Открыть 0');await page.keyboard.press('End');await page.waitForFunction(()=>document.activeElement?.textContent==='Перейти к скважине');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('[data-current-route]')?.getAttribute('data-current-route')==='/wells/42');
  await exportButton.click();await page.getByRole('menuitem',{name:'CSV (.csv)',exact:true}).waitFor();await page.locator('.pulse-table-export-menu:not(.ant-dropdown-hidden)').evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(animation=>animation.finished.catch(()=>{}))));assert.equal(Math.round((await page.locator('.pulse-table-export-menu:not(.ant-dropdown-hidden)').boundingBox()).width),220);assert.ok((await page.getByRole('menuitem',{name:'CSV (.csv)',exact:true}).boundingBox()).height>=44);
  await page.screenshot({path:`${artifacts}/${color}-${scrollSide}-${width}-export.png`,fullPage:false,animations:'disabled'});
  await page.keyboard.press('End');await page.waitForFunction(()=>document.activeElement?.textContent==='CSV (.csv)');const downloadPromise=page.waitForEvent('download');await page.keyboard.press('Enter');const download=await downloadPromise,path=await download.path(),bytes=readFileSync(path);assert.deepEqual([...bytes.subarray(0,3)],[239,187,191]);assert.ok(bytes.toString('utf8').includes("0;\"' =SUM(A1);\"\"Тест\"\"\""));assert.equal(bytes.toString('utf8').split('\r\n').length,62,'header + all60 rows + trailing CRLF');
  assert.deepEqual(errors,[]);await context.close();
 }
 const context=await browser.newContext(),page=await context.newPage();await page.route('**/api/v1/auth/me',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({mode:'local',principal:{account_id:11,name:'QA',role:'admin',scope:{funds:[],ngdus:null,departments:null},authenticated:true,mechanism:'local'}})}));await page.goto(`${base}/tests/browser/table-export-harness.html?rows=none`);await page.waitForLoadState('networkidle');assert.equal(await page.getByRole('button',{name:/Действия с НГДУ/}).count(),0);assert.equal(await page.getByRole('button',{name:'Экспорт текущей выборки',exact:true}).count(),1);await context.close();
 for(const color of ['light','dark']){
  const context=await browser.newContext({viewport:{width:900,height:800},reducedMotion:'reduce'}),page=await context.newPage();
  await page.route('**/api/v1/auth/me',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({mode:'local',principal:{account_id:11,name:'QA',role:'admin',scope:{funds:[],ngdus:null,departments:null},authenticated:true,mechanism:'local'}})}));
  await page.goto(`${base}/tests/browser/table-export-harness.html?daily=true&theme=${color}`);await page.waitForLoadState('networkidle');
  const button=page.getByRole('button',{name:'Экспорт текущей выборки',exact:true}),box=await button.boundingBox();assert.equal(Math.round(box.width),32);assert.equal(Math.round(box.height),32);
  assert.equal(await button.locator('.anticon').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)),16);
  const header=page.locator('.daily-days .pulse-table .ant-table-thead th').first();assert.equal(Math.round((await header.boundingBox()).width),120);assert.equal(Math.round((await header.boundingBox()).height),44);
  await button.focus();await page.keyboard.press('Enter');await page.getByRole('menuitem',{name:'CSV (.csv)',exact:true}).waitFor();await page.keyboard.press('Escape');assert.equal(await button.evaluate(el=>el===document.activeElement),true);
  await page.screenshot({path:`${artifacts}/daily-${color}.png`,fullPage:false,animations:'disabled'});await context.close();
 }
 for(const color of ['light','dark']){
  const context=await browser.newContext({viewport:{width:900,height:900}}),page=await context.newPage();
  await page.route('**/api/v1/auth/me',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({mode:'local',principal:{account_id:11,name:'QA',role:'admin',scope:{funds:[],ngdus:null,departments:null},authenticated:true,mechanism:'local'}})}));
  await page.goto(`${base}/tests/browser/table-export-harness.html?personal=true&theme=${color}`);await page.waitForLoadState('networkidle');
  const birth=page.getByRole('textbox',{name:'Дата рождения',exact:true});assert.equal(await birth.inputValue(),'01.01.0001');
  await page.getByRole('textbox',{name:'Имя',exact:true}).fill('Әнвәр');await birth.fill('29.02.2000');await page.getByRole('textbox',{name:'Должность',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[data-personal-draft]')?.textContent?.includes('2000-02-29'));
  const draft=JSON.parse(await page.locator('[data-personal-draft]').textContent());assert.equal(draft.profile.first_name,'Әнвәр');assert.equal(draft.name,'Иванов Әнвәр');
  await page.screenshot({path:`${artifacts}/personal-${color}.png`,fullPage:false,animations:'disabled'});await context.close();
 }
 for(const color of ['light','dark']){
  const context=await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'}),page=await context.newPage();
  await page.route('**/api/v1/auth/me',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({mode:'local',principal:{account_id:11,name:'QA',role:'admin',scope:{funds:[],ngdus:null,departments:null},authenticated:true,mechanism:'local'}})}));
  await page.route('**/api/v1/auth/roles?**',route=>{const url=new URL(route.request().url()),next=!!url.searchParams.get('cursor');return route.fulfill({contentType:'application/json',body:JSON.stringify({items:[{id:next?'13':'11',name:next?'Вторая роль':'Первая роль'}],next_cursor:next?null:'next-page',graph_revision:'1',total_visible:2})});});
  await page.route('**/api/v1/auth/groups?**',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({items:[],next_cursor:null,graph_revision:'1',total_visible:0})}));
  await page.goto(`${base}/tests/browser/table-export-harness.html?assignments=true&theme=${color}`);await page.waitForLoadState('networkidle');
  assert.equal(await page.locator('.access-assignment input[type=checkbox]').count(),0);
  const roles=page.getByRole('combobox',{name:'Назначенные роли',exact:true});await roles.click();await page.getByText('Первая роль',{exact:true}).last().waitFor();
  await page.keyboard.press('Tab');assert.equal(await page.getByRole('button',{name:'Далее',exact:true}).evaluate(el=>el===document.activeElement),true);
  assert.deepEqual(JSON.parse(await page.locator('[data-assignments]').textContent()).roles,['9007199254740993']);
  await page.keyboard.press('Enter');await page.getByText('Вторая роль',{exact:true}).last().waitFor();assert.equal(await roles.evaluate(el=>el===document.activeElement),true);
  await page.getByText('Вторая роль',{exact:true}).last().click();assert.deepEqual(JSON.parse(await page.locator('[data-assignments]').textContent()).roles,['9007199254740993','13']);
  await page.keyboard.press('Escape');assert.equal(await roles.evaluate(el=>el===document.activeElement),true);
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=390));await page.screenshot({path:`${artifacts}/assignments-${color}-390.png`,animations:'disabled'});await context.close();
 }
 for(const [color,width] of [['light',1440],['dark',320]]){
  const context=await browser.newContext({viewport:{width,height:700},reducedMotion:'reduce'}),page=await context.newPage();
  await page.route('**/api/v1/auth/me',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({mode:'local',principal:{account_id:11,access_id:'11',access_revision:'1',access_model:'rbac_v1',permission_keys:['users.read'],name:'QA',role:'viewer',scope:{funds:[],ngdus:null,departments:null},authenticated:true,mechanism:'session'}})}));
  await page.goto(`${base}/tests/browser/table-export-harness.html?summary=true&theme=${color}`);await page.waitForLoadState('networkidle');
  const trigger=page.getByRole('button',{name:'Все доступы пользователя',exact:true});await trigger.click();const table=page.getByRole('table',{name:'Сохранённые доступы пользователя',exact:true});await table.waitFor();
  assert.equal(await table.locator('tbody tr').count(),2);assert.equal(await table.locator('details[open]').count(),0);assert.equal(await page.getByRole('button',{name:'Экспорт текущей выборки',exact:true}).count(),0);
  const detail=table.locator('summary').first();await detail.focus();await page.keyboard.press('Enter');assert.equal(await table.locator('details[open]').count(),1);assert.ok((await table.innerText()).includes('wells.read'));assert.ok((await table.innerText()).includes('unknown.feature'));
  await page.keyboard.press('Space');assert.equal(await table.locator('details[open]').count(),0);assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await page.screenshot({path:`${artifacts}/summary-${color}-${width}.png`,animations:'disabled'});await page.keyboard.press('Escape');await table.waitFor({state:'hidden'});assert.equal(await trigger.evaluate(el=>el===document.activeElement),true);await context.close();
 }
 console.log('PASS: 8 Light/Dark × scroll-start/scroll-end × width variants; focus, row isolation,60-row CSV, export-only and DailyFlow32/16/120/44 in both themes; published personal early-year/name/date editing; published multiselect paging/Tab/Escape both themes390px; saved access summarydesktop/mobile disclosure/focus/exclusion');
}finally{await browser.close();}
