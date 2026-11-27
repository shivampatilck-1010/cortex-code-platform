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

function convertInlineRst(line) {
  return String(line || '')
    .replace(/``([^`]+)``/g, '`$1`')
    .replace(
      /:(?:(?:py|c):)?(?:func|meth|class|mod|data|const|exc|attr|keyword|file|envvar|command|option|program|samp|literal|dfn|term|kbd|opcode):`[!~]?([^`<]+?)(?:\s*<[^>]+>)?`/g,
      '`$1`'
    )
    .replace(/:(?:ref|doc):`([^`<]+?)\s*(?:<[^>]+>)?`/g, '**$1**')
    .replace(/:(?:pep|rfc):`(\d+)`/gi, (_, num, offset, str) => {
      const prefix = str.slice(Math.max(0, offset - 5), offset).toLowerCase().includes('rfc') ? 'RFC' : 'PEP';
      return `${prefix} ${num}`;
    })
    .replace(/:(?:issue|gh):`(\d+)`/gi, 'Issue #$1')
    .replace(/`([^`<]+?)\s*<(https?:\/\/[^>]+)>`_/g, '[$1]($2)')
    .replace(/`([^`<]+?)`_/g, '$1');
}

/**
 * Converts CPython Sphinx reStructuredText tutorial (.rst) into clean GitHub-flavored Markdown.
 */
export function parseRstToMarkdown(rstRaw, headingFilterRegex = null) {
  const lines = String(rstRaw || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let inCodeBlock = false;
  let codeIndent = 0;
  let inSkippedDirective = false;
  let skipIndent = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip Sphinx anchor labels like .. _tut-classes:
    if (/^\.\.\s+_[a-zA-Z0-9_.-]+:\s*$/.test(line)) {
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

    // Handle skipped directives (index, doctest setup, section meta)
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
        name === 'testoutput'
      ) {
        const lang = name === 'testoutput' ? 'text' : arg === 'python3' || !arg ? 'python' : arg;
        i++;
        while (i < lines.length && (lines[i].trim() === '' || /^\s*:[\w-]+:/.test(lines[i]))) {
          i++;
        }
        if (i < lines.length) {
          codeIndent = Math.max(indent + 1, lines[i].search(/\S/));
          if (codeIndent < 0) codeIndent = indent + 3;
          inCodeBlock = true;
          out.push(`\`\`\`${lang}`);
        }
        continue;
      }

      if (
        name === 'method' ||
        name === 'function' ||
        name === 'class' ||
        name === 'data' ||
        name === 'attribute' ||
        name === 'exception'
      ) {
        i++;
        while (i < lines.length && /^\s*:[\w-]+:/.test(lines[i])) {
          i++;
        }
        out.push(`\n#### \`${arg}\`\n`);
        continue;
      }

      if (name === 'rubric') {
        out.push(`\n### ${convertInlineRst(arg)}\n`);
        i++;
        continue;
      }

      if (name === 'only') {
        // Unwrap prose cleanly without showing raw ".. only:: html"
        i++;
        continue;
      }

      if (
        name === 'note' ||
        name === 'warning' ||
        name === 'tip' ||
        name === 'seealso' ||
        name === 'versionadded' ||
        name === 'versionchanged' ||
        name === 'deprecated'
      ) {
        const label = name.toUpperCase();
        out.push(arg ? `> **${label}**: ${convertInlineRst(arg)}` : `> **${label}**:`);
        i++;
        continue;
      }

      if (
        name === 'index' ||
        name === 'toctree' ||
        name === 'highlight' ||
        name === 'sectionauthor' ||
        name === 'testsetup' ||
        name === 'testcleanup'
      ) {
        inSkippedDirective = true;
        skipIndent = indent;
        i++;
        continue;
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
      out.push(`${prefix} ${convertInlineRst(nextLine.trim())}`);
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
      out.push(`${prefix} ${convertInlineRst(line.trim())}`);
      out.push('');
      i += 2;
      continue;
    }

    // Double-colon code blocks (`foo::` followed by indented >>> prompt or python statements)
    if (/::\s*$/.test(line) && !line.trim().startsWith('..')) {
      const cleanedLead = convertInlineRst(line.replace(/::\s*$/, ':'));
      if (cleanedLead.trim()) out.push(cleanedLead);
      i++;
      while (i < lines.length && lines[i].trim() === '') i++;
      if (i < lines.length && lines[i].search(/\S/) > 0) {
        codeIndent = lines[i].search(/\S/);
        inCodeBlock = true;
        out.push('```python');
      }
      continue;
    }

    // Clean footnote directives and inline RST roles
    if (/^\.\.\s+\[#[^\]]*\]/.test(line.trim())) {
      const fnBody = line.trim().replace(/^\.\.\s+\[#[^\]]*\]\s*/, '');
      out.push(`- ${convertInlineRst(fnBody)}`);
      i++;
      continue;
    }

    out.push(convertInlineRst(line).replace(/\[#\w*\]_/g, ''));
    i++;
  }

  if (inCodeBlock) {
    out.push('```');
  }

  let md = balanceCodeFences(sanitizeEducationalProse(out.join('\n')));
  if (headingFilterRegex) {
    const match = md.match(headingFilterRegex);
    if (match) md = match[0];
  }
  return md;
}

function decodeXmlEntities(text) {
  return String(text || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&mdash;/g, ' — ')
    .replace(/&ndash;/g, '–')
    .replace(/&nbsp;/g, ' ')
    .replace(/&ge;/g, '>=')
    .replace(/&le;/g, '<=');
}

/**
 * Converts PostgreSQL DocBook SGML manual chapters into crisp Markdown with SQL code fences & tables.
 */
export function parseSgmlToMarkdown(sgmlRaw) {
  let s = String(sgmlRaw || '')
    .replace(/\r\n/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<indexterm[\s\S]*?<\/indexterm>/gi, '');

  // Preserve programlisting & screen code blocks cleanly first via token placeholders
  const codeBlocks = [];
  s = s.replace(/<(programlisting|screen|synopsis)>([\s\S]*?)<\/\1>/gi, (_, tag, inner) => {
    const strippedInner = inner
      .replace(/<co\b[^>]*\/?>/gi, '')
      .replace(/<\/?[a-zA-Z][a-zA-Z0-9_.:-]*\b[^>]*\/?>/g, '');
    const cleanInner = decodeXmlEntities(strippedInner).trim();
    const lang = tag.toLowerCase() === 'programlisting' ? 'sql' : 'text';
    const token = `__CORTEX_SGML_BLOCK_${codeBlocks.length}__`;
    codeBlocks.push(`\n\`\`\`${lang}\n${cleanInner}\n\`\`\`\n`);
    return token;
  });

  // Headings & Inline tags
  s = s
    .replace(/<chapter[^>]*>\s*<title>([\s\S]*?)<\/title>/gi, '\n# $1\n\n')
    .replace(/<sect1[^>]*>\s*<title>([\s\S]*?)<\/title>/gi, '\n## $1\n\n')
    .replace(/<sect2[^>]*>\s*<title>([\s\S]*?)<\/title>/gi, '\n### $1\n\n')
    .replace(/<sect3[^>]*>\s*<title>([\s\S]*?)<\/title>/gi, '\n#### $1\n\n')
    .replace(
      /<(note|tip|warning|important|caution)>\s*(?:<title>([\s\S]*?)<\/title>)?([\s\S]*?)<\/\1>/gi,
      (_, kind, title, body) => {
        const cleanBody = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        return `\n> **${(title || kind).toUpperCase()}**: ${cleanBody}\n\n`;
      }
    )
    .replace(/<listitem>\s*<para>([\s\S]*?)<\/para>[\s\S]*?<\/listitem>/gi, '\n- $1\n')
    .replace(
      /<(?:command|literal|structname|structfield|type|function|varname|replaceable|filename|token|keycap|envar|systemitem|application|prompt|userinput|computeroutput|parameter|classname)[^>]*>([\s\S]*?)<\/(?:command|literal|structname|structfield|type|function|varname|replaceable|filename|token|keycap|envar|systemitem|application|prompt|userinput|computeroutput|parameter|classname)>/gi,
      '`$1`'
    )
    .replace(/<(?:emphasis|firstterm|quote|guilabel)[^>]*>([\s\S]*?)<\/(?:emphasis|firstterm|quote|guilabel)>/gi, '**$1**')
    .replace(/<citation>([\s\S]*?)<\/citation>/gi, '[$1]')
    .replace(/<xref\s+linkend="([^"]+)"\s*\/>/gi, '`$1`')
    .replace(/<link[^>]*>([\s\S]*?)<\/link>/gi, '$1')
    .replace(/<para[^>]*>/gi, '\n\n')
    .replace(/<\/para>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  s = decodeXmlEntities(s);
  codeBlocks.forEach((blk, idx) => {
    s = s.replace(`__CORTEX_SGML_BLOCK_${idx}__`, blk);
  });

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

  return sanitizeEducationalProse(
    cleanMarkdown(
      matchedBodies.join('\n\n'),
      'https://github.com/isocpp/CppCoreGuidelines.git',
      '',
      'master'
    )
  );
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
