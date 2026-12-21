// Shared inert Markdown renderer. The caller supplies DOM or static HTML nodes.
export function createMarkdownRenderer({el,link,dirOf,setDir,hasHebrew,textDirection,majorityDirection}) {
  const inlinePattern = /`([^`]+)`|(!?)\[([^\]]*)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|__(.+?)__|\*(\S(?:.*?\S)?)\*|(?<![\w])_(\S(?:.*?\S)?)_(?![\w])/g;
  const inline = (key, text) => {
    const out = [];
    let last = 0;
    for (const m of text.matchAll(inlinePattern)) {
      if (m.index > last) out.push(text.slice(last, m.index));
      last = m.index + m[0].length;
      if (m[1] !== undefined) out.push(el('code', m[1], {dir:'ltr'}));
      else if (m[2] === '!') {
        const alt = m[3] || 'Image';
        out.push(/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(m[4])
          ? el('img', [], {alt, src:m[4]})
          : el('span', alt+' (image available in the original source)', {'data-unembedded-image':''}));
      } else if (m[2] === '') out.push(link(key, inline(key, m[3]), m[4]));
      else if (m[5] !== undefined || m[6] !== undefined) out.push(el('strong', inline(key, m[5] ?? m[6])));
      else out.push(el('em', inline(key, m[7] ?? m[8])));
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  };

  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
  const listItem = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const isBlockStart = (line, next) => /^(#{1,6})\s|^ {0,3}(?:`{3,}|~{3,})|^>|^\s*([-*_])(\s*\1){2,}\s*$/.test(line) || listItem.test(line) ||
    (line.includes('|') && /^\s*\|?\s*:?-{3,}/.test(next || ''));

  const render = (key, text) => {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const nodes = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      let m;
      if ((m = line.match(/^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*$/))) {
        m[2]=m[2].replace(/[ \t]+#+[ \t]*$/,'');
        nodes.push(el('h' + m[1].length, inline(key, m[2]), dirOf(m[2]))); i++;
      } else if ((m=line.match(/^ {0,3}(`{3,}|~{3,})/))) {
        const fence=m[1];
        const code = [];
        for (i++; i < lines.length; i++) {
          const closing=lines[i].match(/^ {0,3}(`{3,}|~{3,})\s*$/);
          if(closing && closing[1][0]===fence[0] && closing[1].length>=fence.length) break;
          code.push(lines[i]);
        }
        i++;
        nodes.push(el('pre', el('code', code.join('\n')), {dir:'ltr'}));
      } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
        nodes.push(el('hr')); i++;
      } else if (line.startsWith('>')) {
        const quote = [];
        for (; i < lines.length && lines[i].startsWith('>'); i++) quote.push(lines[i].replace(/^>\s?/, ''));
        nodes.push(el('blockquote', render(key, quote.join('\n'))));
      } else if (line.includes('|') && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1] || '')) {
        const head = cells(line);
        const rows = [];
        for (i += 2; i < lines.length && lines[i].includes('|') && lines[i].trim(); i++) rows.push(cells(lines[i]));
        // Each cell keeps its own direction; the table's column order follows most of its cells.
        const tableCells = [head, ...rows.map((row) => head.map((_, c) => row[c] ?? ''))].flat();
        const mixedTable = tableCells.some(hasHebrew);
        const tableAttrs = mixedTable ? { dir: majorityDirection(tableCells.filter((cell) => cell.trim()).map(textDirection)) } : {};
        nodes.push(el('div', el('table', [
          el('thead', el('tr', head.map((cell) => el('th', inline(key, cell), { scope: 'col', ...dirOf(cell, mixedTable) })))),
          el('tbody', rows.map((row) => el('tr', head.map((_, c) => el('td', inline(key, row[c] ?? ''), dirOf(row[c] ?? '', mixedTable))))))], tableAttrs), { class: 'table' }));
      } else if (listItem.test(line)) {
        // Nested lists follow indentation; continuation lines join the open item.
        const stack = [], itemText = new Map(), lists = [];
        for (; i < lines.length; i++) {
          const item = lines[i].match(listItem);
          if (!item) {
            if (!lines[i].trim() || !/^\s/.test(lines[i]) || !stack.length) break;
            stack.at(-1).item.append(' ', ...inline(key, lines[i].trim()));
            itemText.set(stack.at(-1).item, itemText.get(stack.at(-1).item) + ' ' + lines[i].trim());
            continue;
          }
          const indent = item[1].replace(/\t/g, '    ').length;
          while (stack.length && indent < stack.at(-1).indent) stack.pop();
          const ordered = /\d/.test(item[2]);
          if (!stack.length || indent > stack.at(-1).indent) {
            const list = el(ordered ? 'ol' : 'ul');
            if (ordered && parseInt(item[2], 10) !== 1) list.setAttribute('start', String(parseInt(item[2], 10)));
            (stack.length ? stack.at(-1).item : null)?.append(list);
            if (!stack.length) nodes.push(list);
            stack.push({ indent, list, item: null, items: [] });
            lists.push(stack.at(-1));
          }
          const entry = el('li', inline(key, item[3]));
          itemText.set(entry, item[3]);
          stack.at(-1).list.append(entry);
          stack.at(-1).item = entry;
          stack.at(-1).items.push(entry);
        }
        // Each item keeps its own direction; a list's bullet side follows most of its items.
        const mixedList = [...itemText.values()].some(hasHebrew);
        for (const [entry, text] of itemText) setDir(entry, text, mixedList);
        if (mixedList) for (const {list, items} of lists) list.setAttribute('dir', majorityDirection(items.map((entry) => textDirection(itemText.get(entry)))));
      } else {
        const para = [];
        for (; i < lines.length && lines[i].trim() && !(para.length && isBlockStart(lines[i], lines[i + 1])); i++) para.push(lines[i].trim());
        nodes.push(el('p', inline(key, para.join(' ')), dirOf(para.join(' '))));
      }
    }
    return nodes;
  };

  return {render,inline};
}
