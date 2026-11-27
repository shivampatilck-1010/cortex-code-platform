import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TMP_DIR = path.resolve('.tmp-curricula');
const OUT_DIR = path.resolve('public/courses');
fs.mkdirSync(TMP_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

// Zero-emoji regex matching tests/test-utils.ts TC4.1 governance
const EMOJI_STRIP_REGEX = new RegExp(
  '[' +
    '\\u{1F300}-\\u{1F5FF}' +
    '\\u{1F600}-\\u{1F64F}' +
    '\\u{1F680}-\\u{1F6FF}' +
    '\\u{1F700}-\\u{1F77F}' +
    '\\u{1F780}-\\u{1F7FF}' +
    '\\u{1F800}-\\u{1F8FF}' +
    '\\u{1F900}-\\u{1F9FF}' +
    '\\u{1FA00}-\\u{1FA6F}' +
    '\\u{1FA70}-\\u{1FAFF}' +
    '\\u{2600}-\\u{26FF}' +
    '\\u{2700}-\\u{27BF}' +
    '\\u{FE0F}' +
    '\\u{200D}' +
  ']',
  'gu'
);

export function stripEmojis(text) {
  return String(text || '').replace(EMOJI_STRIP_REGEX, '').replace(/  +/g, ' ');
}

function sparseClone(repoUrl, targetDir, branch = 'main', customPaths = null) {
  const readyMarker = path.join(targetDir, '.cortex_ingest_ok');
  if (fs.existsSync(readyMarker)) {
    console.log(`Already cloned: ${path.basename(targetDir)}`);
    return;
  }
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }
  console.log(`Sparse-cloning Markdown & quizzes only: ${repoUrl}`);
  execSync(
    `git -c http.version=HTTP/1.1 clone --depth 1 --branch "${branch}" --filter=blob:none --no-checkout "${repoUrl}" "${targetDir}"`,
    { stdio: 'inherit' }
  );
  execSync(`git -C "${targetDir}" sparse-checkout init --no-cone`, { stdio: 'inherit' });
  const patterns =
    customPaths && customPaths.length > 0
      ? customPaths
      : [
          '/**/README.md',
          '!**/translations/**',
          '!**/translated_images/**',
          '!**/solution/translations/**',
          '!**/sketchnotes/**',
          '/quiz-app/src/assets/translations/en/**',
        ];
  execSync(
    `git -C "${targetDir}" sparse-checkout set ${patterns.map((p) => `"${p}"`).join(' ')}`,
    { stdio: 'inherit' }
  );
  execSync(`git -c http.version=HTTP/1.1 -C "${targetDir}" checkout "${branch}"`, {
    stdio: 'inherit',
  });
  fs.writeFileSync(readyMarker, 'ok\n', 'utf8');
}

