const {test,expect,_electron}=require('@playwright/test');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),jpeg=require('jpeg-js');
const args=process.platform==='linux'?['--no-sandbox','--ozone-platform=headless','--disable-gpu']:[];
test('custom naming: settings, new directories, infrared suffixes, triple save, original bytes, trash, secondary edit, scheme import and restart',async()=>{
 test.setTimeout(180000);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'xj-naming-')),line='110kV1258多阳一线（文杰）',stem='DJI_20260831055527_0001_V_bhifcfgadfbgab';
 await fs.cp('app',path.join(dir,'app'),{recursive:true});await fs.mkdir(path.join(dir,'成果'));
 const r=path.join(dir,'app/renderer.js');await fs.writeFile(r,(await fs.readFile(r,'utf8')).replace('  window.XunjianDesktop={','  window.__namingTest={state:state,meta:getMeta,current:curName,save:saveBothFolders,go:switchTo,clear:clearForSecondaryEdit,stats:SaveQueue48.stats};\n  window.XunjianDesktop={'));
 const pixels=Buffer.alloc(2000*1000*4,125);for(let i=3;i<pixels.length;i+=4)pixels[i]=255;
 const base=jpeg.encode({data:pixels,width:2000,height:1000},85).data,comment=Buffer.from('Original EXIF-like metadata is not re-encoded'),segment=Buffer.alloc(4);segment[0]=255;segment[1]=254;segment.writeUInt16BE(comment.length+2,2);const original=Buffer.concat([base.subarray(0,2),segment,comment,base.subarray(2)]);
 for(const pole of ['1','2','88+1']){const folder=path.join(dir,'原始照片',line,pole);await fs.mkdir(folder,{recursive:true});for(const type of ['T','V'])await fs.writeFile(path.join(folder,stem.replace('_V_','_'+type+'_')+'.JPG'),original);}
 let app,page;const errors=[];
 async function start(){app=await _electron.launch({args:[...args,'tests/fixture/main.cjs'],env:{...process.env,XUNJIAN_TEST_DIR:dir}});page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:1440,height:960});await page.waitForFunction(()=>!!window.__namingTest&&!!document.getElementById('namingApply'));if(await page.locator('#noticeClose').isVisible())await page.locator('#noticeClose').click();await page.locator('#btnFolder').click();await page.waitForFunction(()=>__namingTest.state.files.length>0&&!XunjianDesktop.busy());await page.locator('#btnOutput').click();await page.waitForFunction(()=>XunjianDesktop.roots().output&&!XunjianDesktop.busy()&&document.getElementById('desktopSyncStatus').textContent.startsWith('已同步'));}
 async function stop(){if(app){await page.evaluate(()=>XunjianDesktop.prepareClose());await app.evaluate(({app})=>app.exit(0));await app.close();app=null;}}
 async function settings(){await page.locator('#btnSettings').click();await expect(page.locator('#namingSettings')).toBeVisible();}
 async function closeSettings(){await page.locator('#btnCloseSettings').click();await expect(page.locator('#settingsPanel')).not.toBeVisible();}
 async function chooseAndDraw(){const item=page.locator('.def-item[data-text="_横担端U型挂板-螺母松动-严重"]'),toggle=item.locator('..').locator('..').locator('.pos-toggle43');if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();await item.click();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const points=await page.evaluate(()=>{const v=__namingTest.state.view,r=document.getElementById('overlayCanvas').getBoundingClientRect();return [[250,200],[550,450]].map(([x,y])=>({x:r.left+v.cx+v.panX+(x*v.s-v.cx)*v.zoom,y:r.top+v.cy+v.panY+(y*v.s-v.cy)*v.zoom}));});await page.mouse.move(points[0].x,points[0].y);await page.mouse.down();await page.mouse.move(points[1].x,points[1].y,{steps:6});await page.mouse.up();}
 async function save(){await page.waitForFunction(()=>!XunjianDesktop.busy());expect(await page.evaluate(()=>__namingTest.save())).toBe(true);}
  async function goLast(){await expect(async()=>{await page.waitForFunction(()=>!XunjianDesktop.busy());expect(await page.evaluate(()=>__namingTest.go(2,true))).toBe(true);await page.waitForFunction(()=>!XunjianDesktop.busy());await expect(page.locator('#locationPole')).toHaveValue('#088+1');}).toPass({timeout:15000,intervals:[100,200]});}
 try{
  await start();expect(await page.title()).toBe('巡检缺陷工具');expect(await page.evaluate(()=>__namingTest.state.files.length)).toBe(6);
  await settings();await page.locator('#namingProfile').selectOption('line-pole');await expect(page.locator('#namingPreview')).toContainText('杆号：1');
  await page.locator('#namingTemplate').fill('{杆号}_{线路}_{部件}_{缺陷}_{等级}');await page.locator('#namingClone').click();await expect(page.locator('#namingTemplate')).toHaveValue('{杆号}_{线路}_{部件}_{缺陷}_{等级}');await page.locator('#namingName').fill('输电线路通用方案');await page.locator('#namingPolePrefix').fill('#');await page.locator('#namingPolePadding').selectOption('3');
  await page.locator('.naming-field').first().locator('summary').click();await page.locator('#naming-line-stripRemark').check();await page.locator('#namingTemplate').fill('{杆号}_{线路}_{部件}_{等级}_{缺陷}_{原文件名}');
  await page.locator('#namingApply').click();await expect(page.locator('#namingStatus')).toContainText('已保存并应用');await closeSettings();
  await page.waitForFunction(()=>__namingTest.state.files.length===3&&!XunjianDesktop.busy());await expect(page.locator('#locationLine')).toHaveValue('110kV1258多阳一线');await expect(page.locator('#locationBranch')).toHaveValue('');await expect(page.locator('#locationPole')).toHaveValue('#001');await expect(page.locator('#locationWarning')).toHaveText('');
  expect(await page.evaluate(()=>__namingTest.state.files.map(f=>f.name).every(n=>n.includes('_V_')))).toBe(true);
  await expect(page.locator('#inspectionProgress48')).toHaveAttribute('max','3');
  const preview=await page.evaluate(()=>{const s=__namingTest.state,c=s.cache.get(__namingTest.current());return [c.previewBitmap.width,!!c.fullBitmap];});expect(preview).toEqual([1440,false]);
  await goLast();await expect(page.locator('#pathTree .current-tower .folder-tower-name')).toHaveText('#088+1');
  await chooseAndDraw();const name='#088+1_110kV1258多阳一线_横担端U型挂板_严重_螺母松动_'+stem+'.jpg';await expect(page.locator('#preview')).toContainText(name);
  await save();for(const folder of ['大图','小图','原图'])expect(await fs.readdir(path.join(dir,'成果',folder))).toEqual([name]);expect(await fs.readFile(path.join(dir,'成果','原图',name))).toEqual(original);expect(jpeg.decode(await fs.readFile(path.join(dir,'成果','大图',name)),{maxMemoryUsageInMB:256}).width).toBe(2000);
  const id=await page.evaluate(()=>XunjianDesktop.currentId());let groups=await page.evaluate(id=>XunjianDesktop.listOutputGroups(id),id);expect(groups).toHaveLength(1);expect(groups[0].paths).toHaveLength(3);
  await page.evaluate(async({id,g})=>XunjianDesktop.deleteOutputGroup(id,g.key,g.paths),{id,g:groups[0]});const trash=await page.evaluate(()=>XunjianDesktop.listTrash());expect(trash[0].count).toBe(3);await page.evaluate(id=>XunjianDesktop.restoreOutput(id),trash[0].id);expect(await fs.readFile(path.join(dir,'成果','原图',name))).toEqual(original);
  await page.evaluate(()=>__namingTest.clear());await chooseAndDraw();await save();for(const folder of ['大图','小图','原图'])expect((await fs.readdir(path.join(dir,'成果',folder))).sort()).toEqual([name,name.replace('.jpg','（2）.jpg')].sort());
  const persisted=await page.evaluate(()=>XunjianDesktop.naming.get());expect(persisted.profiles.find(p=>p.id==='line-pole').template).toBe('{线路}-{杆号}-{部件}-{缺陷}-{等级}');
  await settings();await page.locator('#namingImportFile').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{"version":999}')});await expect(page.locator('#namingStatus')).toContainText('导入失败');expect(await page.evaluate(()=>XunjianDesktop.naming.get())).toEqual(persisted);
  const exportPath=path.join(dir,'exported.json');await app.evaluate(({BrowserWindow},dest)=>{global.testNamingDownload=new Promise((resolve,reject)=>{BrowserWindow.getAllWindows()[0].webContents.session.once('will-download',(_event,item)=>{item.setSavePath(dest);item.once('done',(_e,state)=>state==='completed'?resolve(item.getFilename()):reject(Error('Download '+state)));});});},exportPath);
  await page.locator('#namingExport').click();await expect(page.locator('#namingStatus')).toContainText('已导出全部命名方案');expect(await app.evaluate(()=>global.testNamingDownload)).toBe('巡检命名方案.json');const exported=JSON.parse(await fs.readFile(exportPath,'utf8'));expect(exported).toEqual(persisted);
  await page.locator('#namingProfile').selectOption('legacy');await page.locator('#namingApply').click();await expect(page.locator('#namingStatus')).toContainText('已保存并应用');await page.locator('#namingImportFile').setInputFiles(exportPath);await expect(page.locator('#namingStatus')).toContainText('已读取方案文件');await page.locator('#namingApply').click();await expect(page.locator('#namingStatus')).toContainText('已保存并应用');await closeSettings();
  await stop();await start();expect(await page.evaluate(()=>XunjianDesktop.naming.get())).toEqual(persisted);expect(await page.evaluate(()=>__namingTest.state.files.length)).toBe(3);await goLast();expect(await page.evaluate(id=>XunjianDesktop.listOutputGroups(id),id)).toHaveLength(2);expect(await fs.readFile(path.join(dir,'原始照片',line,'88+1',stem+'.JPG'))).toEqual(original);expect(errors).toEqual([]);
 }finally{await stop().catch(()=>{});await fs.rm(dir,{recursive:true,force:true});}
});
test('region removal migrates saved custom categories and hidden/critical label keys without overwriting existing generic settings',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'xj-profile-migration-'));await fs.cp('app',path.join(dir,'app'),{recursive:true});let app;
 try{
  app=await _electron.launch({args:[...args,'tests/fixture/main.cjs'],env:{...process.env,XUNJIAN_TEST_DIR:dir}});const page=await app.firstWindow();await page.waitForFunction(()=>!!document.getElementById('namingApply'));
  await page.evaluate(()=>{for(const k of ['xunjian_defect_dict_v2','xunjian_hidden_defects_v2','xunjian_critical_defects_v2'])localStorage.removeItem(k);localStorage.setItem('xunjian_defect_dict_wuhu_v1',JSON.stringify({'新地区部件':['_新地区部件-自定义缺陷-严重']}));localStorage.setItem('xunjian_hidden_defects_wuhu_v1',JSON.stringify([]));localStorage.setItem('xunjian_critical_defects_wuhu_v1',JSON.stringify(['_新地区部件-自定义缺陷-严重']));});
  await page.reload();await page.waitForFunction(()=>!!document.getElementById('namingApply'));
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('xunjian_defect_dict_v2')))).toEqual({'新地区部件':['_新地区部件-自定义缺陷-严重']});expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('xunjian_critical_defects_v2')))).toEqual(['_新地区部件-自定义缺陷-严重']);
  await page.evaluate(()=>localStorage.setItem('xunjian_defect_dict_wuhu_v1','{}'));await page.reload();await page.waitForFunction(()=>!!document.getElementById('namingApply'));expect(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('xunjian_defect_dict_v2'))))).toEqual(['新地区部件']);expect(await page.evaluate(()=>XunjianDesktop.naming.get().activeId)).toBe('legacy');
 }finally{if(app){await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}await fs.rm(dir,{recursive:true,force:true});}
});
test('visual naming studio: interactive path X-ray assignment, 1-click diagnostic fix, visual composer reorder, separator switch and branch auto-clean',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'xj-naming-visual-'));await fs.cp('app',path.join(dir,'app'),{recursive:true});let app;const errors=[];
 try{
  app=await _electron.launch({args:[...args,'tests/fixture/main.cjs'],env:{...process.env,XUNJIAN_TEST_DIR:dir}});const page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1440,height:960});await page.waitForFunction(()=>!!document.getElementById('namingApply')&&!!document.getElementById('btnNamingQuickChip'));
  if(await page.locator('#noticeClose').isVisible())await page.locator('#noticeClose').click();
  // Quick-jump chip opens Settings directly to Naming Studio
  await page.locator('#btnNamingQuickChip').click();await expect(page.locator('#namingSettings')).toBeVisible();
  // Default legacy mode shows smart diagnostic suggestion for 2-level fallback path
  await expect(page.locator('#namingDiagBanner')).toBeVisible();
  await page.locator('.naming-diag-btn').click();
  await expect(page.locator('#namingProfile')).toHaveValue('line-pole');
  await expect(page.locator('#namingDiagBanner')).toBeHidden();
  // Click Path X-Ray folder chip (depth 2) and assign to 杆号, then back to 线路
  await page.locator('.naming-xray-chip[data-depth="2"]').click();
  await expect(page.locator('#namingAssignBar')).toBeVisible();
  await page.locator('.naming-assign-btn.tok-pole').click();
  await expect(page.locator('#naming-pole-depth')).toHaveValue('2');
  await page.locator('.naming-xray-chip[data-depth="1"]').click();
  await page.locator('.naming-assign-btn.tok-pole').click();
  await expect(page.locator('#naming-pole-depth')).toHaveValue('1');
  // Reorder tokens in Visual Block Composer (move first token right) & switch separator to '_'
  await page.locator('#namingComposer .naming-comp-chip').first().locator('.naming-comp-act').nth(1).click();
  await expect(page.locator('#namingTemplate')).toHaveValue('{杆号}-{线路}-{部件}-{缺陷}-{等级}');
  await page.locator('.naming-sep-btn[data-sep="_"]').click();
  await expect(page.locator('#namingTemplate')).toHaveValue('{杆号}_{线路}_{部件}_{缺陷}_{等级}');
  // Toggle branch off auto-cleans {主支线} from template
  await page.locator('#namingBranchQuickToggle').click();
  await page.locator('#namingTokens .naming-token-add[data-token-key="branch"]').click();
  await expect(page.locator('#namingTemplate')).toHaveValue(/\{主支线\}/);
  await page.locator('#namingBranchQuickToggle').click();
  await expect(page.locator('#namingTemplate')).not.toHaveValue(/\{主支线\}/);
  // Revert restores saved draft cleanly
  await expect(page.locator('#namingDirtyBadge')).toBeVisible();
  await page.locator('#namingRevert').click();
  await expect(page.locator('#namingDirtyBadge')).toBeHidden();
  // True tabbed Settings: switching to Appearance hides Naming page (no stacked cards) & zero emojis
  await page.locator('.settings-nav-item[data-tab="appearance"]').click();
  await expect(page.locator('.settings-tab-page[data-tab-page="naming"]')).toBeHidden();
  await expect(page.locator('.settings-tab-page[data-tab-page="appearance"]')).toBeVisible();
  const hasEmoji=await page.evaluate(()=>/\p{Extended_Pictographic}/u.test(document.getElementById('settingsPanel').textContent||''));
  expect(hasEmoji).toBe(false);
  // Theme swatch syncs #themeSelect and body class
  await page.locator('.theme-swatch-btn[data-theme-val="ocean"]').click();
  await expect(page.locator('#themeSelect')).toHaveValue('ocean');
  await expect(page.locator('body')).toHaveClass(/theme-ocean/);
  await page.locator('#btnCloseSettings').click();
  // Collapsible #smallPanel toggles & persists in localStorage
  await expect(page.locator('#smallPanelBody')).toBeVisible();
  await page.locator('#btnToggleSmallPanel').click();
  await expect(page.locator('#smallPanelBody')).toBeHidden();
  await expect(page.locator('#btnToggleSmallPanel')).toHaveAttribute('aria-expanded','false');
  expect(await page.evaluate(()=>localStorage.getItem('xunjian_small_preview_collapsed_v1'))).toBe('1');
  await page.locator('#btnToggleSmallPanel').click();
  await expect(page.locator('#smallPanelBody')).toBeVisible();
  expect(errors).toEqual([]);
 }finally{if(app){await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}await fs.rm(dir,{recursive:true,force:true});}
});
test('50.6.0 mixed X-ray directory: bucket filter, smart semantic mode, per-subfolder rules and dual-format triple save',async()=>{
 test.setTimeout(150000);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'xj-mixed-xray-'));
 await fs.cp('app',path.join(dir,'app'),{recursive:true});await fs.mkdir(path.join(dir,'成果'));
 const r=path.join(dir,'app/renderer.js');await fs.writeFile(r,(await fs.readFile(r,'utf8')).replace('  window.XunjianDesktop={','  window.__mixTest={state:state,save:saveBothFolders,go:switchTo};\n  window.XunjianDesktop={'));
 const pixels=Buffer.alloc(1200*800*4,120);for(let i=3;i<pixels.length;i+=4)pixels[i]=255;
 const jpg=jpeg.encode({data:pixels,width:1200,height:800},85).data;
 const files=[
  ['220kV Z线11#','处理照片','220kV Z线11#左相小号侧分裂线右线1.jpg'],
  ['220kV Z线11#','现场照片','scene1.jpg'],
  ['220kV Z线11#','原始照片','raw1.jpg'],
  ['接续管','220kV Z线4#-5#右相','处理照片','220kV Z线4#-5#右相1.jpg'],
  ['接续管','220kV Z线4#-5#右相','原始照片','raw2.jpg']
 ];
 for(const segs of files){const p=path.join(dir,'原始照片',...segs);await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,jpg);}
 let app;const errors=[];
 try{
  app=await _electron.launch({args:[...args,'tests/fixture/main.cjs'],env:{...process.env,XUNJIAN_TEST_DIR:dir}});
  const page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1440,height:960});
  await page.waitForFunction(()=>!!window.__mixTest&&!!document.getElementById('namingApply')&&!!document.getElementById('subdirFilterBar'));
  if(await page.locator('#noticeClose').isVisible())await page.locator('#noticeClose').click();
  await page.locator('#btnFolder').click();await page.waitForFunction(()=>__mixTest.state.files.length===5&&!XunjianDesktop.busy()&&!document.getElementById('sideScroll').inert&&document.querySelectorAll('#sideScroll .def-item').length>20);
  // Right panel defect items omit default '· 一般' label while keeping severe/critical badges
  const defTexts=await page.locator('#sideScroll .def-item').evaluateAll(els=>els.map(e=>e.textContent||''));
  expect(defTexts.length).toBeGreaterThan(20);
  expect(defTexts.some(t=>t.includes('一般'))).toBe(false);
  expect(await page.locator('#sideScroll .def-sev-badge.is-severe').count()).toBeGreaterThan(0);
  await page.locator('#btnOutput').click();await page.waitForFunction(()=>XunjianDesktop.roots().output&&!XunjianDesktop.busy()&&document.getElementById('desktopSyncStatus').textContent.startsWith('已同步'));
  // Recurring subfolder filter bar appears automatically with 3 buckets and 1-click "仅看处理照片"
  await expect(page.locator('#subdirFilterBar')).toBeVisible();
  await expect(page.locator('#subdirFilterBar .subdir-chip')).toHaveCount(3);
  await page.locator('.subdir-quick-btn').click();
  await page.waitForFunction(()=>__mixTest.state.files.length===2&&!XunjianDesktop.busy());
  // Open Settings -> switch to Smart mode -> verify advanced panel collapses & 2 structures scanned
  await page.locator('#btnNamingQuickChip').click();
  await page.locator('.naming-hero-card[data-hero="smart"]').click();
  await expect(page.locator('#namingAdvancedPanel')).not.toHaveAttribute('open','');
  await expect(page.locator('#namingStructureTable .naming-struct-row')).toHaveCount(2);
  // Add a per-subfolder rule for 接续管 -> use {上级目录}-{原文件名}-{部件}-{缺陷}-{等级}
  const jxgRow=page.locator('#namingStructureTable .naming-struct-row').filter({hasText:'接续管'});
  await jxgRow.locator('.naming-struct-rule-btn').click();
  await page.locator('.naming-subrule-row .naming-subrule-tpl').fill('{上级目录}-{原文件名}-{部件}-{缺陷}-{等级}');
  await page.locator('#namingApply').click();
  await expect(page.locator('#namingStatus')).toContainText('已保存并应用');
  await page.locator('#btnCloseSettings').click();
  await page.waitForFunction(()=>!XunjianDesktop.busy());
  // Save photo 1 (regular tower -> smart format) and photo 2 (接续管 -> subfolder rule format)
  async function annotateAndSave(){
   const item=page.locator('.def-item[data-text="_横担端U型挂板-螺母松动-严重"]'),toggle=item.locator('..').locator('..').locator('.pos-toggle43');
   if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
   await item.click();
   const pts=await page.evaluate(()=>{const v=__mixTest.state.view,r=document.getElementById('overlayCanvas').getBoundingClientRect();return [[200,150],[500,400]].map(([x,y])=>({x:r.left+v.cx+v.panX+(x*v.s-v.cx)*v.zoom,y:r.top+v.cy+v.panY+(y*v.s-v.cy)*v.zoom}));});
   await page.mouse.move(pts[0].x,pts[0].y);await page.mouse.down();await page.mouse.move(pts[1].x,pts[1].y,{steps:5});await page.mouse.up();
   await page.waitForFunction(()=>!XunjianDesktop.busy());
   expect(await page.evaluate(()=>__mixTest.save())).toBe(true);
   await page.waitForFunction(()=>!XunjianDesktop.busy());
  }
  await annotateAndSave();
  await page.evaluate(()=>__mixTest.go(1,true));await page.waitForFunction(()=>!XunjianDesktop.busy());
  await annotateAndSave();
  const expected=[
   '220kV Z线-11#-横担端U型挂板-螺母松动-严重.jpg',
   '接续管-220kV Z线4#-5#右相1-横担端U型挂板-螺母松动-严重.jpg'
  ].sort();
  for(const folder of ['大图','小图','原图'])expect((await fs.readdir(path.join(dir,'成果',folder))).sort()).toEqual(expected);
  expect(errors).toEqual([]);
 }finally{if(app){await app.evaluate(({app})=>app.exit(0)).catch(()=>{});await app.close().catch(()=>{});}await fs.rm(dir,{recursive:true,force:true});}
});
