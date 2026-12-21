import {createMarkdownRenderer} from './markdown-renderer.mjs';
import {hasHebrew,textDirection,majorityDirection} from './text-direction.mjs';

const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const el=(tag,children,attrs={})=>({tag,attrs:{...attrs},children:[].concat(children??[]),
  append(...items){this.children.push(...items);},setAttribute(key,value){this.attrs[key]=value;},removeAttribute(key){delete this.attrs[key];}});
const serialize=node=>typeof node!=='object' ? escape(node) : '<'+node.tag+Object.entries(node.attrs).map(([key,value])=>' '+key+'="'+escape(value)+'"').join('')+'>'+
  (['img','hr','br'].includes(node.tag)?'':node.children.map(serialize).join('')+'</'+node.tag+'>');
const dirOf=(text,explicit)=>!explicit&&!hasHebrew(text)?{}:textDirection(text)==='rtl'?{dir:'rtl',lang:'he'}:{dir:'ltr'};
const setDir=(node,text,explicit)=>{Object.assign(node.attrs,dirOf(text,explicit));return node;};
const link=(_key,text,target)=>{
  if(/^(https?:|mailto:)/i.test(target))return el('a',text,{href:target,rel:'noopener noreferrer'});
  // Preview files live one level below their source. Do not enable arbitrary schemes.
  if(!target.startsWith('/')&&!target.startsWith('\\')&&!/^[a-z][a-z0-9+.-]*:/i.test(target))return el('a',text,{href:target.startsWith('#')?target:'../'+target});
  return el('span',text);
};
const {render}=createMarkdownRenderer({el,link,dirOf,setDir,hasHebrew,textDirection,majorityDirection});

export function markdownPreview(content,title){
  const text=content.replace(/^---\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/,'').replace(/^<!-- early-teams-rendition:.*-->[^\S\n]*$/gm,'');
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">'+
    '<title>'+escape(title)+'</title><style>'+styles+'</style></head><body><main>'+render('',text).map(serialize).join('')+'</main></body></html>';
}
const styles=`
body{margin:0;background:#fff;color:#272a2f;font:16px/1.65 system-ui,sans-serif}
main{max-width:76ch;margin:auto;padding:24px;overflow-wrap:anywhere}
h1,h2,h3,h4,h5,h6{line-height:1.3;margin:1.4em 0 .5em}main>:first-child{margin-top:0}
h1{font-size:1.8rem}h2{font-size:1.35rem;border-bottom:1px solid #dfe3ee;padding-bottom:.35em}
p,ul,ol,pre,blockquote,table{margin:0 0 1em}ul,ol{padding-inline-start:1.5em}li{margin:.25em 0}li>ul,li>ol{margin:.25em 0}
a{color:#7457e7}code{font:.9em ui-monospace,monospace;background:#f5f3fa;padding:1px 4px;border-radius:3px}
pre{overflow:auto;background:#f6f7f9;padding:12px}pre code{padding:0;background:none}
blockquote{margin-inline-start:0;border-inline-start:3px solid #7457e7;padding-inline-start:14px}
.table{overflow:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid #dfe3ee;text-align:start;padding:8px}th{background:#f6f7f9}
img{max-width:100%}hr{border:0;border-top:1px solid #dfe3ee}
`;