function resolveRepoUrl(rawUrl, rawBase, relDir) {
  const cleaned = String(rawUrl || '').trim().split(/\s+/)[0].replace(/[<>]/g, '');
  if (!cleaned || /^https?:\/\//i.test(cleaned) || cleaned.startsWith('#')) {
    return cleaned;
  }
  const normalized = cleaned.startsWith('/')
    ? cleaned.replace(/^\/+/, '')
    : path.posix.normalize(path.posix.join(relDir, cleaned.replace(/^\.\//, '')));
  return `${rawBase}${normalized}`;
}

export function balanceCodeFences(md) {
  const lines = String(md || '').split('\n');
  const out = [];
  let inFence = false;
  let fenceChar = '```';

  for (const rawLine of lines) {
    // Convert single-line triple-backtick inline spans like ```https://...``` into inline backticks
    const singleLineTriple = rawLine.match(/^(\s*)```([^`\n]+)```\s*$/);
    if (!inFence && singleLineTriple) {
      out.push(`${singleLineTriple[1]}\`${singleLineTriple[2].trim()}\``);
      continue;
    }

    const fenceMatch = rawLine.match(/^\s*(```+|~~~+)(.*)$/);
    if (fenceMatch) {
      const marker = fenceMatch[1].slice(0, 3);
      const info = fenceMatch[2].trim();
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
        out.push(`${marker}${info}`);
        continue;
      }
      // Closing fence (no info string)
      if (!info && marker === fenceChar) {
        inFence = false;
        out.push(marker);
        continue;
      }
      // If an opening-style fence ```lang appears while still inFence because upstream forgot to close prior fence:
      if (info && marker === fenceChar) {
        out.push(fenceChar);
        out.push(`${marker}${info}`);
        continue;
      }
    }

    out.push(rawLine);
  }

  if (inFence) {
    out.push(fenceChar);
  }

  return out.join('\n');
}

export function cleanMarkdown(md, repoUrl, relDir, branch = 'main') {
  const rawBase = repoUrl
    .replace('https://github.com/', 'https://raw.githubusercontent.com/')
    .replace(/\.git$/, `/${branch}/`);

  const withoutBadges = md
    .replace(/\r\n/g, '\n')
    .replace(/\[!\[.*?\]\(.*?\)\]\(.*?\)/g, '')
    // Strip HTML anchor tags cleanly to Markdown links
    .replace(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    // Convert HTML <img> tags to clean Markdown images with resolved GitHub raw URLs
    .replace(/<img\s+[^>]*src=["']([^"']+)["'][^>]*>/gi, (fullTag, src) => {
      const altMatch = fullTag.match(/alt=["']([^"']*)["']/i);
      const alt = stripEmojis(altMatch ? altMatch[1] : 'Lesson diagram');
      return `![${alt}](${resolveRepoUrl(src, rawBase, relDir)})`;
    })
    // Strip structural HTML wrappers that ReactMarkdown without rehype-raw renders literally
    .replace(/<\/?(?:details|summary|div|span|center|p|figure|figcaption)[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    // Strip upstream external quiz sections & quiz headings (replaced by native CortexLearn quizzes)
    .replace(/^#{1,4}\s*\[?(?:Pre|Post)[-\s]*[Ll]ecture\s+[Qq]uiz.*?(?=\n#{1,4}\s|\n---|$)/gms, '')
    .replace(/##\s*(Pre-lecture|Post-lecture|Challenge|Review & Self Study|Review\s*&\s*Self\s*Study)\s*[\s\S]*?(?=\n##\s|$)/gi, '')
    // Resolve relative Markdown images
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, imgPath) => {
      return `![${stripEmojis(alt)}](${resolveRepoUrl(imgPath, rawBase, relDir)})`;
    });

  // Drop stray orphan closing ``` lines when outside a code block (upstream markdown typos)
  const sanitizedLines = [];
  let inBlock = false;
  for (const ln of withoutBadges.split('\n')) {
    const singleTriple = ln.match(/^(\s*)```([^`\n]+)```\s*$/);
    if (!inBlock && singleTriple) {
      sanitizedLines.push(`${singleTriple[1]}\`${singleTriple[2].trim()}\``);
      continue;
    }
    const fm = ln.match(/^\s*```(.*)$/);
    if (fm) {
      const info = fm[1].trim();
      if (!inBlock && !info) {
        // Orphan closing fence outside any open code block — drop it cleanly
        continue;
      }
      if (!inBlock) {
        inBlock = true;
        sanitizedLines.push(`\`\`\`${info}`);
      } else if (!info) {
        inBlock = false;
        sanitizedLines.push('```');
      } else {
        // Upstream forgot to close previous fence before opening a new one
        sanitizedLines.push('```');
        sanitizedLines.push(`\`\`\`${info}`);
      }
      continue;
    }
    sanitizedLines.push(ln);
  }
  if (inBlock) sanitizedLines.push('```');

  return stripEmojis(balanceCodeFences(sanitizedLines.join('\n')))
    .replace(/\\(\$\{)/g, '$1')
    .replace(/^---\s*$/gm, (match, offset) => (offset < 80 ? '' : match))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractTitle(md, fallback) {
  const match = md.match(/^#\s+(.+)$/m);
  const raw = match ? match[1].replace(/[*_`]/g, '').trim() : fallback;
  return stripEmojis(raw).replace(/^[:\-\s]+/, '') || fallback;
}

function estimateReadMins(md) {
  const words = md.split(/\s+/).filter(Boolean).length;
  return Math.max(5, Math.round(words / 200));
}

function wordCount(text) {
  return String(text || '').split(/\s+/).filter(Boolean).length;
}

function collectQuizzesFromRepo(repoDir) {
  const quizzes = [];
  const quizDir = path.join(repoDir, 'quiz-app', 'src', 'assets', 'translations', 'en');
  if (!fs.existsSync(quizDir)) return quizzes;

  const files = fs.readdirSync(quizDir).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(quizDir, file), 'utf8'));
      const rawQuizzes = Array.isArray(parsed) ? parsed : Array.isArray(parsed.quizzes) ? parsed.quizzes : [];
      for (const qz of rawQuizzes) {
        const items = Array.isArray(qz.quiz) ? qz.quiz : Array.isArray(qz.questions) ? qz.questions : [];
        if (items.length === 0) continue;
        const questions = [];
        for (const item of items) {
          const prompt = stripEmojis(item.questionText || item.question || '').trim();
          const optsRaw = item.answerOptions || item.options || [];
          const options = optsRaw
            .map((o) => stripEmojis(o.answerText || o.text || o || '').trim())
            .filter(Boolean);
          let correctIndex = optsRaw.findIndex((o) => Boolean(o.isCorrect));
          if (correctIndex < 0 && typeof item.correctIndex === 'number') {
            correctIndex = item.correctIndex;
          }
          if (!prompt || options.length < 2 || correctIndex < 0 || correctIndex >= options.length) {
            continue;
          }
          questions.push({
            id: `ing-${quizzes.length + 1}-${questions.length + 1}`,
            prompt,
            options,
            correctIndex,
            explanation: `The correct answer is "${options[correctIndex]}" as covered in the module lesson.`,
          });
        }
        if (questions.length >= 3) {
          quizzes.push({
            id: String(qz.id || file.replace('.json', '')),
            title: stripEmojis(qz.title || `Module Check ${quizzes.length + 1}`),
            questions,
          });
        }
      }
    } catch {
      // Skip unparseable quiz files
    }
  }
  return quizzes;
}

const MS_REPOS = [
  {
    id: 'ml-foundations',
    slug: 'applied-machine-learning-foundations',
    title: 'Applied Machine Learning & Gradient Descent',
    repo: 'https://github.com/microsoft/ML-For-Beginners.git',
    branch: 'main',
    modulePattern: /^\d+-[A-Za-z]/,
  },
  {
    id: 'data-science-pipelines',
    slug: 'statistical-thinking-data-pipelines',
    title: 'Data Science, Probability & Analytics',
    repo: 'https://github.com/microsoft/Data-Science-For-Beginners.git',
    branch: 'main',
    modulePattern: /^\d+-[A-Za-z]/,
  },
  {
    id: 'web-js-architecture',
    slug: 'modern-js-web-architecture',
    title: 'Full-Stack Web Development & Async JS',
    repo: 'https://github.com/microsoft/Web-Dev-For-Beginners.git',
    branch: 'main',
    modulePattern: /^\d+-[A-Za-z]/,
  },
  {
    id: 'ai-agents',
    slug: 'ai-agents-llm-engineering',
    title: 'AI Agents & LLM Engineering',
    repo: 'https://github.com/microsoft/ai-agents-for-beginners.git',
    branch: 'main',
    modulePattern: /^\d+-[A-Za-z]/,
  },
];

function collectLessonsForMsRepo(repoDir, modFolder, repoUrl, branch) {
  const modPath = path.join(repoDir, modFolder);
  const items = [];
  const entries = fs.readdirSync(modPath, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true })
  );
  const subDirs = entries.filter((e) => e.isDirectory() && /^\d+/.test(e.name));
  const rootReadme = path.join(modPath, 'README.md');

  if (subDirs.length === 0 && fs.existsSync(rootReadme)) {
    const raw = fs.readFileSync(rootReadme, 'utf8');
    const cleaned = cleanMarkdown(raw, repoUrl, modFolder, branch);
    if (wordCount(cleaned) >= 500) {
      items.push({
        id: `${modFolder.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-notes`,
        type: 'notes',
        title: extractTitle(cleaned, modFolder),
        readMins: estimateReadMins(cleaned),
        markdown: cleaned,
      });
    }
    return items;
  }

  for (const sub of subDirs) {
    const lessonMdPath = path.join(modPath, sub.name, 'README.md');
    if (!fs.existsSync(lessonMdPath)) continue;
    const raw = fs.readFileSync(lessonMdPath, 'utf8');
    const relDir = path.posix.join(modFolder, sub.name);
    const cleaned = cleanMarkdown(raw, repoUrl, relDir, branch);
    if (wordCount(cleaned) < 500) continue;
    items.push({
      id: `${modFolder}-${sub.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      type: 'notes',
      title: extractTitle(cleaned, sub.name),
      readMins: estimateReadMins(cleaned),
      markdown: cleaned,
    });
  }
  return items;
}

function main() {
  for (const spec of MS_REPOS) {
    const repoDir = path.join(TMP_DIR, spec.id);
    sparseClone(spec.repo, repoDir, spec.branch);

    const modFolders = fs
      .readdirSync(repoDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && spec.modulePattern.test(d.name))
      .map((d) => d.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const quizzes = collectQuizzesFromRepo(repoDir);
    const parsedModules = [];

    for (const mf of modFolders) {
      const items = collectLessonsForMsRepo(repoDir, mf, spec.repo, spec.branch);
      if (items.length === 0) continue;
      parsedModules.push({
        id: `${spec.id}-${mf}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        title: stripEmojis(mf.replace(/^\d+-/, '').replace(/-/g, ' ')),
        summary: `Comprehensive lessons adapted from ${spec.title} covering ${mf.replace(/^\d+-/, '').replace(/-/g, ' ')}.`,
        items,
      });
    }

    const rawExtract = {
      id: spec.id,
      slug: spec.slug,
      modules: parsedModules,
      extractedQuizPools: quizzes,
    };

    fs.writeFileSync(
      path.join(TMP_DIR, `${spec.id}-ingested.json`),
      JSON.stringify(rawExtract, null, 2),
      'utf8'
    );
    const totalNotes = parsedModules.reduce((acc, m) => acc + m.items.length, 0);
    console.log(
      `Extracted ${spec.id}: ${parsedModules.length} modules, ${totalNotes} long Markdown notes (>=500 words each), ${quizzes.length} repo quiz banks`
    );
  }

  // Also sparse clone OWASP CheatSheetSeries (CC-BY-SA-4.0), CppCoreGuidelines (MIT), modern-cpp-features (MIT),
  // javascript-algorithms (MIT), CPython Docs Tutorial (PSF), and PostgreSQL Official Manual (PostgreSQL License)
  sparseClone(
    'https://github.com/OWASP/CheatSheetSeries.git',
    path.join(TMP_DIR, 'owasp-cheatsheets'),
    'master',
    [
      'LICENSE.md',
      'cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.md',
      'cheatsheets/Password_Storage_Cheat_Sheet.md',
      'cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.md',
      'cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.md',
      'cheatsheets/Session_Management_Cheat_Sheet.md',
      'cheatsheets/Authentication_Cheat_Sheet.md',
      'cheatsheets/Authorization_Cheat_Sheet.md',
      'cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.md',
      'cheatsheets/Cryptographic_Storage_Cheat_Sheet.md',
      'cheatsheets/Input_Validation_Cheat_Sheet.md',
      'cheatsheets/Transport_Layer_Security_Cheat_Sheet.md',
      'cheatsheets/HTTP_Headers_Cheat_Sheet.md',
      'cheatsheets/Deserialization_Cheat_Sheet.md',
      'cheatsheets/Error_Handling_Cheat_Sheet.md',
      'cheatsheets/Logging_Cheat_Sheet.md',
      'cheatsheets/REST_Security_Cheat_Sheet.md',
    ]
  );

  sparseClone(
    'https://github.com/isocpp/CppCoreGuidelines.git',
    path.join(TMP_DIR, 'cpp-guidelines'),
    'master',
    ['LICENSE', 'CppCoreGuidelines.md']
  );

  sparseClone(
    'https://github.com/AnthonyCalandra/modern-cpp-features.git',
    path.join(TMP_DIR, 'modern-cpp-features'),
    'master',
    ['LICENSE', 'CPP11.md', 'CPP14.md', 'CPP17.md', 'CPP20.md']
  );

  sparseClone(
    'https://github.com/trekhleb/javascript-algorithms.git',
    path.join(TMP_DIR, 'js-algorithms'),
    'master',
    ['LICENSE', 'src/data-structures/**/README.md', 'src/algorithms/**/README.md']
  );

  sparseClone(
    'https://github.com/python/cpython.git',
    path.join(TMP_DIR, 'cpython-docs'),
    'main',
    ['/LICENSE', '/Doc/tutorial/*.rst']
  );

  sparseClone(
    'https://github.com/postgres/postgres.git',
    path.join(TMP_DIR, 'postgres-docs'),
    'REL_17_STABLE',
    [
      'COPYRIGHT',
      'doc/src/sgml/query.sgml',
      'doc/src/sgml/advanced.sgml',
      'doc/src/sgml/ddl.sgml',
      'doc/src/sgml/dml.sgml',
      'doc/src/sgml/queries.sgml',
      'doc/src/sgml/indices.sgml',
      'doc/src/sgml/mvcc.sgml',
      'doc/src/sgml/perform.sgml',
    ]
  );

  console.log('GitHub curriculum ingestion step finished.');
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  main();
}
