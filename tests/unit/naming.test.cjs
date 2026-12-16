const {test}=require('node:test'),assert=require('node:assert/strict');
const N=require('../../app/naming-rules.js'),core=require('../../app/inspection-core.js');
const rule={component:'自定义部件',description:'新增缺陷',severity:'严重'};
test('naming: default migration preserves exact old locations, filenames and infrared selection',()=>{
 const p=N.presets()[0];
 for(const pole of ['#001','#088+1','88+2'])for(const root of ['D:/照片/10kV测试线','\\\\NAS\\共享\\10kV测试线']){
  const file='主线/'+pole+'/DJI_20260831_0001_V.jpg',location=core.parseLocation(file,root);
  assert.deepEqual(N.parseLocation(p,file,root),location);assert.equal(N.format(p,location,rule,'DJI_V.jpg'),core.filename(location,rule));
 }
 assert.equal(N.isInfrared(p,'DJI_T.JPG'),true);assert.equal(N.isInfrared(p,'DJI_T_suffix.JPG'),false);
});
test('naming: bare numbered poles, inserted poles, selected subdirectories and UNC share use configurable two-level input',()=>{
 const p=N.presets()[1],line='110kV1258多阳一线（文杰）';
 for(const pole of ['1','65','88+1','088+2']){
  const expected={line,branch:'',pole,valid:true},name='DJI_20260831055527_0001_V_bhifcfgadfbgab.JPG';
  for(const [file,root]of [[pole+'/'+name,'E:/照片/'+line],[name,'\\\\NAS\\共享\\'+line+'\\'+pole],['\\\\NAS\\共享\\'+line+'\\'+pole+'\\'+name,'unrelated']])assert.deepEqual(N.parseLocation(p,file,root),expected);
  assert.equal(N.format(p,expected,rule,name),line+'-'+pole+'-自定义部件-新增缺陷-严重.jpg');
 }
 assert.equal(N.isInfrared(p,'DJI_0001_T_hash.JPG'),true);assert.equal(N.isInfrared(p,'DJI_0001_V_hash.JPG'),false);
  assert.equal(N.isInfrared(p,'DJI_0001_V_hash_T_notes.JPG'),false);assert.equal(N.isInfrared(p,'DJI_0001_T_hash_V_notes.JPG'),true);
 p.fields.line.stripRemark=true;p.pole={prefix:'#',padding:3};
 assert.deepEqual(N.parseLocation(p,'88+2/DJI_V.jpg','E:/'+line),{line:'110kV1258多阳一线',branch:'',pole:'#088+2',valid:true});
});
test('naming: fixed values, filename segments, literal text trimming, optional branches and arbitrary output order',()=>{
 const p=N.presets()[1];p.fields.line={...p.fields.line,source:'filename',delimiter:'__',segment:1,trimPrefix:'线路：',trimSuffix:'（外包）'};p.fields.pole={...p.fields.pole,source:'filename',delimiter:'__',segment:2};p.fields.branch={...p.fields.branch,source:'fixed',value:'北支线'};p.template='{pole}_{line}_{branch}_{severity}_{description}_{component}_{original}';
 const checked=N.validateProfile(p),location=N.parseLocation(checked,'D:/资料/线路：110kV测试线（外包）__88+1__DJI.JPG');
 assert.deepEqual(location,{line:'110kV测试线',branch:'北支线',pole:'88+1',valid:true});
 assert.equal(N.format(checked,location,rule,'camera.jpg'),'88+1_110kV测试线_北支线_严重_新增缺陷_自定义部件_camera.jpg');
 assert.equal(N.locationComplete(checked,location),true);
});
test('naming: invalid profiles, unsafe paths, unknown tokens and malformed imports cannot replace valid state',()=>{
 const p=N.presets()[1],location={line:'110kV线路',pole:'1',branch:''};
 for(const template of ['{未知}','{线路','{线路}/../{杆号}','literal'])assert.throws(()=>N.validateProfile({...p,template}));
 assert.throws(()=>N.validateProfile({...p,template:'{主支线}-{线路}'}));
 assert.throws(()=>N.format(p,{...location,line:'../outside'},rule,''));
 assert.throws(()=>N.format(p,{...location,pole:''},rule,''));
 assert.throws(()=>N.validateStore({...N.defaults(),activeId:'missing'}));
 assert.throws(()=>N.validateStore({...N.defaults(),profiles:[p,p]}));
 assert.throws(()=>N.validFilename('NUL.jpg'));assert.throws(()=>N.validFilename('A'.repeat(241)+'.jpg'));
 const raw='{broken json',loaded=N.load({getItem:()=>raw});assert.equal(loaded.store.activeId,'legacy');assert.ok(loaded.error);assert.equal(raw,'{broken json');
 const good=N.defaults(),copy=N.clone(good);assert.deepEqual(N.validateStore(good),copy);assert.deepEqual(good,copy);
});
test('naming visual helpers: path inspection, mismatch diagnostics, template blocks and separator editing',()=>{
 const legacy=N.presets()[0],twoLevel=N.presets()[1];
 const diag=N.diagnose(legacy,'E:/原始照片/110kV1258多阳一线（文杰）/1/DJI_0001_V_abc.JPG','');
 assert.equal(diag.kind,'suggest-two-level');
 assert.equal(diag.action,'switch-line-pole');
 const info=N.inspectPath(twoLevel,'E:/原始照片/110kV1258多阳一线（文杰）/88+1/DJI_0001_V_abc.JPG','');
 assert.equal(info.dirs.at(-1).depth,1);
 assert.equal(info.dirs.at(-2).depth,2);
 assert.equal(info.fields.line.final,'110kV1258多阳一线（文杰）');
 assert.equal(info.fields.pole.final,'88+1');
 assert.equal(N.removeTokenFromTemplate('{线路}-{主支线}-{杆号}-{部件}','branch'),'{线路}-{杆号}-{部件}');
 assert.equal(N.removeTokenFromTemplate('{主支线}_{线路}_{杆号}','branch'),'{线路}_{杆号}');
 assert.equal(N.replaceSeparators('{线路}-{杆号}-{部件}-{缺陷}-{等级}','_'),'{线路}_{杆号}_{部件}_{缺陷}_{等级}');
 const parts=N.formatParts(twoLevel,info.location,rule,'DJI_0001_V_abc.JPG');
 assert.equal(parts.filter(p=>p.type==='token').map(p=>p.key).join(','),'line,pole,component,description,severity');
 assert.equal(parts.at(-1).value,'.jpg');
});
