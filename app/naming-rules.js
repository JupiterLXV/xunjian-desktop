(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./inspection-core.js'));
  else root.NamingRules=factory(root.InspectionCore);
})(typeof globalThis!=='undefined'?globalThis:this,function(core){
  'use strict';
  const KEY='xunjian_naming_profiles_v1',VERSION=1;
  const names={line:'线路',branch:'主支线',pole:'杆号',component:'部件',description:'缺陷',severity:'等级',original:'原文件名'};
  const aliases=Object.fromEntries(Object.entries(names).flatMap(([k,v])=>[[k,k],[v,k]]));
  const illegal=/[\\/:*?"<>|\x00-\x1f]/;
  const clone=v=>JSON.parse(JSON.stringify(v));
  const field=(depth)=>({source:'directory',depth,value:'',delimiter:'',segment:1,trimPrefix:'',trimSuffix:'',stripRemark:false});
  function presets(){return [
    {id:'legacy',name:'原有规则：线路／主支线／杆号',inputMode:'legacy',fields:{line:field(3),branch:field(2),pole:field(1)},pole:{prefix:'',padding:0},infrared:'trailing',template:'{线路}-{主支线}-{杆号}-{部件}-{缺陷}-{等级}'},
    {id:'line-pole',name:'线路／数字杆号（无主支线）',inputMode:'mapped',fields:{line:field(2),branch:{...field(1),source:'none'},pole:field(1)},pole:{prefix:'',padding:0},infrared:'marker',template:'{线路}-{杆号}-{部件}-{缺陷}-{等级}'}
  ];}
  function tokens(template){
    const result=[];String(template).replace(/\{([^{}]+)\}/g,(_whole,key)=>{if(!aliases[key])throw Error('未知命名字段：{'+key+'}');result.push(aliases[key]);return '';});
    if(/[{}]/.test(String(template).replace(/\{[^{}]+\}/g,'')))throw Error('命名字段的花括号不完整');
    if(!result.length)throw Error('成果格式至少需要一个字段');
    if(illegal.test(String(template).replace(/\{[^{}]+\}/g,'')))throw Error('成果格式不能包含 Windows 文件名禁用字符');
    return result;
  }
  function text(value,label,max=160){if(typeof value!=='string'||value.length>max)throw Error(label+'格式无效');return value;}
  function validateProfile(raw){
    if(!raw||typeof raw!=='object')throw Error('命名方案格式无效');
    const p={id:text(raw.id,'方案标识',80),name:text(raw.name,'方案名称',80).trim(),inputMode:raw.inputMode,fields:{},pole:{},infrared:raw.infrared,template:text(raw.template,'成果格式',240).trim().replace(/\.jpe?g$/i,'')};
    if(!p.id||!p.name||!['legacy','mapped'].includes(p.inputMode)||!['trailing','marker','none'].includes(p.infrared))throw Error('命名方案设置无效');
    for(const key of ['line','branch','pole']){
      const f=raw.fields?.[key];if(!f||!['directory','filename','fixed','none'].includes(f.source)||(key!=='branch'&&f.source==='none'))throw Error(names[key]+'来源无效');
      if(!Number.isInteger(f.depth)||f.depth<1||f.depth>12||!Number.isInteger(f.segment)||f.segment<1||f.segment>50)throw Error('目录层级或分段位置无效');
      p.fields[key]={source:f.source,depth:f.depth,value:text(f.value,'固定内容'),delimiter:text(f.delimiter,'分隔符',20),segment:f.segment,trimPrefix:text(f.trimPrefix,'去除前缀',80),trimSuffix:text(f.trimSuffix,'去除后缀',80),stripRemark:!!f.stripRemark};
      if(f.source==='fixed'&&(!f.value.trim()||illegal.test(f.value)))throw Error(names[key]+'的固定内容无效');
    }
    const pole=raw.pole;if(!pole||!Number.isInteger(pole.padding)||pole.padding<0||pole.padding>8)throw Error('杆号补零位数无效');
    p.pole={prefix:text(pole.prefix,'杆号前缀',20),padding:pole.padding};if(illegal.test(p.pole.prefix))throw Error('杆号前缀含禁用字符');
    const used=tokens(p.template);if(p.inputMode==='mapped'&&p.fields.branch.source==='none'&&used.includes('branch'))throw Error('主支线设为不使用时，请从成果格式中移除 {主支线}');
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
  function extract(f,dirs,stem){
    let value=f.source==='directory'?(dirs.at(-f.depth)||''):f.source==='filename'?stem:f.source==='fixed'?f.value:'';
    if(f.delimiter)value=value.split(f.delimiter)[f.segment-1]||'';
    value=value.trim();
    if(f.trimPrefix&&value.startsWith(f.trimPrefix))value=value.slice(f.trimPrefix.length);
    if(f.trimSuffix&&value.endsWith(f.trimSuffix))value=value.slice(0,-f.trimSuffix.length);
    if(f.stripRemark)value=value.replace(/\s*[（(][^（）()]*[）)]\s*$/,'');
    return value.trim();
  }
  function parseLocation(profile,filePath,rootPath){
    let location;
    if(profile.inputMode==='legacy')location=core.parseLocation(filePath,rootPath);
    else{
      const dirs=pathParts(filePath,rootPath),stem=(dirs.pop()||'').replace(/\.[^.]+$/,'');
      location=Object.fromEntries(['line','branch','pole'].map(k=>[k,extract(profile.fields[k],dirs,stem)]));
      location.valid=!!location.line&&!!location.pole;
    }
    let pole=location.pole;
    if(pole){
      if(profile.pole.padding)pole=pole.replace(/^(#?)(\d+)(.*)$/,(_m,hash,num,tail)=>hash+num.padStart(profile.pole.padding,'0')+tail);
      if(profile.pole.prefix&&!pole.startsWith(profile.pole.prefix))pole=profile.pole.prefix+pole;
    }
    return {...location,pole};
  }
  function values(location,rule,original){return {...location,component:rule?.component||'',description:rule?.description||'',severity:rule?.severity||'',original:String(original||'').replace(/\.[^.]+$/,'')};}
  function validFilename(name){
    if(!name||illegal.test(name)||/[. ]$/.test(name)||/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(name)||name.length>240)throw Error('成果文件名无效、过长或包含 Windows 保留名称');
    return name;
  }
  function format(profile,location,rule,original,preview=false){
    const v=values(location,rule,original);
    const name=profile.template.replace(/\{([^{}]+)\}/g,(_match,key)=>{
      const k=aliases[key];if(!k)throw Error('未知命名字段：{'+key+'}');
      const value=v[k];if(typeof value!=='string'||!value){if(preview)return '[待确认'+names[k]+']';throw Error('请确认'+names[k]+'后再保存');}
      if(!preview&&(illegal.test(value)||/[. ]$/.test(value)))throw Error(names[k]+'包含文件名禁用字符或结尾空格、句点');
      return value;
    })+'.jpg';
    return preview?name:validFilename(name);
  }
  function locationComplete(profile,location){return tokens(profile.template).filter(k=>['line','branch','pole'].includes(k)).every(k=>!!location[k]);}
  function isInfrared(profile,name){const stem=String(name||'').replace(/\.[^.]+$/,'');return profile.infrared==='none'?false:profile.infrared==='marker'?stem.match(/(?:^|_)([TV])(?:_|$)/i)?.[1].toUpperCase()==='T':/T$/.test(stem);}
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
  function formatParts(profile,location,rule,original){
    const v=values(location,rule,original);
    const parts=parseTemplateParts(profile.template).map(part=>{
      if(part.type==='text')return part;
      const val=part.key?v[part.key]:'';
      const missing=!part.key||typeof val!=='string'||!val;
      return {type:'token',key:part.key,label:part.label,value:missing?'[待确认'+part.label+']':val,missing};
    });
    parts.push({type:'ext',value:'.jpg'});
    return parts;
  }
  function formatPoleValue(poleCfg,rawPole){
    let pole=String(rawPole||'');
    if(!pole)return '';
    if(poleCfg&&poleCfg.padding)pole=pole.replace(/^(#?)(\d+)(.*)$/,(_m,hash,num,tail)=>hash+num.padStart(poleCfg.padding,'0')+tail);
    if(poleCfg&&poleCfg.prefix&&!pole.startsWith(poleCfg.prefix))pole=poleCfg.prefix+pole;
    return pole;
  }
  function inspectPath(profile,filePath,rootPath){
    const all=pathParts(filePath,rootPath);
    const fileName=all.length?all.pop():'';
    const stem=fileName.replace(/\.[^.]+$/,'');
    const dirs=all.map((name,i)=>({name,depth:all.length-i}));
    const location=parseLocation(profile,filePath,rootPath);
    const fields={};
    for(const key of ['line','branch','pole']){
      if(profile.inputMode==='legacy'){
        const depth=key==='line'?3:key==='branch'?2:1;
        const raw=dirs.at(-depth)?.name||'';
        fields[key]={source:'directory',depth,raw,extracted:key==='pole'?(core.parseLocation(filePath,rootPath).pole||''):location[key]||'',final:location[key]||''};
      }else{
        const f=profile.fields[key];
        const raw=f.source==='directory'?(dirs.at(-f.depth)?.name||''):f.source==='filename'?stem:f.source==='fixed'?f.value:'';
        const extracted=extract(f,all,stem);
        fields[key]={source:f.source,depth:f.source==='directory'?f.depth:0,raw,extracted,final:key==='pole'?formatPoleValue(profile.pole,extracted):extracted};
      }
    }
    return {dirs,fileName,stem,location,fields};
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
        return {kind:'legacy-mismatch',title:'示例路径不符合「传统三级校验」格式',detail:'传统模式要求固定三级目录「含“线”字 / 主支线 / #杆号」。可直接点击上方文件夹卡片改用自定义映射。',action:'switch-mapped',actionLabel:'改用自定义映射'};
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
    const parts=parseTemplateParts(template);
    const out=[];
    for(let i=0;i<parts.length;i++){
      const p=parts[i];
      if(p.type==='token'&&p.key===keyToRemove){
        if(out.length&&out[out.length-1].type==='text'&&i+1<parts.length&&parts[i+1].type==='text'){
          // Keep the first separator and drop the second after the removed token.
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
    // Collapse any leading/trailing pure separator if orphaned.
    while(out.length&&out[0].type==='text'&&/^[-_\s·.]+$/.test(out[0].value))out.shift();
    while(out.length&&out[out.length-1].type==='text'&&/^[-_\s·.]+$/.test(out[out.length-1].value))out.pop();
    return out.map(p=>p.type==='token'?p.raw:p.value).join('');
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
  return {KEY,VERSION,names,clone,presets,defaults,validateProfile,validateStore,load,tokens,pathParts,parseLocation,format,locationComplete,validFilename,isInfrared,parseTemplateParts,formatParts,inspectPath,diagnose,removeTokenFromTemplate,replaceSeparators};
});
