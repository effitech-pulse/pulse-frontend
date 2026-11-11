import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,mkdirSync} from 'node:fs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.MODEL_TASK_TEST_URL||'http://127.0.0.1:5199',artifacts=process.env.MODEL_TASK_ARTIFACTS||'/tmp/pulse-model-task-browser';mkdirSync(artifacts,{recursive:true});
const gate={enabled:true,reason:'enabled'},off={enabled:false,reason:'feature_off'};
const caps={schema_version:'ua-v1',catalog_version:'ua-catalog-v1',policy_version:'1',generation:'test1',timezone:'Europe/Moscow',tasks:gate,self_history:gate,self_usage:off,manager_work:gate,manager_usage:off,product:off,feedback:off,can_create_personal:true,can_manage_tasks:true,can_read_employee_results:true,can_read_employee_usage:false,collection:{enabled:false,reason:'not_enrolled',token:null,token_expires_at:null},notice:{required:false,version:'1',acknowledged_at:null},retention:{usage_full_days:90,terminal_task_days:365,feedback_days:180,erasure_max_days:30,backup_max_days:35},windows_days:[7,28,90],default_window_days:28};
const fixture=JSON.parse(readFileSync(new URL('../fixtures/ua/multiwell-task.json',import.meta.url),'utf8')).task;
const browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{})});
try{
 for(const theme of ['light','dark'])for(const width of [320,390,720,1024,1440]){
  const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'}),page=await context.newPage(),errors=[],commands=[];let conflict=true,reads=0;
  const queue=width===1024,hidden=width===320;let task={...fixture,visibility:'managed',title:'Проверить сигнал модели по скважине 1756',description:'Проверка сохранённого сигнала',source_kind:'model_alert',priority:'high',assignment_required:queue,status:'in_progress',wells:[{well_id:'2',number:'1756'}],well:{well_id:'2',number:'1756'},well_locations:undefined,assignee:{account_id:'3',display_name:queue?'Руководитель QA':'Технолог QA',active:true},creator:null,actions:{...fixture.actions,start:queue,complete:true,edit:false,reassign:queue},source:{kind:'model_alert',availability:hidden?'unavailable':'available',first_alert_id:hidden?null:'1',first_run_id:hidden?null:'3',latest_alert_id:hidden?null:'9',latest_run_id:hidden?null:'12',verdict:hidden?null:'alert',alert_count:hidden?0:2}};
  if(theme==='light'&&width===1440)await page.clock.install();
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/api/v1/**',async route=>{const req=route.request(),url=new URL(req.url());let data={};
   if(url.pathname.endsWith('/auth/me'))data={mode:'local',principal:{account_id:3,name:'QA',role:'admin',scope:{funds:['operational','presentation'],ngdus:null,departments:null},authenticated:true,mechanism:'session'}};
   else if(url.pathname.endsWith('/ua/capabilities'))data=caps;
   else if(url.pathname.endsWith('/history')||url.pathname.endsWith('/task-ngdus')||url.pathname.endsWith('/employees'))data={items:[],next_cursor:null};
   else if(url.pathname.endsWith('/commands')){const body=req.postDataJSON();commands.push(body);if(conflict){conflict=false;return route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({detail:'conflict'})});}task={...task,status:'completed',revision:'2',actions:{...task.actions,complete:false,start:false},completion:{kind:'self_reported',note:body.completion_note,conclusion:body.completion_conclusion}};data={task,receipt:{request_id:body.request_id,task_id:'1',applied_revision:'2',recorded_at:'2026-11-11T12:00:00.000000Z',action:body.action,changed:true}};}
   else if(url.pathname.endsWith('/ua/tasks/1'))data=task;
   else if(url.pathname.endsWith('/ua/tasks')){reads++;data={items:url.searchParams.get('status')===task.status||!url.searchParams.get('status')?[task]:[],next_cursor:null};}
   await route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
  });
  await page.goto(`${base}/tests/browser/model-alert-tasks-harness.html?theme=${theme}&manager=${queue}`);await page.waitForLoadState('networkidle');
  await page.getByText('Модель · Высокий приоритет',{exact:true}).waitFor();
  if(queue){assert.equal(await page.getByText('Требуется назначение',{exact:true}).count(),1);assert.equal(await page.getByText('Руководитель QA',{exact:true}).count(),0);}
  if(theme==='light'&&width===1440){const before=reads;const polled=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/ua/tasks'));await page.clock.runFor(10001);await polled;assert.ok(reads>before,'visible board polls without manual refresh');}
  await page.locator('[data-task-id="1"]').first().click();await page.getByRole('heading',{name:'Основание задания',exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'Открыть исходную тревогу'}).count(),hidden?0:1);
  if(!hidden)assert.equal(await page.getByRole('link',{name:'Открыть исходную тревогу'}).getAttribute('href'),'/wells/2/alerts/1?run_id=3');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:`${artifacts}/${theme}-${width}-detail.png`,fullPage:true});
  if(!hidden){const link=page.getByRole('link',{name:'Открыть исходную тревогу'});await link.scrollIntoViewIfNeeded();await link.hover();const contrast=await link.evaluate(el=>{const rgb=s=>(s.match(/[0-9.]+/g)||[]).slice(0,3).map(Number);const lum=c=>c.map(x=>{x/=255;return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4;}).reduce((s,x,i)=>s+x*[0.2126,0.7152,0.0722][i],0);let parent=el,bg;while(parent){const s=getComputedStyle(parent).backgroundColor;if(s!=='rgba(0, 0, 0, 0)'&&s!=='transparent'){bg=rgb(s);break;}parent=parent.parentElement;}const values=[lum(rgb(getComputedStyle(el).color)),lum(bg??[255,255,255])].sort((a,b)=>b-a);return (values[0]+0.05)/(values[1]+0.05);});assert.ok(contrast>=4.5,`source link contrast ${contrast}`);await page.screenshot({path:`${artifacts}/${theme}-${width}-source.png`,fullPage:true});}
  if(queue){assert.equal(await page.getByRole('button',{name:'Начать задание',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Завершить задание',exact:true}).count(),0);await page.getByRole('button',{name:'Другие действия'}).click();await page.getByText('Переназначить',{exact:true}).click();await page.getByRole('dialog',{name:'Переназначить задание'}).waitFor();}
  else{
   await page.getByRole('button',{name:'Завершить задание',exact:true}).click();const modal=page.getByRole('dialog',{name:'Завершить задание'});await modal.waitFor();await modal.getByRole('button',{name:'Завершить задание',exact:true}).click();await modal.getByText('Добавьте заметку о проверке',{exact:true}).waitFor();assert.equal(commands.length,0);
   const select=modal.getByRole('combobox');await select.focus();await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await modal.getByLabel('Заметка',{exact:true}).fill('  ');await modal.getByRole('button',{name:'Завершить задание',exact:true}).click();assert.equal(commands.length,0);await modal.getByLabel('Заметка',{exact:true}).fill('Проверка: сигнал подтверждён');await modal.getByRole('button',{name:'Завершить задание',exact:true}).click();await modal.getByRole('button',{name:'Повторить ту же операцию',exact:true}).waitFor();assert.equal(await modal.getByLabel('Заметка',{exact:true}).inputValue(),'Проверка: сигнал подтверждён');await modal.getByRole('button',{name:'Повторить ту же операцию',exact:true}).click();await modal.waitFor({state:'hidden'});assert.equal(commands.length,2);assert.deepEqual(commands[0],commands[1]);assert.equal(commands[0].completion_conclusion,'confirmed');await page.getByText(/Заключение: Сигнал подтверждён/).waitFor();assert.equal(await page.getByText('Выполнение заявлено исполнителем',{exact:true}).count(),0);assert.equal(await page.getByText('Основание завершения недоступно',{exact:true}).count(),0);await page.screenshot({path:`${artifacts}/${theme}-${width}-completed.png`,fullPage:true});
  }
  assert.deepEqual(errors,[]);await context.close();console.log(`PASS ${theme} ${width}: source, queue/completion, keyboard, 409 identity, overflow`);
 }
}finally{await browser.close();}
