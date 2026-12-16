(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./inspection-core.js'));
  else root.NamingRules=factory(root.InspectionCore);
})(typeof globalThis!=='undefined'?globalThis:this,function(core){
  'use strict';
  const KEY='xunjian_naming_profiles_v1',VERSION=1;
  const names={
    line:'线路',branch:'主支线',pole:'杆号',
    folder:'所在目录',parent:'上级目录',leaf:'照片目录',
    component:'部件',description:'缺陷',severity:'等级',original:'原文件名'
  };
  const aliases=Object.fromEntries(Object.entries(names).flatMap(([k,v])=>[[k,k],[v,k]]));
  const illegal=/[\\/:*?"<>|\x00-\x1f]/;
  const clone=v=>JSON.parse(JSON.stringify(v));
  const field=(depth)=>({source:'directory',depth,value:'',delimiter:'',segment:1,trimPrefix:'',trimSuffix:'',stripRemark:false});

  // Generic photo-bucket folder names (skipped when picking meaningful equipment/tower folder)
  const BUCKET_RE=/^(?:处理照片|原始照片|现场照片|可见光|红外|红外照片|可见光照片|照片|图片|原图|大图|小图|X光|X光照片|射线|检测照片|巡检照片|缺陷照片|正面|背面|局部|全景|复拍|初拍|JPG|JPEG|PNG|IMG|DCIM|photos?|images?|raw|processed)$/i;
  // Generic root / OS / date folders that should not be mistaken for a line or branch
  const NOISE_DIR_RE=/^(?:[A-Za-z]:|Users|Desktop|Documents|Downloads|Temp|AppData|Local|Roaming|照片|原始照片|巡检照片|巡检|图片|资料|成果|数据|共享|新建文件夹|folder|data|images?|photos?|\d{4}[-_./年]\d{1,2}(?:[-_./月]\d{1,2}日?)?|\d{8})$/i;
  // Combined line + pole folder (e.g. "220kV Z线11#", "220kV Z线4#-5#右相", "110kV多阳一线#088+1")
  const COMBINED_LINE_POLE_RE=/^(.*?(?:线路?|回|(?:\d+\s*kV[^\s/\\]*?线)))[\s_-]*((?:#\d+|\d+#|\d+(?:[-~_+]\d+)?号[杆塔基])(?:[-~_+]\d+#?|[A-Za-z])?(?:号?[杆塔基])?(?:[\s_-]*[左中右ABCabc边大小号侧]*相?)?.*)$/i;
  const POLE_ONLY_RE=/^(?:#?\d+(?:[-_~+]\d+#?|[A-Za-z])?)(?:号?[杆塔基]|#)?(?:[\s_-]*[左中右ABCabc]相)?$/i;
  const LINE_HINT_RE=/(?:线|线路|\d+\s*kV)/i;

  function presets(){return [
    {id:'legacy',name:'原有规则：线路／主支线／杆号',inputMode:'legacy',fields:{line:field(3),branch:field(2),pole:field(1)},pole:{prefix:'',padding:0},infrared:'trailing',template:'{线路}-{主支线}-{杆号}-{部件}-{缺陷}-{等级}',smartStripRemark:false,subRules:[]},
    {id:'line-pole',name:'线路／数字杆号（无主支线）',inputMode:'mapped',fields:{line:field(2),branch:{...field(1),source:'none'},pole:field(1)},pole:{prefix:'',padding:0},infrared:'marker',template:'{线路}-{杆号}-{部件}-{缺陷}-{等级}',smartStripRemark:false,subRules:[]},
    {id:'smart-auto',name:'全能智能识别（多结构自动适配）',inputMode:'smart',fields:{line:field(3),branch:field(2),pole:field(1)},pole:{prefix:'',padding:0},infrared:'marker',template:'{线路}-{主支线}-{杆号}-{部件}-{缺陷}-{等级}',smartStripRemark:true,subRules:[]},
    {id:'simple-original',name:'极简原名（原文件名 + 缺陷）',inputMode:'simple',fields:{line:field(2),branch:{...field(1),source:'none'},pole:field(1)},pole:{prefix:'',padding:0},infrared:'marker',template:'{原文件名}-{部件}-{缺陷}',smartStripRemark:false,subRules:[]}
  ];}

  function tokens(template){
    const result=[];String(template).replace(/\{([^{}]+)\}/g,(_whole,key)=>{if(!aliases[key])throw Error('未知命名字段：{'+key+'}');result.push(aliases[key]);return '';});
    if(/[{}]/.test(String(template).replace(/\{[^{}]+\}/g,'')))throw Error('命名字段的花括号不完整');
    if(!result.length)throw Error('成果格式至少需要一个字段');
    if(illegal.test(String(template).replace(/\{[^{}]+\}/g,'')))throw Error('成果格式不能包含 Windows 文件名禁用字符');
    return result;
  }
  function text(value,label,max=160){if(typeof value!=='string'||value.length>max)throw Error(label+'格式无效');return value;}

  function validateSubRules(rawRules){
    if(rawRules===undefined||rawRules===null)return [];
    if(!Array.isArray(rawRules)||rawRules.length>20)throw Error('分目录规则数量无效（最多 20 条）');
    const out=[],ids=new Set();
    for(let i=0;i<rawRules.length;i++){
      const r=rawRules[i];
      if(!r||typeof r!=='object')throw Error('分目录规则格式无效');
      const id=text(r.id||('sr-'+(i+1)),'规则标识',80).trim();
      const match=text(r.match,'路径关键词',160).trim();
      const template=text(r.template,'分目录成果格式',240).trim().replace(/\.jpe?g$/i,'');
      if(!id||ids.has(id))throw Error('分目录规则标识无效或重复');
      if(!match)throw Error('分目录规则的路径关键词不能为空');
      tokens(template);
      ids.add(id);
      out.push({id,match,template});
    }
    return out;
  }

  function validateProfile(raw){
    if(!raw||typeof raw!=='object')throw Error('命名方案格式无效');
    const p={
      id:text(raw.id,'方案标识',80),
      name:text(raw.name,'方案名称',80).trim(),
      inputMode:raw.inputMode,
      fields:{},
      pole:{},
      infrared:raw.infrared,
      template:text(raw.template,'成果格式',240).trim().replace(/\.jpe?g$/i,''),
      smartStripRemark:!!raw.smartStripRemark,
      subRules:validateSubRules(raw.subRules)
    };
    if(!p.id||!p.name||!['legacy','mapped','smart','simple'].includes(p.inputMode)||!['trailing','marker','none'].includes(p.infrared))throw Error('命名方案设置无效');
    const fallbackFields={line:field(3),branch:field(2),pole:field(1)};
    for(const key of ['line','branch','pole']){
      const f=raw.fields?.[key]||((p.inputMode==='smart'||p.inputMode==='simple')?fallbackFields[key]:null);
      if(!f||!['directory','filename','fixed','none'].includes(f.source)||(key!=='branch'&&f.source==='none'))throw Error(names[key]+'来源无效');
      if(!Number.isInteger(f.depth)||f.depth<1||f.depth>12||!Number.isInteger(f.segment)||f.segment<1||f.segment>50)throw Error('目录层级或分段位置无效');
      p.fields[key]={source:f.source,depth:f.depth,value:text(f.value,'固定内容'),delimiter:text(f.delimiter,'分隔符',20),segment:f.segment,trimPrefix:text(f.trimPrefix,'去除前缀',80),trimSuffix:text(f.trimSuffix,'去除后缀',80),stripRemark:!!f.stripRemark};
      if(p.inputMode==='mapped'&&f.source==='fixed'&&(!f.value.trim()||illegal.test(f.value)))throw Error(names[key]+'的固定内容无效');
    }
    const pole=raw.pole||{prefix:'',padding:0};
    if(!Number.isInteger(pole.padding)||pole.padding<0||pole.padding>8)throw Error('杆号补零位数无效');
    p.pole={prefix:text(pole.prefix,'杆号前缀',20),padding:pole.padding};
    if(illegal.test(p.pole.prefix))throw Error('杆号前缀含禁用字符');
    const used=tokens(p.template);
    if(p.inputMode==='mapped'&&p.fields.branch.source==='none'&&used.includes('branch'))throw Error('主支线设为不使用时，请从成果格式中移除 {主支线}');
    return p;
  }

  function validateStore(raw){
    if(!raw||raw.version!==VERSION||!Array.isArray(raw.profiles)||!raw.profiles.length||raw.profiles.length>20)throw Error('命名方案文件无效（最多 20 个方案）');
    const profiles=raw.profiles.map(validateProfile),ids=new Set(profiles.map(p=>p.id));
    if(ids.size!==profiles.length||!ids.has(raw.activeId))throw Error('命名方案标识重复或缺少当前方案');
    return {version:VERSION,activeId:raw.activeId,profiles};
  }
  function defaults(){return {version:VERSION,activeId:'legacy',profiles:presets()};}
  function load(storage){try{const raw=storage.getItem(KEY);return raw?{store:validateStore(JSON.parse(raw)),error:null}:{store:defaults(),error:null};}catch(e){return {store:defaults(),error:'已保留原设置，命名配置无法读取：'+e.message};}}

  function pathParts(filePath,rootPath){
    const split=p=>String(p||'').replace(/\\/g,'/').split('/').filter(Boolean);
    return /^(?:[A-Za-z]:[\\/]|[\\/])/.test(String(filePath||''))?split(filePath):split(rootPath).concat(split(filePath));
  }
  function stripRemarkText(v){return String(v||'').replace(/\s*[（(][^（）()]*[）)]\s*$/,'').trim();}

  function extract(f,dirs,stem){
    let value=f.source==='directory'?(dirs.at(-f.depth)||''):f.source==='filename'?stem:f.source==='fixed'?f.value:'';
    if(f.delimiter)value=value.split(f.delimiter)[f.segment-1]||'';
    value=value.trim();
    if(f.trimPrefix&&value.startsWith(f.trimPrefix))value=value.slice(f.trimPrefix.length);
    if(f.trimSuffix&&value.endsWith(f.trimSuffix))value=value.slice(0,-f.trimSuffix.length);
    if(f.stripRemark)value=stripRemarkText(value);
    return value.trim();
  }

  function folderContext(filePath,rootPath){
    const dirs=pathParts(filePath,rootPath);
    const fileName=dirs.length?dirs.pop():'';
    const leaf=dirs.at(-1)||'';
    let idx=dirs.length-1;
    while(idx>0&&BUCKET_RE.test(dirs[idx]))idx--;
    const folder=idx>=0?(dirs[idx]||''):'';
    const parent=idx>0?(dirs[idx-1]||''):'';
    const grand=idx>1?(dirs[idx-2]||''):'';
    return {dirs,fileName,leaf,folder,parent,grand,folderIdx:idx};
  }

  function smartParse(filePath,rootPath,stripRemark){
    const ctx=folderContext(filePath,rootPath);
    const clean=v=>stripRemark?stripRemarkText(v):String(v||'').trim();
    const {dirs,folder,parent,grand,folderIdx}=ctx;
    let line='',branch='',pole='';

    // 1. Check combined "Line + Pole" folder (e.g., "220kV Z线11#", "220kV Z线4#-5#右相")
    const combined=COMBINED_LINE_POLE_RE.exec(folder);
    if(combined){
      line=clean(combined[1]);
      pole=combined[2].trim();
      if(parent&&!NOISE_DIR_RE.test(parent)&&!BUCKET_RE.test(parent))branch=clean(parent);
    }else if(POLE_ONLY_RE.test(folder)){
      // 2. Classic separate pole folder ("#001", "88+1", "1", "12号塔")
      pole=folder.trim();
      const parentIsBranch=/(?:主线|支线|分支|联络线|专线|T接)/i.test(parent);
      if(grand&&LINE_HINT_RE.test(grand)&&!NOISE_DIR_RE.test(grand)&&(parentIsBranch||!LINE_HINT_RE.test(parent)||/\d+\s*kV/i.test(grand))){
        line=clean(grand);
        if(parent&&!NOISE_DIR_RE.test(parent)&&!BUCKET_RE.test(parent))branch=clean(parent);
      }else if(parent&&LINE_HINT_RE.test(parent)&&!NOISE_DIR_RE.test(parent)){
        line=clean(parent);
      }else{
        // Search up to 4 levels for a line hint
        let foundLineIdx=-1;
        for(let i=folderIdx-1;i>=Math.max(0,folderIdx-4);i--){
          if(LINE_HINT_RE.test(dirs[i])&&!NOISE_DIR_RE.test(dirs[i])){foundLineIdx=i;break;}
        }
        if(foundLineIdx>=0){
          line=clean(dirs[foundLineIdx]);
          if(foundLineIdx<folderIdx-1&&!NOISE_DIR_RE.test(dirs[folderIdx-1]))branch=clean(dirs[folderIdx-1]);
        }else if(parent&&!NOISE_DIR_RE.test(parent)){
          line=clean(parent);
        }else{
          line=clean(parent||folder||'未分类');
        }
      }
    }else{
      // 3. Arbitrary non-tower hierarchy (substations, rooms, X-ray categories, custom batches)
      // Check if parent has combined line+pole or line hint
      const parentCombined=COMBINED_LINE_POLE_RE.exec(parent);
      if(parentCombined){
        line=clean(parentCombined[1]);
        branch=clean(parentCombined[2]);
        pole=clean(folder);
      }else if(parent&&!NOISE_DIR_RE.test(parent)&&!BUCKET_RE.test(parent)){
        line=clean(parent);
        pole=clean(folder);
      }else{
        line=clean(folder||parent||'根目录');
        pole=clean(folder||ctx.leaf||'默认');
      }
    }
    return {line,branch,pole,valid:!!(line||pole),ctx};
  }

  function formatPoleValue(poleCfg,rawPole){
    let pole=String(rawPole||'');
    if(!pole)return '';
    if(poleCfg&&poleCfg.padding)pole=pole.replace(/^(#?)(\d+)(.*)$/,(_m,hash,num,tail)=>hash+num.padStart(poleCfg.padding,'0')+tail);
    if(poleCfg&&poleCfg.prefix&&!pole.startsWith(poleCfg.prefix))pole=poleCfg.prefix+pole;
    return pole;
  }

  function parseLocation(profile,filePath,rootPath){
    let location,ctx=null;
    if(profile.inputMode==='legacy'){
      location=core.parseLocation(filePath,rootPath);
      ctx=folderContext(filePath,rootPath);
    }else if(profile.inputMode==='smart'||profile.inputMode==='simple'){
      const res=smartParse(filePath,rootPath,!!profile.smartStripRemark);
      location={line:res.line,branch:res.branch,pole:res.pole,valid:res.valid};
      ctx=res.ctx;
    }else{
      ctx=folderContext(filePath,rootPath);
      const dirs=pathParts(filePath,rootPath),stem=(dirs.pop()||'').replace(/\.[^.]+$/,'');
      location=Object.fromEntries(['line','branch','pole'].map(k=>[k,extract(profile.fields[k],dirs,stem)]));
      location.valid=!!location.line&&!!location.pole;
    }
    const pole=formatPoleValue(profile.pole,location.pole);
    const out={...location,pole};
    // Attach non-enumerable path context so assert.deepEqual in legacy tests stays unaffected
    Object.defineProperty(out,'_ctx',{value:{...ctx,fullPath:pathParts(filePath,rootPath).join('/')},enumerable:false,configurable:true});
    return out;
  }

  function matchSubRule(profile,filePath){
    const rules=profile?.subRules;
    if(!Array.isArray(rules)||!rules.length)return null;
    const norm=String(filePath||'').replace(/\\/g,'/').toLocaleLowerCase();
    if(!norm)return null;
    for(const r of rules){
      const kws=String(r.match||'').split(/[,，|]/).map(s=>s.trim().toLocaleLowerCase()).filter(Boolean);
      if(kws.length&&kws.some(kw=>norm.includes(kw)))return r;
    }
    return null;
  }

  function resolveTemplate(profile,filePath,location){
    const pathStr=filePath||location?._ctx?.fullPath||'';
    const matched=matchSubRule(profile,pathStr);
    return {template:matched?matched.template:profile.template,matchedRule:matched};
  }

  function values(location,rule,original,filePath,rootPath,flexible=false){
    const ctx=filePath?folderContext(filePath,rootPath||''):(location?._ctx||{folder:'',parent:'',leaf:''});
    const origStem=String(original||ctx.fileName||'').replace(/\.[^.]+$/,'');
    const implicitNormal=flexible&&rule&&rule.explicitSeverity===false&&rule.severity==='一般';
    return {
      line:location?.line||'',
      branch:location?.branch||'',
      pole:location?.pole||'',
      folder:ctx.folder||'',
      parent:ctx.parent||'',
      leaf:ctx.leaf||'',
      component:rule?.component||'',
      description:rule?.description||'',
      severity:implicitNormal?'':(rule?.severity||''),
      original:origStem
    };
  }

  function validFilename(name){
    if(!name||illegal.test(name)||/[. ]$/.test(name)||/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(name)||name.length>240)throw Error('成果文件名无效、过长或包含 Windows 保留名称');
    return name;
  }

  function parseTemplateParts(template){
    const raw=String(template||'').replace(/\.jpe?g$/i,''),parts=[];let last=0;
    raw.replace(/\{([^{}]+)\}/g,(whole,key,offset)=>{
      if(offset>last)parts.push({type:'text',value:raw.slice(last,offset)});
      const k=aliases[key]||null;
      parts.push({type:'token',key:k,label:k?names[k]:key,raw:whole,unknown:!k});
      last=offset+whole.length;
      return whole;
    });
    if(last<raw.length)parts.push({type:'text',value:raw.slice(last)});
    return parts;
  }

  function omitEmptyParts(parts,isEmpty){
    const out=[];
    for(let i=0;i<parts.length;i++){
      const p=parts[i];
      if(p.type==='token'&&isEmpty(p)){
        if(out.length&&out[out.length-1].type==='text'&&i+1<parts.length&&parts[i+1].type==='text'){
          i++;
        }else if(out.length&&out[out.length-1].type==='text'&&i===parts.length-1){
          out.pop();
        }else if(!out.length&&i+1<parts.length&&parts[i+1].type==='text'){
          i++;
        }
        continue;
      }
      out.push(p);
    }
    while(out.length&&out[0].type==='text'&&/^[-_\s·.]+$/.test(out[0].value))out.shift();
    while(out.length&&out[out.length-1].type==='text'&&/^[-_\s·.]+$/.test(out[out.length-1].value))out.pop();
    return out;
  }

  const OPTIONAL_SMART_TOKENS=new Set(['branch','parent','leaf']);

  function format(profile,location,rule,original,preview=false,filePath='',rootPath=''){
    const resolved=resolveTemplate(profile,filePath,location);
    const flexible=profile.inputMode==='smart'||profile.inputMode==='simple'||!!resolved.matchedRule;
    const v=values(location,rule,original,filePath,rootPath,flexible);
    const omitImplicitSeverity=flexible&&rule&&rule.explicitSeverity===false&&rule.severity==='一般';
    let parts=parseTemplateParts(resolved.template);
    for(const p of parts){if(p.type==='token'&&!p.key)throw Error('未知命名字段：'+p.raw);}
    if(flexible){
      parts=omitEmptyParts(parts,p=>(OPTIONAL_SMART_TOKENS.has(p.key)||(omitImplicitSeverity&&p.key==='severity'))&&!v[p.key]);
    }
    const body=parts.map(p=>{
      if(p.type==='text')return p.value;
      const value=v[p.key];
      if(typeof value!=='string'||!value){
        if(preview)return '[待确认'+names[p.key]+']';
        throw Error('请确认'+names[p.key]+'后再保存');
      }
      if(!preview&&(illegal.test(value)||/[. ]$/.test(value)))throw Error(names[p.key]+'包含文件名禁用字符或结尾空格、句点');
      return value;
    }).join('');
    const name=body+'.jpg';
    return preview?name:validFilename(name);
  }

  function formatParts(profile,location,rule,original,filePath='',rootPath=''){
    const resolved=resolveTemplate(profile,filePath,location);
    const flexible=profile.inputMode==='smart'||profile.inputMode==='simple'||!!resolved.matchedRule;
    const v=values(location,rule,original,filePath,rootPath,flexible);
    const omitImplicitSeverity=flexible&&rule&&rule.explicitSeverity===false&&rule.severity==='一般';
    let parts=parseTemplateParts(resolved.template);
    if(flexible){
      parts=omitEmptyParts(parts,p=>(OPTIONAL_SMART_TOKENS.has(p.key)||(omitImplicitSeverity&&p.key==='severity'))&&!v[p.key]);
    }
    const out=parts.map(part=>{
      if(part.type==='text')return part;
      const val=part.key?v[part.key]:'';
      const missing=!part.key||typeof val!=='string'||!val;
      return {type:'token',key:part.key,label:part.label,value:missing?'[待确认'+part.label+']':val,missing};
    });
    out.push({type:'ext',value:'.jpg'});
    return out;
  }

  function locationComplete(profile,location,filePath=''){
    const resolved=resolveTemplate(profile,filePath,location);
    const flexible=profile.inputMode==='smart'||profile.inputMode==='simple'||!!resolved.matchedRule;
    const req=tokens(resolved.template).filter(k=>['line','branch','pole'].includes(k)&&!(flexible&&OPTIONAL_SMART_TOKENS.has(k)));
    return req.every(k=>!!location[k]);
  }

  function isInfrared(profile,name){const stem=String(name||'').replace(/\.[^.]+$/,'');return profile.infrared==='none'?false:profile.infrared==='marker'?stem.match(/(?:^|_)([TV])(?:_|$)/i)?.[1].toUpperCase()==='T':/T$/.test(stem);}

  function inspectPath(profile,filePath,rootPath){
    const all=pathParts(filePath,rootPath);
    const fileName=all.length?all.pop():'';
    const stem=fileName.replace(/\.[^.]+$/,'');
    const dirs=all.map((name,i)=>({name,depth:all.length-i}));
    const location=parseLocation(profile,filePath,rootPath);
    const resolved=resolveTemplate(profile,filePath,location);
    const fields={};
    for(const key of ['line','branch','pole']){
      if(profile.inputMode==='legacy'){
        const depth=key==='line'?3:key==='branch'?2:1;
        const raw=dirs.at(-depth)?.name||'';
        fields[key]={source:'directory',depth,raw,extracted:key==='pole'?(core.parseLocation(filePath,rootPath).pole||''):location[key]||'',final:location[key]||''};
      }else if(profile.inputMode==='smart'||profile.inputMode==='simple'){
        fields[key]={source:'smart',depth:0,raw:location[key]||'',extracted:location[key]||'',final:location[key]||''};
      }else{
        const f=profile.fields[key];
        const raw=f.source==='directory'?(dirs.at(-f.depth)?.name||''):f.source==='filename'?stem:f.source==='fixed'?f.value:'';
        const extracted=extract(f,all,stem);
        fields[key]={source:f.source,depth:f.source==='directory'?f.depth:0,raw,extracted,final:key==='pole'?formatPoleValue(profile.pole,extracted):extracted};
      }
    }
    return {dirs,fileName,stem,location,fields,ctx:location._ctx,matchedRule:resolved.matchedRule,effectiveTemplate:resolved.template};
  }

  function diagnose(profile,filePath,rootPath){
    const info=inspectPath(profile,filePath,rootPath);
    if(profile.inputMode==='mapped'&&profile.fields.branch.source==='none'){
      const parts=parseTemplateParts(profile.template);
      if(parts.some(p=>p.type==='token'&&p.key==='branch'))return {kind:'branch-in-template',title:'已关闭主支线，但成果格式里还有 {主支线}',detail:'移除 {主支线} 后即可立即生成正常的成果文件名。',action:'remove-branch-token',actionLabel:'一键移除 {主支线}'};
    }
    if(profile.inputMode==='legacy'&&!info.location.valid){
      const d1=info.dirs.at(-1)?.name||'',d2=info.dirs.at(-2)?.name||'';
      const looksLikePole=/^(?:#?\d+(?:[-_~+]\d+|[A-Za-z])?)(?:号?[杆塔基])?$/.test(d1);
      const looksLikeLine=/(?:线|线路|kV)/i.test(d2);
      if(info.dirs.length>=2&&looksLikePole&&looksLikeLine){
        return {kind:'suggest-two-level',title:'检测到当前目录是「线路 / 杆号」两级结构（无主支线）',detail:'当前选中的是「传统三级校验」，需要“线路/主支线/#杆号”三级目录，因此无法自动识别。',action:'switch-line-pole',actionLabel:'一键切到“线路／数字杆号（无主支线）”'};
      }
      if(info.dirs.length>=1){
        return {kind:'legacy-mismatch',title:'当前目录不符合「传统三级校验」，建议改用全能模式',detail:'直接切到「全能智能识别」或「极简原名」即可自动兼容混排子目录与 X 光/变电站结构。',action:'switch-smart',actionLabel:'一键切到“全能智能识别”'};
      }
    }
    if(profile.inputMode==='mapped'){
      for(const key of ['line','branch','pole']){
        const f=profile.fields[key];
        if(f.source==='directory'&&info.dirs.length>0&&f.depth>info.dirs.length){
          return {kind:'depth-exceeded',title:`${names[key]}设置的「向上第 ${f.depth} 层」超出了路径层数`,detail:`当前示例路径共有 ${info.dirs.length} 层目录，请点击上方文件夹卡片重新指定${names[key]}所在层。`};
        }
      }
    }
    return null;
  }

  function removeTokenFromTemplate(template,keyToRemove){
    const parts=omitEmptyParts(parseTemplateParts(template),p=>p.key===keyToRemove);
    return parts.map(p=>p.type==='token'?p.raw:p.value).join('');
  }

  function replaceSeparators(template,sep){
    const parts=parseTemplateParts(template);
    let seenToken=false;
    return parts.map((p,i)=>{
      if(p.type==='token'){seenToken=true;return p.raw;}
      const hasNextToken=parts.slice(i+1).some(x=>x.type==='token');
      if(seenToken&&hasNextToken&&/^[-_\s·.]+$/.test(p.value))return sep;
      return p.value;
    }).join('');
  }

  // Group all loaded files into distinct directory structure patterns for multi-structure preview
  function normalizeSegmentPattern(seg){
    if(BUCKET_RE.test(seg))return seg;
    const combined=COMBINED_LINE_POLE_RE.exec(seg);
    if(combined)return combined[1].trim()+'*';
    if(POLE_ONLY_RE.test(seg))return '<杆号>';
    return seg;
  }

  function scanStructures(profile,files,rootPath,rule){
    if(!Array.isArray(files)||!files.length)return [];
    const groups=new Map();
    const previewRule=rule||{component:'绝缘子',description:'破损',severity:'一般'};
    for(const f of files){
      const rel=String(f.relPath||f.name||'').replace(/\\/g,'/');
      const parts=rel.split('/').filter(Boolean);
      const fileName=parts.pop()||'';
      const patternParts=parts.map(normalizeSegmentPattern);
      const pattern=patternParts.length?patternParts.join(' / '):'(根目录)';
      const folderKey=parts.join('/');
      let g=groups.get(pattern);
      if(!g){
        // Pick the best distinguishing keyword for optional per-subfolder rule
        const keyword=parts.find(s=>!BUCKET_RE.test(s)&&!POLE_ONLY_RE.test(s)&&!COMBINED_LINE_POLE_RE.test(s))||parts[0]||'';
        g={pattern,count:0,folders:new Set(),sampleRel:rel,sampleName:fileName,sampleDirs:parts,suggestKeyword:keyword};
        groups.set(pattern,g);
      }
      g.count++;
      g.folders.add(folderKey);
    }
    return Array.from(groups.values())
      .sort((a,b)=>b.count-a.count)
      .slice(0,12)
      .map(g=>{
        const full=pathParts(g.sampleRel,rootPath).join('/');
        const loc=parseLocation(profile,g.sampleRel,rootPath);
        const resolved=resolveTemplate(profile,full,loc);
        let previewName='',error='';
        try{previewName=format(profile,loc,previewRule,g.sampleName,true,full,rootPath);}
        catch(e){error=e.message;}
        return {
          pattern:g.pattern,
          count:g.count,
          folderCount:g.folders.size,
          sampleRel:g.sampleRel,
          samplePath:full,
          suggestKeyword:g.suggestKeyword,
          matchedRule:resolved.matchedRule,
          previewName,
          error
        };
      });
  }

  // Detect recurring sub-buckets (e.g., 处理照片 / 原始照片 / 现场照片) for 1-click sidebar folder filter
  function detectFolderBuckets(files){
    if(!Array.isArray(files)||!files.length)return [];
    const byName=new Map();
    for(const f of files){
      const parts=String(f.relPath||'').replace(/\\/g,'/').split('/').filter(Boolean);
      parts.pop(); // drop filename
      if(parts.length<1)continue;
      const leaf=parts[parts.length-1];
      const isKnown=BUCKET_RE.test(leaf);
      if(parts.length===1&&!isKnown)continue;
      const parentPath=parts.slice(0,-1).join('/');
      // Skip pure tower numbers (#001, 88+1, 1) — users don't want 65 tower chips as bucket filters
      if(POLE_ONLY_RE.test(leaf)||COMBINED_LINE_POLE_RE.test(leaf))continue;
      let rec=byName.get(leaf);
      if(!rec){rec={name:leaf,count:0,parents:new Set(),isKnownBucket:isKnown};byName.set(leaf,rec);}
      rec.count++;
      rec.parents.add(parentPath);
    }
    const candidates=Array.from(byName.values()).filter(r=>r.parents.size>=2||r.isKnownBucket);
    // Only surface bucket filter bar when there are at least 2 distinct sibling buckets
    if(candidates.length<2)return [];
    return candidates
      .sort((a,b)=>(b.isKnownBucket-a.isKnownBucket)||(b.parents.size-a.parents.size)||(b.count-a.count))
      .slice(0,12)
      .map(r=>({name:r.name,count:r.count,folders:r.parents.size}));
  }

  return {
    KEY,VERSION,names,clone,presets,defaults,validateProfile,validateStore,load,
    tokens,pathParts,parseLocation,format,locationComplete,validFilename,isInfrared,
    parseTemplateParts,formatParts,inspectPath,diagnose,removeTokenFromTemplate,replaceSeparators,
    resolveTemplate,scanStructures,detectFolderBuckets
  };
});
