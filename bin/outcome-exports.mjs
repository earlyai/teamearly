// Legacy reports explicitly listed beside the outcome, not registered as approved renditions.
export function legacyOutcomeFile(markdown,revisionId,format) {
  if(!/^v\d+$/.test(revisionId) || !['pdf','html'].includes(format)) return undefined;
  const names=markdown.split(/\r?\n/).flatMap(line=>
    line.match(/^\s*(?:Files|קבצים):\s*(.+)$/i)?.[1].split(',').map(name=>name.trim()) || []);
  const matches=[...new Set(names.filter(name=>/^[A-Za-z0-9][\w.-]*$/.test(name) &&
    name.toLowerCase().endsWith('-'+revisionId+'.'+format)))];
  return matches.length===1 ? matches[0] : undefined;
}

// The offline drawer can show relative report images without reading outside the outcome.
export function embedLegacyReportImages(html, dir, data) {
  const types={png:'png',jpg:'jpeg',jpeg:'jpeg',webp:'webp',gif:'gif',svg:'svg+xml'};
  const cache=new Map();
  let budget=2_000_000;
  return html.replace(/<img\b[^>]*>/gi, tag=>tag.replace(/(\s+src\s*=\s*)(["'])(.*?)\2/i,(match,prefix,quote,source)=>{
    const parts=source.replace(/^\.\//,'').split('/');
    const extension=parts.at(-1).split('.').at(-1).toLowerCase();
    if(!Object.hasOwn(types,extension) || !parts.slice(0,-1).every(p=>/^[A-Za-z0-9][\w-]*$/.test(p)) ||
      !/^[A-Za-z0-9][\w.-]*$/.test(parts.at(-1)))return match;
    const filename=[...dir,...parts];
    if(!cache.has(source)){
      let bytes;
      try { if(data.isFile(filename)) bytes=data.read(filename,false,null); }
      catch { /* An unavailable supporting image must not prevent opening the report. */ }
      const size=bytes?.length ?? 0;
      if(size && size<=512_000 && size<=budget){
        budget-=size;
        cache.set(source,'data:image/'+types[extension]+';base64,'+bytes.toString('base64'));
      } else cache.set(source,undefined);
    }
    return cache.get(source) ? prefix+quote+cache.get(source)+quote : match;
  }));
}

// These two functions are embedded in the static dashboard and run in the browser.
export function outcomeExports({controls,status,openWindow,renderMarkdown,makePdf}) {
  const escape = value => String(value).replace(/[&<>"']/g, char =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
  const styles = 'body{margin:0;color:#272a2f;font:16px/1.55 system-ui,sans-serif}header{padding:16px 24px;border-bottom:1px solid #ddd}'+
    'header h1{font-size:1.3rem;margin:0}header p{margin:4px 0 0}main{max-width:880px;margin:auto;padding:24px;overflow-wrap:anywhere}'+
    'img{max-width:100%;height:auto}pre{white-space:pre-wrap}table{border-collapse:collapse;width:100%}th,td{padding:6px;border:1px solid #ccc;text-align:left}'+
    'iframe{display:block;box-sizing:border-box;width:100%;height:calc(100vh - 90px);border:0}';
  const lockedDown = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-src data:; form-action 'none'";
  let showSequence = 0;

  return function show(item,markdown,trustedHtml) {
    const sequence = ++showSequence;
    status.textContent = '';
    controls.replaceChildren();
    controls.hidden = !item;
    if (!item) return;
    const scope = item.status || (item.approved ? 'Approved' : 'Internal draft');
    const revision = item.id + ' · ' + scope;
    function setStatus(message) {
      if (sequence === showSequence) status.textContent = message;
    }
    function markdownBody() {
      const main = document.createElement('main');
      const text = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\s*(?:\r?\n|$)/,'')
        .replace(/^<!-- early-teams-rendition:.*-->[^\S\n]*$/gm,'');
      main.append(...renderMarkdown(item.key,text));
      return main;
    }
    function prepareOffline(content) {
      let unavailable=Boolean(content.querySelector('[data-unembedded-image]'));
      for (const node of content.querySelectorAll('base,meta[http-equiv],link,script,object,embed,iframe')) {
        if (!node.matches('script,base,meta[http-equiv]')) unavailable=true;
        node.remove();
      }
      for (const anchor of content.querySelectorAll('a[href]')) {
        const href=anchor.getAttribute('href').trim();
        if (href.startsWith('#') || /^(?:https?:|mailto:)/i.test(href)) continue;
        anchor.removeAttribute('href');
        anchor.append(' (open from the dashboard: '+href+')');
        unavailable=true;
      }
      for (const image of content.querySelectorAll('img')) {
        image.removeAttribute('srcset');
        const src=image.getAttribute('src') || '';
        if (/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(src)) continue;
        const message=document.createElement('span');
        message.textContent=(image.getAttribute('alt') || 'Image')+' (not embedded in this export)';
        image.replaceWith(message);
        unavailable=true;
      }
      return unavailable;
    }
    function htmlFile() {
      let content;
      let unavailable;
      if (trustedHtml === undefined) {
        const main=markdownBody();
        unavailable=prepareOffline(main);
        content=main.outerHTML;
      } else {
        const template=document.createElement('template');
        template.innerHTML=trustedHtml;
        unavailable=prepareOffline(template.content) || /url\s*\(/i.test(trustedHtml);
        const rendition='<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+
          escape(lockedDown)+'"></head><body>'+template.innerHTML+'</body></html>';
        content='<iframe sandbox="" referrerpolicy="no-referrer" title="'+(item.verifiedHtml || !item.originalHtml?'Registered rendition':'Saved HTML report')+'" srcdoc="'+escape(rendition)+'"></iframe>';
      }
      const heading='<header><h1>'+escape(item.title)+'</h1><p>'+escape(revision)+'</p>'+
        (unavailable?'<p>Some supporting links or assets need the original dashboard. Open this revision there to access them.</p>':'')+'</header>';
      return new Blob(['<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">'+
        '<meta http-equiv="Content-Security-Policy" content="'+escape(lockedDown)+'"><title>'+
        escape(item.title+' · '+item.id)+'</title><style>'+styles+'</style></head><body>'+heading+content+'</body></html>'],
        {type:'text/html;charset=utf-8'});
    }
    function registeredPdf() {
      if (!item.pdf) return null;
      try {
        const bytes = atob(item.pdf);
        if (!bytes.startsWith('%PDF-') || !/%%EOF\s*$/.test(bytes.slice(-1024))) return null;
        return new Blob([Uint8Array.from(bytes,char=>char.charCodeAt(0))],{type:'application/pdf'});
      } catch { return null; }
    }
    async function open(format) {
      let tab;
      try {
        // Reserve the tab in the click handler so asynchronous PDF work cannot block it.
        tab = openWindow();
        if (!tab) {
          setStatus('The browser blocked the new tab. Allow popups and try again.');
          return;
        }
        tab.opener = null;
        let file;
        if (format === 'raw') file = new Blob([markdown],{type:'text/plain;charset=utf-8'});
        else if (format === 'html') file = htmlFile();
        else {
          file = registeredPdf();
          if (!file) {
            setStatus('Generating PDF…');
            if (tab.document?.body) tab.document.body.textContent = 'Generating PDF…';
            // Give the browser a chance to paint the status before laying out pages.
            await new Promise(resolve=>setTimeout(resolve,0));
            if (tab.closed) { setStatus('The new tab closed. Select Open PDF to try again.'); return; }
            const template = document.createElement('template');
            if (trustedHtml !== undefined) template.innerHTML = trustedHtml;
            const content = trustedHtml === undefined ? markdownBody() : template.content;
            const markdownImages=trustedHtml===undefined && /!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])?/.test(markdown);
            const visualContent=content.querySelector('img,svg,picture,canvas,video,iframe,object,embed,math,style,[style],link[rel~=stylesheet]');
            if (markdownImages || visualContent) {
              tab.close();
              setStatus('This revision contains visuals the PDF generator can’t reproduce. Open HTML to see them, or register a PDF for this revision.');
              return;
            }
            file = makePdf(content,item.title,revision);
          }
        }
        if (tab.closed) { setStatus('The new tab closed. Try opening the file again.'); return; }
        const url = URL.createObjectURL(file);
        try { tab.location.replace(url); }
        catch (error) { URL.revokeObjectURL(url); throw error; }
        setTimeout(()=>URL.revokeObjectURL(url),300000);
        setStatus('');
      } catch {
        tab?.close();
        setStatus('Could not open '+(format === 'raw' ? 'the Markdown' : format.toUpperCase())+'. Try again.');
      }
    }
    for (const [format,label] of [['raw','Open raw .md'],['pdf',item.pdf?'Open PDF':'Generate PDF'],['html',trustedHtml===undefined?'Open HTML preview':'Open HTML']]) {
      if(format==='pdf' && !item.pdf && item.originalPdf &&
          /^outputs(?:\/[A-Za-z0-9][\w-]*){3}\/[A-Za-z0-9][\w.-]*\.pdf$/i.test(item.originalPdf)) {
        const link=document.createElement('a');
        link.href='../'+item.originalPdf.split('/').map(encodeURIComponent).join('/');
        link.target='_blank';
        link.rel='noopener noreferrer';
        link.title='Saved alongside this revision; not registered as an approved rendition';
        link.textContent='Open original PDF';
        controls.append(link);
        continue;
      }
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      button.addEventListener('click',()=>open(format));
      controls.append(button);
    }
  };
}

export function buildOutcomePdf(content,title,revision,measureRuns) {
  // Canvas page images preserve Unicode and local font shaping without a font bundle.
  // A positioned Unicode text layer makes the page image searchable and selectable.
  const width=612,height=792,margin=44,bottom=744,lineHeight=16;
  const canvas=document.createElement('canvas');
  canvas.width=width*2;
  canvas.height=height*2;
  const context=canvas.getContext('2d');
  if (!context) throw new Error('PDF canvas unavailable');
  context.scale(2,2);
  context.textBaseline='top';
  context.direction='ltr';
  const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'});
  const probe=measureRuns ? null : document.createElement('span');
  if(probe){
    probe.style.cssText='position:fixed;top:-10000px;left:0;white-space:pre;direction:ltr;visibility:hidden;pointer-events:none';
    probe.setAttribute('aria-hidden','true');
    document.body.append(probe);
  }
  function positions(text,maxWidth) {
    const segments=[...segmenter.segment(text)];
    if(measureRuns)return measureRuns(text,segments,context.font,maxWidth);
    probe.style.font=context.font;
    probe.textContent=text;
    const bounds=probe.getBoundingClientRect();
    const factor=Math.min(context.measureText(text).width,maxWidth)/Math.max(1,bounds.width);
    const range=document.createRange();
    return segments.map(({index,segment})=>{
      range.setStart(probe.firstChild,index);
      range.setEnd(probe.firstChild,index+segment.length);
      const box=range.getBoundingClientRect();
      return {text:segment,x:(box.left-bounds.left)*factor,width:box.width*factor};
    });
  }
  const pages=[];
  let textLayer=[];
  const headerRevision=revision.split(' · ').slice(0,2).join(' · ');
  let y;
  function font(size=11,weight=400) {
    context.font=weight+' '+size+'px system-ui, sans-serif';
  }
  function wrap(text,maxWidth) {
    const lines=[];
    for (const paragraph of String(text).split(/\r?\n/)) {
      let line='';
      for (const word of paragraph.trim().split(/\s+/)) {
        const joined=line?line+' '+word:word;
        if (context.measureText(joined).width<=maxWidth) { line=joined; continue; }
        if (line) { lines.push(line); line=''; }
        if (context.measureText(word).width<=maxWidth) { line=word; continue; }
        for (const char of word) {
          if (line && context.measureText(line+char).width>maxWidth) { lines.push(line); line=''; }
          line+=char;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  function line(text,x,top,maxWidth) {
    context.fillStyle='#272a2f';
    context.fillText(text,x,top,maxWidth);
    if(text.trim())textLayer.push({text,x,top,size:Number.parseFloat(context.font.match(/([\d.]+)px/)?.[1] ?? 11),
      glyphs:positions(text,maxWidth)});
  }
  function startPage() {
    context.fillStyle='#fff';
    context.fillRect(0,0,width,height);
    font(12,650);
    line(title,margin,29,width-margin*2);
    font(9);
    line(headerRevision,margin,47,width-margin*2);
    line(String(pages.length+1),width-margin-20,764,20);
    context.fillStyle='#c8cdd8';
    context.fillRect(margin,64,width-margin*2,1);
    y=77;
  }
  function finishPage() {
    const jpeg=canvas.toDataURL('image/jpeg',0.93).split(',')[1];
    if (!jpeg) throw new Error('PDF canvas export failed');
    pages.push({image:Uint8Array.from(atob(jpeg),char=>char.charCodeAt(0)),textLayer});
    textLayer=[];
  }
  function pageBreak() { finishPage(); startPage(); }
  function paragraph(text,size=11,weight=400,indent=0,space=8) {
    const maxWidth=width-margin*2-indent;
    font(size,weight);
    for (const part of wrap(text,maxWidth)) {
      if (y+size+5>bottom) { pageBreak(); font(size,weight); }
      line(part,margin+indent,y,maxWidth);
      y+=size+5;
    }
    y+=space;
  }
  function table(rows) {
    const columns=Math.max(0,...rows.map(row=>row.cells.length));
    if (!columns) return;
    // Very wide tables remain readable as labeled rows.
    if (columns>9) {
      const headings=Array.from(rows[0].cells,cell=>cell.textContent);
      const hasHeader=rows[0].querySelector('th')!==null;
      for (const row of hasHeader?rows.slice(1):rows) {
        Array.from(row.cells).forEach((cell,index)=>paragraph(
          (hasHeader?headings[index]+': ':'')+cell.textContent,10,400,0,2));
        y+=8;
      }
      return;
    }
    const cellWidth=(width-margin*2)/columns;
    for (const row of rows) {
      const header=row.querySelector('th')!==null;
      const weight=header?650:400;
      font(10,weight);
      const cells=Array.from({length:columns},(_,i)=>wrap(row.cells[i]?.textContent || '',cellWidth-10));
      const length=Math.max(...cells.map(cell=>cell.length));
      for (let offset=0;offset<length;) {
        const capacity=Math.floor((bottom-y-8)/lineHeight);
        if (capacity<1 || (offset===0 && length>capacity && length<=4)) { pageBreak(); font(10,weight); continue; }
        const count=Math.min(capacity,length-offset);
        const rowHeight=count*lineHeight+8;
        for (let column=0;column<columns;column++) {
          const x=margin+column*cellWidth;
          if (header) { context.fillStyle='#eef0f5'; context.fillRect(x,y,cellWidth,rowHeight); }
          context.strokeStyle='#c8cdd8';
          context.strokeRect(x,y,cellWidth,rowHeight);
          for (let i=0;i<count;i++) line(cells[column][offset+i] || '',x+5,y+4+i*lineHeight,cellWidth-10);
        }
        y+=rowHeight;
        offset+=count;
      }
    }
    y+=10;
  }
  const excluded=new Set(['SCRIPT','STYLE','HEAD','TITLE','NOSCRIPT','SVG','TEMPLATE','IFRAME','OBJECT','FORM','BUTTON']);
  const inlineTags=new Set(['A','ABBR','B','BR','CODE','EM','I','IMG','MARK','S','SMALL','SPAN','STRONG','SUB','SUP','TIME','U']);
  function textOf(node) {
    if (node.nodeType===3) return node.textContent;
    if (excluded.has(node.tagName) || node.hidden) return '';
    if (node.tagName==='IMG') return node.getAttribute('alt') || '';
    if (node.tagName==='BR') return '\n';
    return Array.from(node.childNodes,textOf).join('');
  }
  function blocks(parent,depth=0) {
    let inline='';
    const flush=()=>{if(inline.trim())paragraph(inline.trim());inline='';};
    for (const node of parent.childNodes) {
      if (node.nodeType===3 || inlineTags.has(node.tagName)) { inline+=textOf(node); continue; }
      if (node.nodeType!==1 || excluded.has(node.tagName) || node.hidden) continue;
      flush();
      const tag=node.tagName;
      if (tag==='TABLE') table(Array.from(node.querySelectorAll('tr')));
      else if (/^H[1-6]$/.test(tag)) paragraph(textOf(node),tag==='H1'?18:14,650);
      else if (tag==='P' || tag==='BLOCKQUOTE') paragraph(textOf(node),11,400,tag==='BLOCKQUOTE'?12:0);
      else if (tag==='PRE') paragraph(textOf(node),10);
      else if (tag==='UL' || tag==='OL') {
        let number=Number(node.getAttribute('start') || 1);
        for (const item of node.children) {
          if (item.tagName!=='LI')continue;
          const children=Array.from(item.childNodes);
          const text=children.filter(child=>!['UL','OL'].includes(child.tagName)).map(textOf).join('');
          const marker=tag==='OL'?String(number++)+'. ':'• ';
          paragraph(marker+text.trim(),11,400,Math.min(5,depth)*12,3);
          for (const child of children.filter(child=>['UL','OL'].includes(child.tagName)))
            blocks({childNodes:[child]},depth+1);
        }
        y+=5;
      } else blocks(node,depth);
    }
    flush();
  }
  try {
    startPage();
    if (headerRevision!==revision) paragraph(revision,10);
    blocks(content);
    finishPage();
  } finally { probe?.remove(); }

  const encoder=new TextEncoder();
  const parts=[];
  const offsets=[0];
  let size=0;
  function add(value) {
    const bytes=typeof value==='string'?encoder.encode(value):value;
    parts.push(bytes);
    size+=bytes.byteLength;
  }
  function object(id,body) {
    offsets[id]=size;
    add(id+' 0 obj\n');
    body();
    add('\nendobj\n');
  }
  add('%PDF-1.4\n');
  add(Uint8Array.of(37,226,227,207,211,10));
  object(1,()=>add('<< /Type /Catalog /Pages 2 0 R >>'));
  object(2,()=>add('<< /Type /Pages /Count '+pages.length+' /Kids ['+
    pages.map((_,i)=>(4+i*3)+' 0 R').join(' ')+'] >>'));
  const utf16 = text => text.split('').map(char=>char.charCodeAt(0).toString(16).padStart(4,'0')).join('');
  object(3,()=>add('<< /Title <FEFF'+utf16(title+' · '+revision)+'> >>'));
  const glyphMap=new Map();
  const fonts=[];
  const blankGlyph=4+pages.length*3;
  for(const page of pages) for(const run of page.textLayer) for(const glyph of run.glyphs){
    if(glyphMap.has(glyph.text))continue;
    if(!fonts.length || fonts.at(-1).length===254)fonts.push([]);
    const font=fonts.at(-1);
    font.push(glyph.text);
    glyphMap.set(glyph.text,{font:fonts.length-1,code:font.length});
  }
  const fontId=index=>blankGlyph+1+index*2;
  const byte=code=>code.toString(16).padStart(2,'0');
  const coord=value=>Number(value.toFixed(3));
  pages.forEach(({image,textLayer},index)=>{
    const page=4+index*3;
    const resources=fonts.map((_,i)=>'/U'+i+' '+fontId(i)+' 0 R').join(' ');
    object(page,()=>add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+
      '] /Resources << /XObject << /PageImage '+(page+1)+' 0 R >> /Font << '+resources+
      ' >> >> /Contents '+(page+2)+' 0 R >>'));
    object(page+1,()=>{
      add('<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+image.length+' >>\nstream\n');
      add(image);
      add('\nendstream');
    });
    let draw='q '+width+' 0 0 '+height+' 0 0 cm /PageImage Do Q\n';
    for(const run of textLayer){
      draw+='/Span << /ActualText <FEFF'+utf16(run.text)+'> >> BDC BT 3 Tr\n';
      let selected=-1;
      for(const glyph of run.glyphs){
        const {font,code}=glyphMap.get(glyph.text);
        if(selected!==font){draw+='/U'+font+' 1 Tf\n';selected=font;}
        draw+=coord(Math.max(.01,glyph.width))+' 0 0 '+coord(run.size)+' '+coord(run.x+glyph.x)+' '+
          coord(height-run.top-run.size*.82)+' Tm <'+byte(code)+'> Tj\n';
      }
      draw+='ET EMC\n';
    }
    object(page+2,()=>add('<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream'));
  });
  const glyphStream='1000 0 d0\n';
  object(blankGlyph,()=>add('<< /Length '+glyphStream.length+' >>\nstream\n'+glyphStream+'endstream'));
  fonts.forEach((glyphs,index)=>{
    const names=glyphs.map((_,i)=>'/g'+(i+1));
    object(fontId(index),()=>add('<< /Type /Font /Subtype /Type3 /FontBBox [0 -200 1000 900] '+
      '/FontMatrix [.001 0 0 .001 0 0] /FirstChar 1 /LastChar '+glyphs.length+
      ' /Widths ['+glyphs.map(()=>1000).join(' ')+'] /Encoding << /Type /Encoding /Differences [1 '+names.join(' ')+'] >>'+
      ' /CharProcs << '+names.map(name=>name+' '+blankGlyph+' 0 R').join(' ')+' >> /Resources << >>'+
      ' /ToUnicode '+(fontId(index)+1)+' 0 R >>'));
    let cmap='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n'+
      '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n'+
      '/CMapName /OutcomeUnicode def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n';
    for(let start=0;start<glyphs.length;start+=100){
      const batch=glyphs.slice(start,start+100);
      cmap+=batch.length+' beginbfchar\n'+batch.map((glyph,i)=>'<'+byte(start+i+1)+'> <'+utf16(glyph)+'>').join('\n')+
        '\nendbfchar\n';
    }
    cmap+='endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n';
    object(fontId(index)+1,()=>add('<< /Length '+cmap.length+' >>\nstream\n'+cmap+'endstream'));
  });
  const xref=size;
  add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for (const offset of offsets.slice(1)) add(String(offset).padStart(10,'0')+' 00000 n \n');
  add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R /Info 3 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'});
}
