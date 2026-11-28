import { balanceCodeFences, cleanMarkdown, stripEmojis } from './ingest-courses.mjs';

const BAN_WORDS_RE = /\b(placeholder|lorem|ipsum|tbd)\b/gi;

export function sanitizeEducationalProse(text) {
  return stripEmojis(String(text || ''))
    .replace(/\r\n/g, '\n')
    .replace(/\bplaceholder\b/gi, 'template slot')
    .replace(/\b(tbd|lorem|ipsum)\b/gi, 'sample')
    .replace(BAN_WORDS_RE, 'sample')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function convertInlineRst(line, extLinksMap = null) {
  let s = String(line || '')
    .replace(/``([^`]+)``/g, '`$1`')
    .replace(
      /:(?:(?:py|c):)?(?:func|meth|class|mod|data|const|exc|attr|keyword|file|envvar|command|option|program|samp|literal|dfn|term|kbd|opcode|code):`[!~]?([^`<]+?)(?:\s*<[^>]+>)?`/g,
      '`$1`'
    )
    .replace(/:abbr:`([^`<]+)`/g, '$1')
    .replace(/:(?:ref|doc):`([^`<]+?)\s*(?:<[^>]+>)?`/g, '**$1**')
    .replace(/:(?:pep|rfc):`(\d+)`/gi, (_, num, offset, str) => {
      const prefix = str.slice(Math.max(0, offset - 5), offset).toLowerCase().includes('rfc') ? 'RFC' : 'PEP';
      return `${prefix} ${num}`;
    })
    .replace(/:(?:issue|gh):`(\d+)`/gi, 'Issue #$1')
    .replace(/`([^`<]+?)\s*<(https?:\/\/[^>]+)>`__?/g, '[$1]($2)')
    .replace(/`([^`<]+?)`__?/g, (_, label) => {
      const url = extLinksMap ? extLinksMap.get(label.trim().toLowerCase()) : null;
      return url ? `[${label}](${url})` : label;
    });
  return s;
}

/**
 * Converts CPython Sphinx reStructuredText tutorial (.rst) into clean GitHub-flavored Markdown.
 */
export function parseRstToMarkdown(rstRaw, headingFilterRegex = null) {
  const joinedRst = String(rstRaw || '')
    .replace(/\r\n/g, '\n')
    .replace(/`([^`\n]{1,140})\n[ \t]*(<https?:\/\/[^>]+>`__?)/g, (_, label, target) => `\`${label.trim()} ${target}`);
  const lines = joinedRst.split('\n');
  const extLinksMap = new Map();
  for (const raw of lines) {
    const extMatch = raw.match(/^\.\.\s+_([^:\n]+):\s+(https?:\/\/\S+)\s*$/);
    if (extMatch) {
      extLinksMap.set(extMatch[1].trim().toLowerCase(), extMatch[2].trim());
    }
  }

  const out = [];
  let i = 0;
  let inCodeBlock = false;
  let codeIndent = 0;
  let inSkippedDirective = false;
  let skipIndent = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip Sphinx anchor labels & external hyperlink target definitions
    if (/^\s*\.\.\s+_[a-zA-Z0-9_.-]+:\s*$/.test(line) || /^\s*\.\.\s+_[^:\n]+:\s+https?:\/\/\S+\s*$/.test(line)) {
      i++;
      continue;
    }

    // Handle active code block indentation
    if (inCodeBlock) {
      if (line.trim() === '') {
        out.push('');
        i++;
        continue;
      }
      const indent = line.search(/\S/);
      if (indent >= codeIndent) {
        out.push(line.slice(codeIndent));
        i++;
        continue;
      } else {
        out.push('```');
        out.push('');
        inCodeBlock = false;
      }
    }

    // Handle skipped directives or comment blocks
    if (inSkippedDirective) {
      if (line.trim() === '' || line.search(/\S/) > skipIndent) {
        i++;
        continue;
      }
      inSkippedDirective = false;
    }

    // Directives: .. code-block:: lang, .. doctest::, .. method::, .. note::, .. index::
    const dirMatch = line.match(/^(\s*)\.\.\s+([a-zA-Z0-9_:-]+)::(.*)$/);
    if (dirMatch) {
      const indent = dirMatch[1].length;
      const name = dirMatch[2].toLowerCase();
      const arg = dirMatch[3].trim();

      if (
        name === 'code-block' ||
        name === 'sourcecode' ||
        name === 'doctest' ||
        name === 'testcode' ||
        name === 'testoutput' ||
        name === 'parsed-literal'
      ) {
        const lang = name === 'testoutput' || name === 'parsed-literal' ? 'text' : arg === 'python3' || !arg ? 'python' : arg;
        i++;
        while (i < lines.length && (lines[i].trim() === '' || /^\s*:[\w-]+:/.test(lines[i]))) {
          i++;
        }
        if (i < lines.length && lines[i].search(/\S/) > indent) {
          codeIndent = lines[i].search(/\S/);
          inCodeBlock = true;
          out.push(`\`\`\`${lang}`);
        }
        continue;
      }

      if (
        name === 'method' ||
        name === 'function' ||
        name === 'class' ||
        name === 'classmethod' ||
        name === 'staticmethod' ||
        name === 'decorator' ||
        name === 'awaitablefunction' ||
        name === 'awaitablemethod' ||
        name === 'property' ||
        name === 'data' ||
        name === 'attribute' ||
        name === 'exception' ||
        name === 'option' ||
        name === 'program' ||
        name === 'c:function' ||
        name === 'c:macro'
      ) {
        i++;
        while (i < lines.length && /^\s*:[\w-]+:/.test(lines[i])) {
          i++;
        }
        out.push(`\n#### \`${arg}\`\n`);
        continue;
      }

      if (name === 'testcode' || name === 'doctest' || name === 'code') {
        i++;
        while (i < lines.length && (/^\s*:[\w-]+:/.test(lines[i]) || lines[i].trim() === '')) {
          if (lines[i].trim() === '') {
            i++;
            break;
          }
          i++;
        }
        if (i < lines.length && lines[i].search(/\S/) > indent) {
          codeIndent = lines[i].search(/\S/);
          inCodeBlock = true;
          out.push('```python');
        }
        continue;
      }

      if (name === 'rubric' || name === 'topic') {
        out.push(`\n### ${convertInlineRst(arg, extLinksMap)}\n`);
        i++;
        continue;
      }

      if (name === 'only') {
        i++;
        continue;
      }

      if (
        name === 'note' ||
        name === 'warning' ||
        name === 'tip' ||
        name === 'caution' ||
        name === 'important' ||
        name === 'attention' ||
        name === 'hint' ||
        name === 'seealso' ||
        name === 'versionadded' ||
        name === 'versionchanged' ||
        name === 'deprecated' ||
        name === 'impl-detail' ||
        name === 'versionremoved'
      ) {
        const label = name === 'impl-detail' ? 'CPYTHON IMPLEMENTATION NOTE' : name.toUpperCase();
        out.push(arg ? `> **${label}**: ${convertInlineRst(arg, extLinksMap)}` : `> **${label}**:`);
        i++;
        continue;
      }

      // Skip index, toctree, highlight, meta, tabularcolumns, or unhandled Sphinx directives
      inSkippedDirective = true;
      skipIndent = indent;
      i++;
      continue;
    }

    // Footnote directives (must run before generic RST comment skip)
    if (/^\s*\.\.\s+\[#[^\]]*\]/.test(line)) {
      const fnBody = line.trim().replace(/^\.\.\s+\[#[^\]]*\]\s*/, '');
      out.push(`- ${convertInlineRst(fnBody, extLinksMap)}`);
      i++;
      continue;
    }

    // Generic RST comments (e.g. ".. %", ".. XXX ...", ".. comment")
    if (/^\s*\.\.(?:\s+.*|\s*)$/.test(line)) {
      inSkippedDirective = true;
      skipIndent = Math.max(0, line.search(/\S/));
      i++;
      continue;
    }

    // Sphinx / RST ASCII grid tables (+---+---+\n| col | col |\n+===+===+)
    if (/^\s*\+(?:[-=]+\+)+\s*$/.test(line)) {
      const tableStart = i;
      const borderIndent = Math.max(0, line.search(/\S/));
      let j = i;
      while (j < lines.length) {
        const t = lines[j];
        if (!t.trim()) break;
        const ind = t.search(/\S/);
        if (ind < borderIndent || (!/^\s*\+(?:[-=]+\+)+\s*$/.test(t) && !/^\s*\|.*\|\s*$/.test(t))) {
          break;
        }
        j++;
      }
      if (j - tableStart >= 3 && /^\s*\+(?:[-=]+\+)+\s*$/.test(lines[j - 1])) {
        const groups = [];
        let curGroup = [];
        let headerSplitIdx = -1;
        for (let k = tableStart + 1; k < j - 1; k++) {
          const rowLine = lines[k].trim();
          if (/^\+(?:=+\+)+\s*$/.test(rowLine)) {
            if (curGroup.length > 0) {
              groups.push(curGroup);
              curGroup = [];
            }
            headerSplitIdx = groups.length;
          } else if (/^\+(?:-+\+)+\s*$/.test(rowLine)) {
            if (curGroup.length > 0) {
              groups.push(curGroup);
              curGroup = [];
            }
          } else if (rowLine.startsWith('|') && rowLine.endsWith('|')) {
            const rawCells = rowLine.slice(1, -1).split('|').map((c) => c.trim());
            curGroup.push(rawCells);
          }
        }
        if (curGroup.length > 0) groups.push(curGroup);

        const mergedRows = groups.map((rowLines) => {
          const cols = Math.max(...rowLines.map((r) => r.length));
          const acc = Array.from({ length: cols }, () => []);
          for (const r of rowLines) {
            for (let c = 0; c < cols; c++) {
              if (r[c]) acc[c].push(r[c]);
            }
          }
          return acc.map((parts) =>
            convertInlineRst(parts.join(' ').replace(/\s+/g, ' ').trim(), extLinksMap).replace(/\|/g, '\\|') || ' '
          );
        });

        if (mergedRows.length >= 1) {
          const colCount = Math.max(...mergedRows.map((r) => r.length));
          const pad = (r) => Array.from({ length: colCount }, (_, idx) => r[idx] ?? ' ');
          const hdrCount = headerSplitIdx > 0 ? headerSplitIdx : 1;
          const hdrRow = Array.from({ length: colCount }, (_, c) =>
            mergedRows
              .slice(0, hdrCount)
              .map((r) => (r[c] || '').trim())
              .filter(Boolean)
              .join(' ') || ' '
          );
          const bodyRows = mergedRows.slice(hdrCount);
          out.push('');
          out.push(`| ${pad(hdrRow).join(' | ')} |`);
          out.push(`| ${Array.from({ length: colCount }, () => ':---').join(' | ')} |`);
          for (const r of bodyRows) {
            out.push(`| ${pad(r).join(' | ')} |`);
          }
          out.push('');
          i = j;
          continue;
        }
      }
    }

    // Sphinx / RST simple tables (====  ====\n col1  col2 \n====  ====)
    const simpleRuleTrim = line.trim();
    if (/^={2,}(?:[ \t]+={2,})+$/.test(simpleRuleTrim)) {
      const colSpans = [];
      for (const rm of line.matchAll(/=+/g)) {
        colSpans.push(rm.index);
      }
      const sameRule = (ln) => {
        const t = (ln || '').trim();
        if (!/^={2,}(?:[ \t]+={2,})+$/.test(t)) return false;
        return t.split(/[ \t]+/).length === colSpans.length;
      };
      let firstMatch = -1;
      for (let k = i + 1; k < Math.min(lines.length, i + 100); k++) {
        if (sameRule(lines[k])) {
          firstMatch = k;
          break;
        }
        if (/^\s*\.\.\s/.test(lines[k])) break;
      }
      if (firstMatch > i + 1) {
        let endIdx = firstMatch;
        let midIdx = -1;
        // Look ahead only if line immediately after firstMatch continues rows (3-rule table with explicit header)
        if (
          firstMatch + 1 < lines.length &&
          lines[firstMatch + 1].trim() !== '' &&
          !/^[=\-~^*#+.+]/.test(lines[firstMatch + 1].trim())
        ) {
          for (let k = firstMatch + 2; k < Math.min(lines.length, firstMatch + 100); k++) {
            if (sameRule(lines[k])) {
              midIdx = firstMatch;
              endIdx = k;
              break;
            }
            if (/^\s*\.\.\s/.test(lines[k])) break;
          }
        }
        const extractSimpleRows = (fromIdx, toIdx) => {
          const rows = [];
          for (let k = fromIdx; k < toIdx; k++) {
            const raw = lines[k];
            if (!raw.trim()) continue;
            if (/^[-]{2,}(?:[ \t]+[-]{2,})+$/.test(raw.trim())) continue;
            const cells = colSpans.map((start, idx) => {
              const end = idx + 1 < colSpans.length ? colSpans[idx + 1] : raw.length;
              return raw.slice(start, end).trim();
            });
            if (!cells[0] && rows.length > 0) {
              for (let c = 1; c < cells.length; c++) {
                if (cells[c]) {
                  rows[rows.length - 1][c] = `${rows[rows.length - 1][c]} ${cells[c]}`.trim();
                }
              }
            } else {
              rows.push(cells);
            }
          }
          return rows.map((r) =>
            r.map((cell) => convertInlineRst(cell.replace(/\s+/g, ' ').trim(), extLinksMap).replace(/\|/g, '\\|') || ' ')
          );
        };

        let headerRow = [];
        let bodyRows = [];
        if (midIdx > 0) {
          const hdrs = extractSimpleRows(i + 1, midIdx);
          headerRow = hdrs[0] || colSpans.map((_, idx) => `Column ${idx + 1}`);
          bodyRows = extractSimpleRows(midIdx + 1, endIdx);
        } else {
          bodyRows = extractSimpleRows(i + 1, endIdx);
          headerRow =
            colSpans.length === 2
              ? ['Construct / Item', 'Description']
              : colSpans.map((_, idx) => `Column ${idx + 1}`);
        }
        if (bodyRows.length > 0) {
          out.push('');
          out.push(`| ${headerRow.join(' | ')} |`);
          out.push(`| ${headerRow.map(() => ':---').join(' | ')} |`);
          for (const row of bodyRows) {
            out.push(`| ${row.join(' | ')} |`);
          }
          out.push('');
          i = endIdx + 1;
          continue;
        }
      }
    }

    // Check overline+underline pattern FIRST (e.g. ***\nTitle\n***) so top rule isn't emitted
    const nextLine = lines[i + 1] ?? '';
    const thirdLine = lines[i + 2] ?? '';
    if (
      /^([=\-~^*#+])\1{2,}$/.test(line.trim()) &&
      nextLine.trim().length > 0 &&
      !/^\.\./.test(nextLine.trim()) &&
      /^([=\-~^*#+])\1{2,}$/.test(thirdLine.trim())
    ) {
      const ch = thirdLine.trim()[0];
      const prefix = ch === '*' || ch === '#' ? '#' : ch === '=' ? '##' : '###';
      out.push(`${prefix} ${convertInlineRst(nextLine.trim(), extLinksMap).replace(/\s+---\s+/g, ' — ')}`);
      out.push('');
      i += 3;
      continue;
    }

    // Detect single-underlined RST headings: next line is ==== or ---- or ~~~~ or ****
    if (
      line.trim().length > 0 &&
      !/^\.\./.test(line.trim()) &&
      /^([=\-~^*#+])\1{2,}$/.test(nextLine.trim())
    ) {
      const ch = nextLine.trim()[0];
      const prefix = ch === '*' || ch === '#' ? '#' : ch === '=' ? '##' : '###';
      out.push(`${prefix} ${convertInlineRst(line.trim(), extLinksMap).replace(/\s+---\s+/g, ' — ')}`);
      out.push('');
      i += 2;
      continue;
    }

    // Double-colon code blocks (`foo::` or standalone `::` followed by indented code)
    if (/::\s*$/.test(line) && !line.trim().startsWith('..')) {
      const baseIndent = Math.max(0, line.search(/\S/));
      const trimmed = line.trim();
      if (trimmed !== '::') {
        const cleanedLead = convertInlineRst(line.replace(/\s*::\s*$/, ':'), extLinksMap);
        if (cleanedLead.trim() && cleanedLead.trim() !== ':') {
          out.push(cleanedLead);
        }
      }
      i++;
      while (i < lines.length && lines[i].trim() === '') i++;
      if (i < lines.length && lines[i].search(/\S/) > baseIndent) {
        codeIndent = lines[i].search(/\S/);
        inCodeBlock = true;
        out.push('```python');
      }
      continue;
    }

    out.push(convertInlineRst(line, extLinksMap).replace(/\[#\w*\]_/g, ''));
    i++;
  }

  if (inCodeBlock) {
    out.push('```');
  }

  let md = balanceCodeFences(sanitizeEducationalProse(out.join('\n')));

  // Clean any remaining multi-line or domain-specific Sphinx roles outside fenced code blocks
  md = md
    .split(/(```[\s\S]*?```)/g)
    .map((chunk, idx) => {
      if (idx % 2 === 1) return chunk;
      return chunk.replace(/:([a-z_-]+):`([^`]+)`/g, (_, role, body) => {
        const cleanBody = body.replace(/\s+/g, ' ').trim();
        const label = cleanBody.includes('<') ? cleanBody.replace(/\s*<[^>]*>$/, '').trim() : cleanBody.replace(/^~/, '');
        const text = label || cleanBody;
        if (role === 'ref' || role === 'term' || role === 'dfn' || role === 'doc') {
          return `**${text}**`;
        }
        return `\`${text}\``;
      });
    })
    .join('');

  if (headingFilterRegex) {
    const match = md.match(headingFilterRegex);
    if (match) md = match[0];
  }
  return md;
}

const NAMED_XML_ENTITIES = {
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ldquo: '"',
  rdquo: '"',
  lsquo: "'",
  rsquo: "'",
  mdash: ' — ',
  ndash: '–',
  hellip: '...',
  nbsp: ' ',
  zwsp: '',
  ge: '>=',
  geq: '>=',
  le: '<=',
  leq: '<=',
  ne: '≠',
  asymp: '≈',
  times: '×',
  pm: '±',
  plusmn: '±',
  radic: '√',
  infin: '∞',
  rarr: '→',
  larr: '←',
  harr: '↔',
  sigma: 'σ',
  Sigma: 'Σ',
  mu: 'μ',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  lambda: 'λ',
  theta: 'θ',
  pi: 'π',
  sum: '∑',
  prod: '∏',
  Ropf: 'ℝ',
  Nopf: 'ℕ',
  Zopf: 'ℤ',
  Qopf: 'ℚ',
};

export function decodeXmlEntities(text) {
  return String(text || '')
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(
      /&(lt|gt|quot|apos|ldquo|rdquo|lsquo|rsquo|mdash|ndash|hellip|nbsp|zwsp|geq?|leq?|ne|asymp|times|pm|plusmn|radic|infin|rarr|larr|harr|sigma|Sigma|mu|alpha|beta|gamma|delta|lambda|theta|pi|sum|prod|Ropf|Nopf|Zopf|Qopf);/g,
      (_, name) => NAMED_XML_ENTITIES[name] ?? `&${name};`
    )
    .replace(/&amp;/g, '&');
}

/**
 * Slices and converts one or more `<sect1 id="...">...</sect1>` sections from a PostgreSQL SGML chapter
 * while resolving cross-section `<xref linkend="..." />` labels against the full file's heading table.
 */
export function parseSgmlSect1(sgmlRaw, sect1Ids) {
  const fullIdMap = new Map();
  for (const m of String(sgmlRaw || '').matchAll(/<(sect[1-4]|chapter|table)\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]{0,600}?)<title>([\s\S]*?)<\/title>/gi)) {
    const cleanTitle = decodeXmlEntities(m[4].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (cleanTitle) fullIdMap.set(m[2], cleanTitle);
  }

  const slices = [];
  for (const id of sect1Ids) {
    const re = new RegExp(`<sect1\\b[^>]*\\bid="${id}"[^>]*>[\\s\\S]*?<\\/sect1>`, 'i');
    const match = String(sgmlRaw || '').match(re);
    if (!match) {
      throw new Error(`PostgreSQL SGML section id="${id}" not found in source file.`);
    }
    // Pre-resolve xrefs pointing outside the local slice using full-chapter titles
    const resolvedXml = match[0].replace(/<xref\s+linkend="([^"]+)"\s*\/?>/gi, (raw, targetId) => {
      if (fullIdMap.has(targetId)) {
        return `<emphasis>${fullIdMap.get(targetId)}</emphasis>`;
      }
      return raw;
    });
    slices.push(resolvedXml);
  }
  return parseSgmlToMarkdown(slices.join('\n\n'));
}

const SGML_CODE_TAGS_RE =
  /<(?:command|literal|structname|structfield|type|function|varname|replaceable|filename|token|keycap|envar|systemitem|application|prompt|userinput|computeroutput|parameter|classname)[^>]*>([\s\S]*?)<\/(?:command|literal|structname|structfield|type|function|varname|replaceable|filename|token|keycap|envar|systemitem|application|prompt|userinput|computeroutput|parameter|classname)>/gi;

const PG_SQL_REF_WORDS = new Set([
  'abort', 'access', 'aggregate', 'alter', 'analyze', 'as', 'authorization', 'begin', 'call',
  'cast', 'characteristics', 'checkpoint', 'class', 'close', 'cluster', 'collation', 'comment',
  'commit', 'configuration', 'constraints', 'conversion', 'copy', 'create', 'data', 'database',
  'deallocate', 'declare', 'default', 'delete', 'dictionary', 'discard', 'do', 'domain', 'drop',
  'end', 'event', 'execute', 'explain', 'extension', 'family', 'fetch', 'foreign', 'function',
  'grant', 'group', 'import', 'index', 'insert', 'into', 'label', 'language', 'listen', 'load',
  'lock', 'mapping', 'materialized', 'merge', 'method', 'move', 'notify', 'operator', 'owned',
  'parser', 'policy', 'prepare', 'prepared', 'privileges', 'procedure', 'publication', 'reassign',
  'refresh', 'reindex', 'release', 'reset', 'revoke', 'role', 'rollback', 'routine', 'rule',
  'savepoint', 'schema', 'search', 'security', 'select', 'sequence', 'server', 'session', 'set',
  'show', 'start', 'statistics', 'subscription', 'system', 'table', 'tablespace', 'template',
  'text', 'transaction', 'transform', 'trigger', 'truncate', 'type', 'unlisten', 'update',
  'user', 'vacuum', 'values', 'view', 'wrapper',
]);

function splitConcatenatedSqlCommand(tail) {
  const s = tail.toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return tail.toUpperCase();
  const n = s.length;
  const dp = Array(n + 1).fill(null);
  dp[0] = [];
  for (let i = 0; i < n; i++) {
    if (!dp[i]) continue;
    for (let j = i + 2; j <= n; j++) {
      const w = s.slice(i, j);
      if (PG_SQL_REF_WORDS.has(w)) {
        const cand = [...dp[i], w];
        if (!dp[j] || cand.length < dp[j].length) dp[j] = cand;
      }
    }
  }
  return dp[n] ? dp[n].map((w) => w.toUpperCase()).join(' ') : tail.toUpperCase();
}

function resolveXrefLabel(id, idTitleMap) {
  if (idTitleMap && idTitleMap.has(id)) {
    return idTitleMap.get(id);
  }
  if (/^sql-[a-z]+$/i.test(id)) {
    return splitConcatenatedSqlCommand(id.slice(4));
  }
  return id
    .replace(/^(?:mvcc|ddl|dml|sql|indexes|queries|plpgsql|datatype|func|xact)-/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

function sgmlFragmentToInlineMd(fragment, idTitleMap) {
  let out = String(fragment || '')
    .replace(/<co\b[^>]*\/?>/gi, '')
    .replace(SGML_CODE_TAGS_RE, '`$1`')
    .replace(/<(?:emphasis|firstterm|quote|guilabel)[^>]*>([\s\S]*?)<\/(?:emphasis|firstterm|quote|guilabel)>/gi, '**$1**')
    .replace(/<citation>([\s\S]*?)<\/citation>/gi, '[$1]')
    .replace(/<xref\s+linkend="([^"]+)"\s*\/?>/gi, (_, id) => `**${resolveXrefLabel(id, idTitleMap)}**`)
    .replace(/<link[^>]*>([\s\S]*?)<\/link>/gi, '$1')
    .replace(/<[^>]+>/g, ' ');
  return decodeXmlEntities(out).replace(/\s+/g, ' ').trim();
}

function renderSgmlTableToMarkdown(innerHtml, idTitleMap) {
  const titleMatch = innerHtml.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? sgmlFragmentToInlineMd(titleMatch[1], idTitleMap) : '';

  const parseRows = (sectionXml) => {
    const rows = [];
    const rowMatches = sectionXml.match(/<row[^>]*>[\s\S]*?<\/row>/gi) || [];
    for (const rowXml of rowMatches) {
      const cells = [];
      const entryMatches = rowXml.match(/<entry[^>]*>[\s\S]*?<\/entry>/gi) || [];
      for (const entryXml of entryMatches) {
        const content = entryXml.replace(/^<entry[^>]*>|<\/entry>$/gi, '');
        const cleanCell = sgmlFragmentToInlineMd(content, idTitleMap).replace(/\|/g, '\\|');
        cells.push(cleanCell || ' ');
      }
      if (cells.length > 0) rows.push(cells);
    }
    return rows;
  };

  const theadMatch = innerHtml.match(/<thead[^>]*>([\s\S]*?)<\/thead>/i);
  const tbodyMatch = innerHtml.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);

  let headerRows = theadMatch ? parseRows(theadMatch[1]) : [];
  let bodyRows = tbodyMatch ? parseRows(tbodyMatch[1]) : [];
  if (headerRows.length === 0 && bodyRows.length > 0) {
    headerRows = [bodyRows[0]];
    bodyRows = bodyRows.slice(1);
  }
  if (headerRows.length === 0) return '';

  const header = headerRows[headerRows.length - 1];
  const colCount = Math.max(header.length, ...bodyRows.map((r) => r.length));
  const padRow = (row) => Array.from({ length: colCount }, (_, idx) => row[idx] ?? ' ');

  const mdLines = [];
  if (title) mdLines.push(`#### ${title}`, '');
  mdLines.push(`| ${padRow(header).join(' | ')} |`);
  mdLines.push(`| ${Array.from({ length: colCount }, () => '---').join(' | ')} |`);
  for (const row of bodyRows) {
    mdLines.push(`| ${padRow(row).join(' | ')} |`);
  }
  return `\n\n${mdLines.join('\n')}\n\n`;
}

/**
 * Converts PostgreSQL DocBook SGML manual chapters into crisp Markdown with SQL code fences & GFM tables.
 */
export function parseSgmlToMarkdown(sgmlRaw) {
  let s = String(sgmlRaw || '')
    .replace(/\r\n/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<indexterm[\s\S]*?<\/indexterm>/gi, '');

  const idTitleMap = new Map();
  s.replace(/<(?:chapter|sect1|sect2|sect3|table|figure|example)[^>]*\bid="([^"]+)"[^>]*>\s*<title>([\s\S]*?)<\/title>/gi, (_, id, rawTitle) => {
    const clean = decodeXmlEntities(rawTitle.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (clean) idTitleMap.set(id, clean);
    return _;
  });

  // Preserve programlisting & screen code blocks cleanly first via token placeholders
  const preservedBlocks = [];
  const pushPreserved = (md) => {
    const token = `__CORTEX_SGML_BLOCK_${preservedBlocks.length}__`;
    preservedBlocks.push(md);
    return token;
  };

  s = s.replace(/<(programlisting|screen|synopsis)>([\s\S]*?)<\/\1>/gi, (_, tag, inner) => {
    const strippedInner = inner
      .replace(/<co\b[^>]*\/?>/gi, '')
      .replace(/<\/?[a-zA-Z][a-zA-Z0-9_.:-]*\b[^>]*\/?>/g, '');
    const cleanInner = decodeXmlEntities(strippedInner).trim();
    const lang = tag.toLowerCase() === 'programlisting' ? 'sql' : 'text';
    return pushPreserved(`\n\`\`\`${lang}\n${cleanInner}\n\`\`\`\n`);
  });

  // Preserve DocBook <table> and <informaltable> structures as crisp GFM tables before stripping tags
  s = s.replace(/<(?:table|informaltable)[^>]*>([\s\S]*?)<\/(?:table|informaltable)>/gi, (_, inner) => {
    const tableMd = renderSgmlTableToMarkdown(inner, idTitleMap);
    return tableMd ? pushPreserved(tableMd) : '';
  });

  // Parse <variablelist> and <calloutlist> into clean bullet lists before paragraph flattening
  s = s.replace(/<varlistentry[^>]*>\s*([\s\S]*?)\s*<\/varlistentry>/gi, (_, inner) => {
    const terms = [];
    const stripped = inner.replace(/<term[^>]*>([\s\S]*?)<\/term>/gi, (__, t) => {
      const cleanTerm = sgmlFragmentToInlineMd(t, idTitleMap);
      if (cleanTerm) terms.push(cleanTerm);
      return '';
    });
    const listMatch = stripped.match(/<listitem[^>]*>([\s\S]*?)<\/listitem>/i);
    const body = listMatch ? listMatch[1] : stripped;
    const termLabel = terms.map((t) => `**${t}**`).join(', ');
    return termLabel ? `\n- ${termLabel}: ${body.trim()}\n` : `\n- ${body.trim()}\n`;
  });

  s = s.replace(/<callout\b[^>]*>([\s\S]*?)<\/callout>/gi, (_, inner) => `\n- ${inner.trim()}\n`);

  // Headings & Inline tags
  s = s
    .replace(/<chapter[^>]*>\s*<title>([\s\S]*?)<\/title>/gi, '\n# $1\n\n')
    .replace(/<sect1[^>]*>\s*<title>([\s\S]*?)<\/title>/gi, '\n## $1\n\n')
    .replace(/<sect2[^>]*>\s*<title>([\s\S]*?)<\/title>/gi, '\n### $1\n\n')
    .replace(/<sect3[^>]*>\s*<title>([\s\S]*?)<\/title>/gi, '\n#### $1\n\n')
    .replace(
      /<(note|tip|warning|important|caution)>\s*(?:<title>([\s\S]*?)<\/title>)?([\s\S]*?)<\/\1>/gi,
      (_, kind, title, body) => {
        const cleanBody = sgmlFragmentToInlineMd(body, idTitleMap);
        return `\n> **${(title || kind).toUpperCase()}**: ${cleanBody}\n\n`;
      }
    )
    .replace(/<listitem>\s*<para>([\s\S]*?)<\/para>[\s\S]*?<\/listitem>/gi, '\n- $1\n')
    .replace(SGML_CODE_TAGS_RE, '`$1`')
    .replace(/<(?:emphasis|firstterm|quote|guilabel)[^>]*>([\s\S]*?)<\/(?:emphasis|firstterm|quote|guilabel)>/gi, '**$1**')
    .replace(/<citation>([\s\S]*?)<\/citation>/gi, '[$1]')
    .replace(/<xref\s+linkend="([^"]+)"\s*\/?>/gi, (_, id) => `**${resolveXrefLabel(id, idTitleMap)}**`)
    .replace(/<link[^>]*>([\s\S]*?)<\/link>/gi, '$1')
    .replace(/<para[^>]*>/gi, '\n\n')
    .replace(/<\/para>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  s = decodeXmlEntities(s);
  // Restore preserved tables & code blocks (expand any __CORTEX_SGML_BLOCK_i__ nested inside tables/lists if present)
  for (let pass = 0; pass < 2; pass++) {
    preservedBlocks.forEach((blk, idx) => {
      s = s.replace(`__CORTEX_SGML_BLOCK_${idx}__`, () => blk);
    });
  }

  // Clean stray whitespace-only lines or leading indentation inside paragraphs while keeping code blocks intact
  const segments = s.split(/(```[\s\S]*?```)/g);
  const rebuilt = segments.map((seg) => {
    if (seg.startsWith('```')) return seg;
    return seg
      .split('\n')
      .map((l) => l.replace(/^\s{1,6}(?=\S)/, '').replace(/[ \t]+$/, ''))
      .join('\n');
  });

  return balanceCodeFences(sanitizeEducationalProse(rebuilt.join('')));
}

/**
 * Slices sections out of CppCoreGuidelines.md or other huge Markdown docs by H1 or H2 heading prefix.
 * Matching an H1 section includes its nested H2 subsections automatically without duplication.
 */
export function sliceMarkdownSections(mdRaw, headingMatchers) {
  const lines = String(mdRaw || '').replace(/\r\n/g, '\n').split('\n');
  const h1Blocks = [];
  let curH1 = null;

  for (const rawLine of lines) {
    const line = rawLine.replace(/<a[^>]*><\/a>/g, '');
    if (/^#\s+/.test(line)) {
      if (curH1) h1Blocks.push(curH1);
      curH1 = {
        heading: line.replace(/^#\s+/, '').trim(),
        lines: [line],
        h2Sections: [],
      };
    } else if (curH1) {
      curH1.lines.push(line);
      if (/^##\s+/.test(line)) {
        curH1.h2Sections.push({
          heading: line.replace(/^##\s+/, '').trim(),
          lines: [line],
        });
      } else if (curH1.h2Sections.length > 0) {
        curH1.h2Sections[curH1.h2Sections.length - 1].lines.push(line);
      }
    }
  }
  if (curH1) h1Blocks.push(curH1);

  const matches = (heading) =>
    headingMatchers.some((re) => (re instanceof RegExp ? re.test(heading) : heading.includes(re)));

  const matchedBodies = [];
  for (const h1 of h1Blocks) {
    if (matches(h1.heading)) {
      matchedBodies.push(h1.lines.join('\n'));
      continue;
    }
    for (const h2 of h1.h2Sections) {
      if (matches(h2.heading)) {
        matchedBodies.push(h2.lines.join('\n'));
      }
    }
  }

  const rawCombined = matchedBodies.join('\n\n');
  const fencedIndentedLines = [];
  const rawLines = rawCombined.split('\n');
  let insideExistingFence = false;
  for (let i = 0; i < rawLines.length; i++) {
    const ln = rawLines[i];
    if (/^\s*```/.test(ln)) {
      insideExistingFence = !insideExistingFence;
      fencedIndentedLines.push(ln);
      continue;
    }
    if (
      !insideExistingFence &&
      /^ {4}\S/.test(ln) &&
      !/^ {4}(?:[-*+]|\d+\.)\s/.test(ln) &&
      (i === 0 || rawLines[i - 1].trim() === '' || /^#{1,6}\s/.test(rawLines[i - 1].trim()))
    ) {
      let j = i;
      const blk = [];
      while (j < rawLines.length) {
        const cur = rawLines[j];
        if (cur.trim() === '') {
          let k = j + 1;
          while (k < rawLines.length && rawLines[k].trim() === '') k++;
          if (k < rawLines.length && /^ {4}\S/.test(rawLines[k]) && !/^ {4}(?:[-*+]|\d+\.)\s/.test(rawLines[k])) {
            blk.push('');
            j++;
            continue;
          }
          break;
        }
        if (/^ {4}/.test(cur)) {
          blk.push(cur.slice(4));
          j++;
          continue;
        }
        break;
      }
      const nonEmpty = blk.filter((l) => l.trim().length > 0 && !/^(?:\*\s*)?\?\?\?[\s?]*$/.test(l.trim()));
      if (nonEmpty.length > 0) {
        const joinedBlk = nonEmpty.join('\n');
        const lang = /[;{}]|::|#include|template\s*<|std::|auto\s|class\s|struct\s|void\s|int\s|return\s|\/\//.test(joinedBlk)
          ? 'cpp'
          : 'text';
        fencedIndentedLines.push(`\`\`\`${lang}`, ...blk.map((l) => l.replace(/\s*\/\/\s*\?\?\?.*$/g, '')), '```');
      }
      i = j - 1;
      continue;
    }
    fencedIndentedLines.push(ln);
  }

  let cleaned = cleanMarkdown(
    fencedIndentedLines.join('\n'),
    'https://github.com/isocpp/CppCoreGuidelines.git',
    '',
    'master'
  );

  // Strip CppCoreGuidelines unfinished editorial "???" stubs & wrap bare C++ lambdas outside fences
  const fenceSegs = cleaned.split(/(```[\s\S]*?```)/g);
  cleaned = fenceSegs
    .map((seg) => {
      if (seg.startsWith('```')) {
        return seg.replace(/\s*\/\/\s*\?\?\?.*$/gm, '');
      }
      return seg
        .split('\n')
        .filter((ln) => {
          const t = ln.trim();
          if (/^(?:\*\s*)?\?\?\?/.test(t)) return false;
          return true;
        })
        .map((ln) => {
          let lineOut = ln
            .replace(/\[([^\]]+)\]\(#\?\?\?\)/g, '$1')
            .replace(/\s*\?\?\?[\s\?]*$/g, '')
            .replace(/\?\?\?\s*\([^)]+\)\s*/g, '')
            .replace(/\s+\?\?\?\s+/g, ' ');
          // Protect unbackticked C++ lambda syntax `[capture](params)` in prose so Markdown never parses it as `[](url)`
          const codeSpans = [];
          lineOut = lineOut.replace(/`[^`]+`/g, (m) => {
            const tok = `__CPPSPAN_${codeSpans.length}__`;
            codeSpans.push(m);
            return tok;
          });
          lineOut = lineOut.replace(
            /\[([&=*,\w\s]*)\]\(([^)\n]{0,80})\)/g,
            (full, cap, params) => {
              if (/^https?:\/\/|^#|^\//.test(params.trim())) return full;
              if (cap.trim() === '' || cap.trim() === '&' || cap.trim() === '=' || cap.includes('this')) {
                return `\`[${cap}](${params})\``;
              }
              return full;
            }
          );
          codeSpans.forEach((m, idx) => {
            lineOut = lineOut.replace(`__CPPSPAN_${idx}__`, () => m);
          });
          return lineOut;
        })
        .join('\n');
    })
    .join('');

  return balanceCodeFences(sanitizeEducationalProse(cleaned));
}

export function cleanCourseTitles(course) {
  const cleanPlain = (val) =>
    decodeXmlEntities(String(val || ''))
      .replace(/`([^`\n]+)`/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();

  return {
    ...course,
    title: cleanPlain(course.title),
    description: cleanPlain(course.description),
    modules: (course.modules || []).map((mod) => ({
      ...mod,
      title: cleanPlain(mod.title),
      summary: cleanPlain(mod.summary),
      items: (mod.items || []).map((item) => ({
        ...item,
        title: cleanPlain(item.title),
      })),
    })),
  };
}

function fnv1aHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const POSITIONAL_OPT_RE = /^(?:all|both|none|neither)\s+(?:of\s+the\s+(?:above|below)|[ab]\s+and\s+[bc]|options)\b/i;

/**
 * Deterministically permutes MCQ options so correctIndex is evenly distributed across A/B/C/D
 * while preserving options that depend on positional wording (e.g. "All of the above") or 2-option T/F.
 */
export function balanceQuestionOptions(q, desiredCorrectIndex = null) {
  const opts = Array.isArray(q.options) ? [...q.options] : [];
  if (opts.length <= 2 || q.correctIndex < 0 || q.correctIndex >= opts.length) {
    return q;
  }
  if (opts.some((o) => POSITIONAL_OPT_RE.test(String(o).trim()))) {
    return q;
  }

  const correctText = opts[q.correctIndex];
  const distractors = opts
    .filter((_, idx) => idx !== q.correctIndex)
    .map((text, idx) => ({
      text,
      sortKey: fnv1aHash(`${q.prompt}::${idx}::${text}`),
    }))
    .sort((a, b) => a.sortKey - b.sortKey)
    .map((d) => d.text);

  const targetIdx =
    desiredCorrectIndex !== null && desiredCorrectIndex >= 0 && desiredCorrectIndex < opts.length
      ? desiredCorrectIndex
      : fnv1aHash(q.prompt) % opts.length;

  const finalOpts = [];
  let dCursor = 0;
  for (let i = 0; i < opts.length; i++) {
    if (i === targetIdx) {
      finalOpts.push(correctText);
    } else {
      finalOpts.push(distractors[dCursor++]);
    }
  }

  return {
    ...q,
    options: finalOpts,
    correctIndex: targetIdx,
  };
}

/**
 * Selects up to `desiredCount` strictly distinct questions (no repeated prompts across quizzes & exams),
 * balancing answer positions evenly while keeping placement pseudo-random.
 */
export function takeUniqueCourseQuestions(prefix, bankPools, cursorObj, desiredCount, fallbackQuestions, seenCoursePrompts) {
  const collected = [];
  const slotCounts = [0, 0, 0, 0];

  const chooseBalancedSlot = (q) => {
    const numOpts = Array.isArray(q.options) ? q.options.length : 0;
    if (numOpts <= 2) return null;
    if (q.options.some((o) => POSITIONAL_OPT_RE.test(String(o).trim()))) return null;
    const minCount = Math.min(...slotCounts.slice(0, numOpts));
    const hashStart = fnv1aHash(`${prefix}::${collected.length}::${q.prompt}`) % numOpts;
    for (let offset = 0; offset < numOpts; offset++) {
      const candidate = (hashStart + offset) % numOpts;
      if (slotCounts[candidate] === minCount) {
        return candidate;
      }
    }
    return hashStart;
  };

  const tryPush = (q) => {
    const key = String(q.prompt || '').trim().toLowerCase();
    if (!key || seenCoursePrompts.has(key)) return false;
    seenCoursePrompts.add(key);
    const chosenSlot = chooseBalancedSlot(q);
    const balanced = balanceQuestionOptions(q, chosenSlot);
    if (balanced.correctIndex >= 0 && balanced.correctIndex < slotCounts.length) {
      slotCounts[balanced.correctIndex]++;
    }
    collected.push({
      id: `${prefix}-${collected.length + 1}`,
      prompt: balanced.prompt,
      ...(balanced.codeSnippet ? { codeSnippet: balanced.codeSnippet } : {}),
      options: balanced.options,
      correctIndex: balanced.correctIndex,
      explanation: balanced.explanation,
    });
    return true;
  };

  while (collected.length < desiredCount && cursorObj.idx < bankPools.length) {
    const bank = bankPools[cursorObj.idx++];
    for (const q of bank.questions || []) {
      tryPush(q);
      if (collected.length >= desiredCount) break;
    }
  }

  // Sweep any skipped earlier-bank questions if pools remained unused before falling back
  if (collected.length < desiredCount) {
    for (const bank of bankPools) {
      for (const q of bank.questions || []) {
        tryPush(q);
        if (collected.length >= desiredCount) break;
      }
      if (collected.length >= desiredCount) break;
    }
  }

  for (const fq of fallbackQuestions) {
    if (collected.length >= desiredCount) break;
    tryPush(fq);
  }

  return collected;
}
