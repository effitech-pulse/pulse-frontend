/** Optional real-browser regression. Run with an isolated synthetic server and Playwright runtime. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.WORKPLACE_TEST_URL;
const login=process.env.WORKPLACE_TEST_LOGIN,password=process.env.WORKPLACE_TEST_PASSWORD;
assert.ok(base&&login&&password,'Set WORKPLACE_TEST_URL/LOGIN/PASSWORD for an isolated synthetic server');
const browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})});
test.after(()=>browser.close());
async function editor(t,failOptions=false){
 const context=await browser.newContext();t.after(()=>context.close());
 const page=await context.newPage();
 await page.route('**/api/**',route=>{
  const request=route.request();
  if(!['GET','HEAD'].includes(request.method())&&!new URL(request.url()).pathname.endsWith('/auth/login'))return route.abort(); // Draft only; no preview/apply writes.
  if(failOptions&&new URL(request.url()).pathname.endsWith('/auth/workplace-options'))return route.fulfill({status:500,contentType:'application/json',body:'{"code":"internal_error","message":"Controlled options failure"}'});
  return route.continue();
 });
 await page.goto(`${base}/system/access/users/${process.env.WORKPLACE_TEST_USER_ID||'2'}/edit?tab=users`);
 await page.getByRole('textbox',{name:'Логин',exact:true}).fill(login);
 await page.getByLabel('Пароль',{exact:true}).fill(password);
 await Promise.all([page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/auth/login')),page.getByRole('button',{name:'Войти',exact:true}).click()]);
 await page.getByRole('combobox',{name:'НГДУ места работы',exact:true}).waitFor();
 await page.waitForLoadState('networkidle');
 return page;
}
for(const key of ['Enter','Space'])test(`explicit clear by ${key} keeps focus on the enabled workplace NGDU; ordinary edits do not steal focus`,async t=>{
 const page=await editor(t),ngdu=page.getByRole('combobox',{name:'НГДУ места работы',exact:true}),clear=page.getByRole('button',{name:'Очистить привязку',exact:true});
 await ngdu.waitFor();assert.equal(await ngdu.isEnabled(),true);assert.equal(await clear.isEnabled(),true);
 const title=page.getByRole('textbox',{name:'Должность',exact:true});await title.fill('Draft focus regression');assert.equal(await title.evaluate(el=>el===document.activeElement),true);
 await ngdu.press('ArrowDown');await page.locator('.ant-select-item-option').first().click();
 await page.getByText('ЦДНГ места работы сброшен. Выберите ЦДНГ или оставьте без него',{exact:true}).waitFor();
 await ngdu.focus();await page.keyboard.press('Tab');await page.keyboard.press('Tab');assert.equal(await clear.evaluate(el=>el===document.activeElement),true);
 await page.keyboard.press(key);
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='НГДУ места работы',null,{timeout:3000});
 assert.equal(await clear.isDisabled(),true);assert.equal(await ngdu.isEnabled(),true);
 await ngdu.press('ArrowDown');await page.locator('.ant-select-item-option').first().waitFor();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(el=>el.textContent==='Очистить привязку'&&!el.disabled),null,{timeout:3000});
 assert.equal(await page.getByText('ЦДНГ места работы сброшен. Выберите ЦДНГ или оставьте без него',{exact:true}).count(),0);
});
test('explicit clear with unavailable options focuses the named block rather than a disabled NGDU',async t=>{
 const page=await editor(t,true),ngdu=page.getByRole('combobox',{name:'НГДУ места работы',exact:true}),clear=page.getByRole('button',{name:'Очистить привязку',exact:true});
 assert.equal(await ngdu.isDisabled(),true);await clear.focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Принадлежность по справочнику',null,{timeout:3000});
 assert.equal(await clear.isDisabled(),true);assert.equal(await ngdu.isDisabled(),true);
});
