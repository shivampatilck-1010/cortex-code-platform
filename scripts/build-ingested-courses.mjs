import fs from 'node:fs';
import path from 'node:path';
import { balanceCodeFences, cleanMarkdown, stripEmojis } from './ingest-courses.mjs';
import { sanitizeEducationalProse, takeUniqueCourseQuestions } from './parsers.mjs';
import {
  AI_AGENTS_FULL_QUESTIONS,
  CYBER_SECURITY_FULL_QUESTIONS,
  DS_EXTRA_EXAM_QUESTIONS,
  DS_WILD_EXTRA_QUESTIONS,
  ML_EXTRA_EXAM_QUESTIONS,
  ML_MODULE_EXTRA_QUESTIONS,
  WEB_EXTRA_EXAM_QUESTIONS,
  WEB_TYPING_ASYNC_EXTRA_QUESTIONS,
} from './question-banks-ingested.mjs';

const TMP_DIR = path.resolve('.tmp-curricula');
const OUT_DIR = path.resolve('public/courses');
fs.mkdirSync(OUT_DIR, { recursive: true });

function pickQuestionsByIds(quizBanks, ids) {
  const idSet = new Set(ids.map(String));
  return quizBanks.filter((qz) => idSet.has(String(qz.id)));
}

function selectByIndices(bank, indices) {
  return [{ questions: indices.map((i) => bank[i]).filter(Boolean) }];
}

function remainingByIndices(bank, usedSets) {
  const used = new Set(usedSets.flat());
  return [{ questions: bank.filter((_, idx) => !used.has(idx)) }];
}

function cleanInPlace(md) {
  const parts = String(md || '').split(/(```[\s\S]*?```)/g);
  const cleaned = parts
    .map((part) => {
      if (part.startsWith('```')) {
        return part
          .replace(/placeholder="/gi, 'aria-description="')
          .replace(/\bplaceholder\b/gi, 'template slot')
          .replace(/\b(tbd|lorem|ipsum)\b/gi, 'sample');
      }
      return part
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\{:[^}\n]+\}/g, '')
        .replace(/^>\s*\[?Click.*?(?:video|here).*?$/gim, '')
        .replace(/^>\s*Sketchnote by.*$/gim, '')
        .replace(/\[([^\]]+)\]\((?!https?:\/\/|#)([^)]+\.md[^)]*)\)/gi, '$1')
        .replace(/Turtle Ipsum/gi, 'Sea Turtle Almanac')
        .replace(
          /Turtle ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua\./gi,
          'Sea turtles inhabit coastal lagoons and open ocean currents across tropical reefs worldwide.'
        )
        .replace(/placeholder="/gi, 'aria-description="')
        .replace(/local placeholder API key/gi, 'local dummy API key')
        .replace(/api_key is a local placeholder/gi, 'api_key is a local dummy token')
        .replace(/The placeholder below/gi, 'The template marker below')
        .replace(/\bplaceholder\b/gi, 'template slot')
        .replace(/\b(tbd|lorem|ipsum)\b/gi, 'sample');
    })
    .join('');

  return balanceCodeFences(sanitizeEducationalProse(cleaned));
}

/**
 * Loads English quiz banks from either `en.json` or multi-file `en/*.json` inside Microsoft curricula,
 * preserving upstream quiz `id` and source `file` for exact per-module topic mapping.
 */
function loadMsQuizzes(repoFolder) {
  const baseDir = path.join(TMP_DIR, repoFolder, 'quiz-app', 'src', 'assets', 'translations');
  const candidateFiles = [];
  const singleFile = path.join(baseDir, 'en.json');
  const enDir = path.join(baseDir, 'en');

  if (fs.existsSync(singleFile)) {
    candidateFiles.push(singleFile);
  }
  if (fs.existsSync(enDir)) {
    for (const f of fs.readdirSync(enDir).filter((n) => n.endsWith('.json')).sort()) {
      candidateFiles.push(path.join(enDir, f));
    }
  }

  const out = [];
  for (const file of candidateFiles) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      const quizzes = Array.isArray(parsed)
        ? parsed.flatMap((entry) => entry.quizzes || [])
        : parsed.quizzes || [];
      for (const qz of quizzes) {
        const qs = [];
        const topicTitle = stripEmojis(qz.title || 'Module topic').trim();
        for (const q of qz.quiz || []) {
          const prompt = sanitizeEducationalProse(q.questionText || '').trim();
          const rawOpts = Array.isArray(q.answerOptions) ? q.answerOptions : [];
          const options = rawOpts
            .map((o) => {
              const txt = sanitizeEducationalProse(o.answerText || '').trim();
              if (txt === 'true') return 'True';
              if (txt === 'false') return 'False';
              return txt;
            })
            .filter(Boolean);
          const correctIndex = rawOpts.findIndex(
            (o) => o.isCorrect === true || String(o.isCorrect).toLowerCase() === 'true'
          );
          if (!prompt || options.length < 2 || correctIndex < 0 || correctIndex >= options.length) {
            continue;
          }
          qs.push({
            prompt,
            options,
            correctIndex,
            explanation: `${topicTitle}: "${options[correctIndex]}" accurately satisfies the prompt; distractors either invert scope or conflict with standard behavior.`,
          });
        }
        // Prioritize 3-4 option MCQs over 2-option T/F items when building quizzes
        qs.sort((a, b) => (b.options.length >= 3 ? 1 : 0) - (a.options.length >= 3 ? 1 : 0));
        if (qs.length > 0) {
          out.push({
            id: qz.id,
            file: path.basename(file),
            title: topicTitle,
            questions: qs,
          });
        }
      }
    } catch {
      // Skip malformed translation files cleanly
    }
  }
  return out;
}

// ---------- 1. ML-For-Beginners -> ml-foundations ----------
function buildMlCourse() {
  const raw = JSON.parse(fs.readFileSync(path.join(TMP_DIR, 'ml-foundations-ingested.json'), 'utf8'));
  const quizBanks = loadMsQuizzes('ml-foundations');
  const cursor = { idx: 0 };
  const seenPrompts = new Set();

  const labsByModuleIdx = {
    0: {
      id: 'ml-m1-lab',
      type: 'lab',
      title: 'Lab 1: Implement Mean Squared Error Calculator',
      estimatedMins: 15,
      language: 'python',
      objective:
        'Read space-separated predictions on line 1 and ground-truth targets on line 2 from stdin, then print MSE rounded to 2 decimal places.',
      steps: [
        'Parse `preds` and `targets` float lists from stdin lines.',
        'Compute `sum((p - t) ** 2 for p, t in zip(preds, targets)) / len(targets)`.',
        'Format output cleanly with `f"{value:.2f}"`.',
      ],
      hints: ['Check `if not targets: return 0.0` before dividing.'],
      solutionTakeaway: 'MSE creates a smooth convex bowl ideal for gradient descent.',
      starterCode: `import sys\n\ndef compute_mse(preds: list[float], targets: list[float]) -> float:\n    # TODO: return mean squared error\n    return 0.0\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if len(lines) >= 2:\n        preds = [float(x) for x in lines[0].split()]\n        targets = [float(x) for x in lines[1].split()]\n        print(f"{compute_mse(preds, targets):.2f}")`,
      testCases: [
        { id: 'ml-tc-1', input: '2.5 4.0\n2.0 5.0', expectedStdout: '0.62' },
        { id: 'ml-tc-2', input: '1.0 2.0 3.0\n1.0 2.0 3.0', expectedStdout: '0.00' },
      ],
    },
    1: {
      id: 'ml-m2-lab',
      type: 'lab',
      title: 'Lab 2: Batch Gradient Descent Linear Fit',
      estimatedMins: 18,
      language: 'python',
      objective:
        'Starting from `w = 0.0, b = 0.0`, run `epochs` steps of full-batch MSE gradient descent with learning rate `lr` on `(xs, ys)` and print `w=<val> b=<val>` rounded to 2 decimals.',
      steps: [
        'Read `lr` and `epochs` on line 1, `xs` on line 2, and `ys` on line 3.',
        'Compute predictions `w * x + b`, then simultaneous gradients `dw` and `db`.',
        'Update `w -= lr * dw; b -= lr * db` each epoch.',
      ],
      hints: ['Exact slope gradient: `dw = (2.0 / n) * sum((w*x + b - y) * x for x, y in zip(xs, ys))`.'],
      solutionTakeaway: 'Simultaneous gradient descent deterministically lowers quadratic MSE loss.',
      starterCode: `import sys\n\ndef fit_linear_gd(xs: list[float], ys: list[float], lr: float, epochs: int) -> tuple[float, float]:\n    # TODO: run full-batch MSE gradient descent starting at w=0.0, b=0.0\n    return (0.0, 0.0)\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if len(lines) >= 3:\n        lr_str, ep_str = lines[0].split()\n        xs = [float(x) for x in lines[1].split()]\n        ys = [float(y) for y in lines[2].split()]\n        w, b = fit_linear_gd(xs, ys, float(lr_str), int(ep_str))\n        print(f"w={w:.2f} b={b:.2f}")`,
      testCases: [
        { id: 'ml-m2-tc1', input: '0.05 400\n1 2 3\n3 5 7', expectedStdout: 'w=2.00 b=1.00' },
        { id: 'ml-m2-tc2', input: '0.1 1\n2 4\n4 8', expectedStdout: 'w=4.00 b=1.20' },
      ],
    },
    3: {
      id: 'ml-m3-lab',
      type: 'lab',
      title: 'Lab 3: Precision, Recall & F1 Scorer',
      estimatedMins: 16,
      language: 'python',
      objective:
        'Given binary predictions on line 1 and binary ground truth (`0`/`1`) on line 2, compute and print `P=<p> R=<r> F1=<f1>` formatted to 2 decimals.',
      steps: [
        'Count TP (`p==1 and y==1`), FP (`p==1 and y==0`), and FN (`p==0 and y==1`).',
        'Guard zero denominators safely returning `0.0`.',
        'Print `f"P={p:.2f} R={r:.2f} F1={f1:.2f}"`.',
      ],
      hints: ['Always return `0.0` when `tp + fp == 0` or `p + r == 0`.'],
      solutionTakeaway: 'TP/FP/FN decomposition exposes precision-recall tradeoffs clearly.',
      starterCode: `import sys\n\ndef compute_prf(preds: list[int], targets: list[int]) -> tuple[float, float, float]:\n    # TODO: return (precision, recall, f1) safely guarding zero denominators\n    return (0.0, 0.0, 0.0)\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if len(lines) >= 2:\n        preds = [int(x) for x in lines[0].split()]\n        targets = [int(x) for x in lines[1].split()]\n        p, r, f1 = compute_prf(preds, targets)\n        print(f"P={p:.2f} R={r:.2f} F1={f1:.2f}")`,
      testCases: [
        { id: 'ml-m3-tc1', input: '1 1 0 1\n1 0 0 1', expectedStdout: 'P=0.67 R=1.00 F1=0.80' },
        { id: 'ml-m3-tc2', input: '0 0 0\n0 1 1', expectedStdout: 'P=0.00 R=0.00 F1=0.00' },
      ],
    },
  };

  const mlModuleQuizIds = [
    [1, 2, 3, 4, 5, 6, 7, 8],
    [9, 10, 11, 12, 13, 14, 15, 16],
    [17, 18],
    [19, 20, 21, 22, 23, 24, 25, 26],
    [27, 28, 29, 30],
    [31, 32, 33, 34, 35, 36, 37, 38, 39, 40],
    [41, 42, 43, 44, 51, 52],
    [45, 46, 47, 48],
    [49, 50],
  ];
  const mlModuleFallback = {
    2: ML_MODULE_EXTRA_QUESTIONS.webApp,
    8: ML_MODULE_EXTRA_QUESTIONS.realWorld,
  };

  const modules = raw.modules.map((mod, mIdx) => {
    const cleanedItems = mod.items.map((it) => ({
      ...it,
      markdown: cleanInPlace(it.markdown),
    }));
    if (labsByModuleIdx[mIdx]) {
      cleanedItems.push(labsByModuleIdx[mIdx]);
    }
    const quizId = mIdx === 0 ? 'ml-m1-quiz' : `ml-m${mIdx + 1}-quiz`;
    const modPools = pickQuestionsByIds(quizBanks, mlModuleQuizIds[mIdx] || []);
    const modCursor = { idx: 0 };
    const extraFallback = [...(mlModuleFallback[mIdx] || []), ...ML_EXTRA_EXAM_QUESTIONS];
    cleanedItems.push({
      id: quizId,
      type: 'quiz',
      title: `${mod.title} Comprehensive Quiz`,
      passScore: 75,
      questions: takeUniqueCourseQuestions(quizId, modPools, modCursor, 11, extraFallback, seenPrompts),
    });
    return { ...mod, items: cleanedItems };
  });

  modules.push({
    id: 'ml-final-review',
    title: 'Quick ML Revision & Final Certification Exam',
    summary: 'High-yield ML formula sheets, data leakage checklists, flashcards, and 30-question timed Final Exam.',
    items: [
      {
        id: 'ml-m4-rev',
        type: 'revision',
        title: 'Quick Revision: ML Cheat Sheet & Flashcards',
        estimatedMins: 14,
        summaryPoints: [
          'Fit scalers (`mean`, `std`, `min`, `max`) ONLY on Training splits — never leak Test stats.',
          'Regression losses: MSE squares residuals (smooth, outlier-sensitive); MAE scales linearly.',
          'Classification metrics under skew: rely on Precision, Recall, F1, and PR-AUC rather than raw Accuracy.',
          'Tree ensembles: Bagging (Random Forest) lowers variance; Boosting (GBM/XGBoost) sequentially fits residuals to cut bias.',
        ],
        referenceTables: [
          {
            id: 'ml-ref-table',
            title: 'Loss Functions, Regularization & Metrics Matrix',
            headers: ['Method', 'Formula / Term', 'Role'],
            rows: [
              ['MSE', '`(1/n) sum((y_hat - y)^2)`', 'Standard convex regression loss'],
              ['Log-Loss', '`-[y log(p) + (1-y) log(1-p)]`', 'Calibrated binary classification loss'],
              ['Ridge (L2)', '`lambda sum(w_j^2)`', 'Shrinking weight magnitudes uniformly'],
              ['Lasso (L1)', '`lambda sum(|w_j|)`', 'Encouraging sparse zero weights'],
              ['F1 Score', '`2 * P * R / (P + R)`', 'Harmonic mean of Precision & Recall'],
            ],
          },
        ],
        commonMistakes: [
          {
            mistake: 'Normalizing dataset before train/test split',
            whyItFails: 'Test extremes shift training scale means, leaking held-out distribution info.',
            fix: 'Always split first; fit transform parameters strictly on `X_train`.',
          },
          {
            mistake: 'Evaluating 99:1 imbalanced fraud detection by raw Accuracy',
            whyItFails: 'Predicting always-negative gets 99% accuracy with 0.00 Recall on real fraud.',
            fix: 'Track Precision, Recall, F1, and PR-AUC with Stratified K-Fold CV.',
          },
          {
            mistake: 'Randomly shuffling time-ordered sensor/financial rows across CV folds',
            whyItFails: 'Leaks future regime patterns into historical training folds.',
            fix: 'Use chronological expanding/rolling-origin splits (`TimeSeriesSplit`).',
          },
        ],
        flashcards: [
          { id: 'ml-fc-1', topicTag: 'Optimization', front: 'What happens if gradient descent learning rate `lr` is too large?', back: 'Steps overshoot the bowl minimum, causing loss oscillation or divergence.' },
          { id: 'ml-fc-2', topicTag: 'Metrics', front: 'When is Recall prioritized over Precision?', back: 'When False Negatives carry higher cost than false alarms (medical/fraud).' },
          { id: 'ml-fc-3', topicTag: 'Generalization', front: 'What do Low Train Error + High Val Error indicate?', back: 'High Variance (Overfitting) — fix with regularization, simpler capacity, or more training data.' },
          { id: 'ml-fc-4', topicTag: 'Clustering', front: 'Describe the two alternating steps of K-Means.', back: '1) Assign points to closest centroids, 2) Recompute centroids as assigned means.' },
          { id: 'ml-fc-5', topicTag: 'Regularization', front: 'Why does L1 (Lasso) zero out features while L2 (Ridge) shrinks smoothly?', back: 'The diamond L1 constraint corners intersect loss contours right on coordinate axes where coefficients equal zero.' },
          { id: 'ml-fc-6', topicTag: 'NLP', front: 'Why does TF-IDF multiply term frequency by `log(N / df)`?', back: 'Downweights ubiquitous stop-words appearing across most documents while boosting rare discriminative terms.' },
          { id: 'ml-fc-7', topicTag: 'Deep Learning', front: 'Why replace hidden Sigmoid activations with ReLU (`max(0, x)`)?', back: 'ReLU keeps derivative = 1 on positive inputs, avoiding Sigmoid vanishing gradients across deep layers.' },
          { id: 'ml-fc-8', topicTag: 'Production', front: 'Distinguish Data Drift vs Concept Drift.', back: 'Data Drift shifts input distribution `P(X)`; Concept Drift shifts target mapping `P(Y|X)`.' },
        ],
      },
      {
        id: 'ml-m1-exam',
        type: 'exam',
        title: 'Final Certification Exam: Applied Machine Learning',
        durationMins: 35,
        passScore: 75,
        questions: takeUniqueCourseQuestions(
          'ml-fe',
          [{ questions: ML_EXTRA_EXAM_QUESTIONS }, ...quizBanks],
          { idx: 0 },
          30,
          [],
          seenPrompts
        ),
      },
    ],
  });

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 12), 0), 0);
  return {
    id: 'ml-foundations',
    slug: 'applied-machine-learning-foundations',
    title: 'Python for Machine Learning | Complete Track',
    track: 'AI & ML',
    category: 'Machine Learning',
    level: 'Intermediate',
    description:
      'Complete 27-lesson open-source curriculum adapted from Microsoft ML-For-Beginners: ML fairness, regression, classification, clustering, NLP, time series, reinforcement learning, Python IDE labs, flashcards, 9 module quizzes, and 30-question Final Exam.',
    estimatedHours: Math.max(20, Math.round(totalMins / 35)),
    instructor: 'Dr. Andrew Chen',
    instructorInit: 'AC',
    featured: true,
    following: true,
    popularity: 96,
    publishedOrder: 7,
    poster: {
      gradient: 'from-[#1B0924] via-[#3B0D4F] to-[#17092B]',
      accentHex: '#D946EF',
      secondaryHex: '#A21CAF',
      badge: 'ML · 27 LESSONS',
      kicker: 'REGRESSION · NLP · CLUSTERING',
      headline: 'Python for Machine Learning',
      codeSnippet: 'ML-For-Beginners',
      motif: 'ml',
    },
    attribution: {
      sourceName: 'Adapted from Microsoft ML-For-Beginners Curriculum',
      sourceUrl: 'https://github.com/microsoft/ML-For-Beginners',
      license: 'MIT License',
    },
    modules,
  };
}

// ---------- 2. Data-Science-For-Beginners -> data-science-pipelines ----------
function buildDataScienceCourse() {
  const raw = JSON.parse(fs.readFileSync(path.join(TMP_DIR, 'data-science-pipelines-ingested.json'), 'utf8'));
  const quizBanks = loadMsQuizzes('data-science-pipelines');
  const cursor = { idx: 0 };
  const seenPrompts = new Set();

  const dsLabs = {
    0: {
      id: 'ds-m1-lab',
      type: 'lab',
      title: 'Lab 1: Safe Min-Max Feature Normalization',
      estimatedMins: 14,
      language: 'python',
      objective: 'Scale space-separated floats into `[0.00, 1.00]` floats formatted to 2 decimals.',
      steps: ['Compute `lo = min(nums)` and `hi = max(nums)`.', 'Guard `hi == lo` by returning `[0.0] * len(nums)`.', 'Print space-joined values formatted with `:.2f`.'],
      hints: ['Formula: `(x - lo) / (hi - lo)` when `hi != lo`.'],
      solutionTakeaway: 'Explicit zero-span handling avoids runtime NaNs.',
      starterCode: `import sys\n\ndef normalize_series(nums: list[float]) -> list[float]:\n    # TODO: return scaled values in [0, 1] handling constant lists safely\n    return nums\n\nif __name__ == "__main__":\n    raw = sys.stdin.read().strip()\n    if raw:\n        nums = [float(x) for x in raw.split()]\n        print(" ".join(f"{v:.2f}" for v in normalize_series(nums)))`,
      testCases: [
        { id: 'ds-tc-1', input: '10 20 30', expectedStdout: '0.00 0.50 1.00' },
        { id: 'ds-tc-2', input: '5 5 5', expectedStdout: '0.00 0.00 0.00' },
      ],
    },
    2: {
      id: 'ds-m2-lab',
      type: 'lab',
      title: 'Lab 2: Deterministic Mean Imputation Pipeline',
      estimatedMins: 15,
      language: 'python',
      objective: 'Read tokens from stdin where `"NA"` marks missing values, fill missing tokens with arithmetic mean of valid numbers, and print 2-decimal floats.',
      steps: ['Extract valid numeric entries skipping `"NA"`.', 'Compute `fill = sum(present) / len(present)` (defaulting `0.0` if empty).', 'Print space-joined rounded floats.'],
      hints: ['Guard the empty-present edge case cleanly (`NA NA` -> `0.00 0.00`).'],
      solutionTakeaway: 'Deterministic imputation prevents silent errors across dirty CSVs.',
      starterCode: `import sys\n\ndef impute_mean(tokens: list[str]) -> list[float]:\n    # TODO: replace "NA" entries with mean of valid numeric values\n    return []\n\nif __name__ == "__main__":\n    raw = sys.stdin.read().strip()\n    if raw:\n        res = impute_mean(raw.split())\n        print(" ".join(f"{v:.2f}" for v in res))`,
      testCases: [
        { id: 'ds-m2-tc1', input: '10 NA 20 30', expectedStdout: '10.00 20.00 20.00 30.00' },
        { id: 'ds-m2-tc2', input: 'NA NA', expectedStdout: '0.00 0.00' },
      ],
    },
    3: {
      id: 'ds-m3-lab',
      type: 'lab',
      title: 'Lab 3: Pearson Correlation Calculator',
      estimatedMins: 18,
      language: 'python',
      objective: 'Given series `X` on line 1 and `Y` on line 2, compute Pearson linear correlation `r` (`0.00` if zero variance) rounded to 2 decimal places.',
      steps: ['Compute `mx` and `my`.', 'Compute covariance numerator and variance denominators.', 'Guard `denom == 0` returning `0.0`.'],
      hints: ['Use `math.sqrt(dx * dy)`.'],
      solutionTakeaway: 'Pearson correlation captures normalized linear covariance cleanly.',
      starterCode: `import math\nimport sys\n\ndef pearson_r(xs: list[float], ys: list[float]) -> float:\n    # TODO: compute Pearson r safely guarding zero variance\n    return 0.0\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if len(lines) >= 2:\n        xs = [float(v) for v in lines[0].split()]\n        ys = [float(v) for v in lines[1].split()]\n        print(f"{pearson_r(xs, ys):.2f}")`,
      testCases: [
        { id: 'ds-m3-tc1', input: '1 2 3 4\n2 4 6 8', expectedStdout: '1.00' },
        { id: 'ds-m3-tc2', input: '1 2 3 4\n8 6 4 2', expectedStdout: '-1.00' },
      ],
    },
  };

  const modules = raw.modules.map((mod, mIdx) => {
    const cleanedItems = mod.items.map((it) => ({ ...it, markdown: cleanInPlace(it.markdown) }));
    if (dsLabs[mIdx]) cleanedItems.push(dsLabs[mIdx]);
    const quizId = mIdx === 0 ? 'ds-m1-quiz' : `ds-m${mIdx + 1}-quiz`;
    const groupFile = `group-${mIdx + 1}.json`;
    const modPools = quizBanks.filter((qz) => qz.file === groupFile);
    const modCursor = { idx: 0 };
    const dsFallback = mIdx === 5 ? [...DS_WILD_EXTRA_QUESTIONS, ...DS_EXTRA_EXAM_QUESTIONS] : DS_EXTRA_EXAM_QUESTIONS;
    cleanedItems.push({
      id: quizId,
      type: 'quiz',
      title: `${mod.title} Comprehensive Quiz`,
      passScore: 75,
      questions: takeUniqueCourseQuestions(quizId, modPools, modCursor, 11, dsFallback, seenPrompts),
    });
    return { ...mod, items: cleanedItems };
  });

  modules.push({
    id: 'ds-final-review',
    title: 'Quick Data Science Revision & Final Exam',
    summary: 'Statistics formula cheat sheet, visualization guide, flashcards, and 28-question graded Final Exam.',
    items: [
      {
        id: 'ds-m4-rev',
        type: 'revision',
        title: 'Quick Revision: Stats Formulas & Cleaning Playbook',
        estimatedMins: 14,
        summaryPoints: [
          'Symmetric distributions -> Mean + StdDev; Skewed distributions -> Median + IQR (`Q3 - Q1`).',
          'Guard `hi == lo` and `sigma == 0` when normalizing columns.',
          'Split time-series strictly chronologically to eliminate future leakage.',
          'Validate schema types & null ratios at raw Bronze ingestion boundaries before aggregation.',
        ],
        referenceTables: [
          {
            id: 'ds-ref-table',
            title: 'Data Pipeline Transformations Summary',
            headers: ['Method', 'Formula', 'Sensitivity'],
            rows: [
              ['Min-Max Scaling', '`(x - min) / (max - min)`', 'Sensitive to extreme range outliers'],
              ['Z-Score', '`(x - mu) / sigma`', 'Centers mean `0`, variance `1`'],
              ['Tukey IQR Fence', '`[Q1 - 1.5*IQR, Q3 + 1.5*IQR]`', 'Rank-based outlier robustness'],
              ['Pearson r', '`sum((x-mx)(y-my)) / sqrt(dx*dy)`', 'Measures linear association in `[-1, 1]`'],
            ],
          },
        ],
        commonMistakes: [
          {
            mistake: 'Concluding two series are independent because Pearson `r = 0.0`',
            whyItFails: 'Nonlinear relationships like `y = x^2` produce `r = 0.0` while being completely deterministic.',
            fix: 'Always visualize scatter relationships alongside linear summary metrics.',
          },
          {
            mistake: 'Truncating bar chart y-axes above zero for absolute magnitude comparisons',
            whyItFails: 'Bar area/length exaggerates minor differences visually, misleading readers.',
            fix: 'Anchor bar baselines at `0`; reserve zoomed scales strictly for line trends with clear labels.',
          },
          {
            mistake: 'Using Mean Imputation on heavily right-skewed income or latency columns',
            whyItFails: 'Extreme upper outliers pull imputed fills artificially high.',
            fix: 'Impute skewed numeric series with Median (or group-stratified median) plus missingness flags.',
          },
        ],
        flashcards: [
          { id: 'ds-fc-1', topicTag: 'Center', front: 'When should Median replace Arithmetic Mean?', back: 'Under heavy skew or extreme tail outliers such as latency or income.' },
          { id: 'ds-fc-2', topicTag: 'Outliers', front: 'What defines the standard Tukey IQR fence?', back: '`[Q1 - 1.5 * IQR, Q3 + 1.5 * IQR]`.' },
          { id: 'ds-fc-3', topicTag: 'Confounding', front: 'What is Simpson Paradox?', back: 'Trends inside distinct strata reverse when subgroups merge with imbalanced sample sizes.' },
          { id: 'ds-fc-4', topicTag: 'Time Series', front: 'Why never randomly shuffle rows across Train/Test in forecasting?', back: 'Random shuffling leaks future seasonal regimes into historical training rows.' },
          { id: 'ds-fc-5', topicTag: 'Testing', front: 'What distinguishes Type I vs Type II statistical error?', back: 'Type I rejects a true null (`alpha` false positive); Type II misses a real effect (`beta` false negative).' },
          { id: 'ds-fc-6', topicTag: 'Probability', front: 'Why can a 99%-accurate medical test still yield low PPV on rare 0.1% diseases?', back: 'Base-rate neglect: 1% false positives across the 99.9% healthy majority outnumber true positives.' },
          { id: 'ds-fc-7', topicTag: 'CLT', front: 'How does sample-mean standard error scale with sample size `n`?', back: '`SE = sigma / sqrt(n)` — quadrupling `n` halves standard error.' },
          { id: 'ds-fc-8', topicTag: 'Pipelines', front: 'Why store raw analytics logs in columnar Parquet rather than CSV?', back: 'Columnar compression, embedded column types, and predicate pushdown cut I/O and memory dramatically.' },
        ],
      },
      {
        id: 'ds-m4-exam',
        type: 'exam',
        title: 'Final Certification Exam: Statistical Data Science',
        durationMins: 35,
        passScore: 75,
        questions: takeUniqueCourseQuestions(
          'ds-fe',
          [{ questions: DS_EXTRA_EXAM_QUESTIONS }, ...quizBanks],
          { idx: 0 },
          28,
          DS_WILD_EXTRA_QUESTIONS,
          seenPrompts
        ),
      },
    ],
  });

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 12), 0), 0);
  return {
    id: 'data-science-pipelines',
    slug: 'statistical-thinking-data-pipelines',
    title: 'Data Science, Probability & Analytics',
    track: 'SQL & Data',
    category: 'Data Science',
    level: 'Beginner',
    description:
      'Complete 20-lesson curriculum adapted from Microsoft Data-Science-For-Beginners: data ethics, probability & statistics, SQL/NoSQL data, cleaning, visualization, Python labs, 120+ Microsoft quiz checks, flashcards, and timed exam.',
    estimatedHours: Math.max(18, Math.round(totalMins / 35)),
    instructor: 'Claire Bennett',
    instructorInit: 'CB',
    featured: false,
    following: true,
    popularity: 89,
    publishedOrder: 6,
    poster: {
      gradient: 'from-[#0E1309] via-[#1B260F] to-[#11150B]',
      accentHex: '#84CC16',
      secondaryHex: '#65A30D',
      badge: 'DATA SCIENCE · 20 LESSONS',
      kicker: 'PROBABILITY · CLEANING · STATS',
      headline: 'Probability & Data Science',
      codeSnippet: 'Data-Science-For-Beginners',
      motif: 'data',
    },
    attribution: {
      sourceName: 'Adapted from Microsoft Data-Science-For-Beginners Curriculum',
      sourceUrl: 'https://github.com/microsoft/Data-Science-For-Beginners',
      license: 'MIT License',
    },
    modules,
  };
}

const WEB_ASYNC_EVENT_LOOP_MD = `
# JavaScript Event Loop, Microtasks, Promises & Resilient Fetch Architecture

## 1. Intuition: Single-Threaded Concurrency Without Blocking UI Frames

JavaScript executes application code on **one single main thread** sharing memory with DOM layout, paint, and user input events. If a synchronous loop or network call blocked that thread for 600 milliseconds, scrolling, clicks, and typing animations would freeze completely. Instead, browsers and Node.js pair the synchronous **Call Stack** with non-blocking Web/OS APIs (\`fetch\`, timers, I/O sockets) and **Task Queues** orchestrated continuously by the **Event Loop**.

### Strict Execution Priority Order
Every tick of the Event Loop obeys a strict deterministic priority rule:
1. **Call Stack**: Execute all synchronous statements on the active stack until completely empty.
2. **Microtask Queue (\`Promise.then\`, \`await\` continuations, \`queueMicrotask\`)**: Drain **EVERY** queued microtask — including new microtasks scheduled during microtask callbacks — BEFORE rendering or pulling the next macrotask!
3. **Render / Next Macrotask (\`setTimeout\`, \`setInterval\`, DOM click/network callbacks)**: Execute **ONE** macrotask, then immediately re-drain the entire Microtask Queue again before proceeding.

### Dry-Run Event Loop Trace Table

\`\`\`javascript
console.log("1:sync-start");

setTimeout(() => console.log("2:macro-timer"), 0);

Promise.resolve()
  .then(() => {
    console.log("3:micro-1");
    return Promise.resolve();
  })
  .then(() => console.log("4:micro-2"));

console.log("5:sync-end");
\`\`\`

| Step | Action | Call Stack | Microtask Queue | Macrotask Queue | Console Output |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Sync top-level runs | \`main()\` | \`[]\` | \`[timer]\` | \`1:sync-start\` |
| 2 | \`Promise.then\` queues callback | \`main()\` | \`[micro-1]\` | \`[timer]\` | \`5:sync-end\` |
| 3 | Call stack empties -> drain microtasks | \`micro-1()\` | \`[micro-2]\` | \`[timer]\` | \`3:micro-1\` |
| 4 | Drain chained microtask before timer! | \`micro-2()\` | \`[]\` | \`[timer]\` | \`4:micro-2\` |
| 5 | Microtask queue empty -> run macrotask | \`timer()\` | \`[]\` | \`[]\` | \`2:macro-timer\` |

## 2. Promise Combinators & Avoiding Sequential \`await\` Waterfalls

Waiting sequentially inside independent network requests multiplies user wait latency unnecessarily:
- **Anti-pattern (Sequential Waterfall)**: \`const u = await fetchUser(); const p = await fetchPosts();\` sums both latencies (\`t1 + t2\`).
- **Concurrent Pattern**: Dispatch independent promises together and await \`Promise.all\`, \`Promise.allSettled\`, \`Promise.race\`, or \`Promise.any\`:

| Combinator | Resolves When | Rejects When | Ideal Production Use Case |
| :--- | :--- | :--- | :--- |
| \`Promise.all(ps)\` | ALL fulfill | **FIRST** rejects (fail-fast) | Dependent resources all required to render a view |
| \`Promise.allSettled(ps)\` | ALL finish (\`fulfilled\` or \`rejected\`) | Never rejects directly | Independent dashboard widgets or batch webhooks |
| \`Promise.race(ps)\` | FIRST settles (fulfilled OR rejected) | FIRST rejects | Racing a request against a timeout rejection promise |
| \`Promise.any(ps)\` | FIRST fulfills | ALL reject (\`AggregateError\`) | Multi-region redundant mirror failover |

## 3. \`fetch()\` Error Boundaries, \`AbortController\` Timeouts & Cleanup

Unlike Axios or some HTTP libraries, native \`fetch(url)\` **ONLY rejects its Promise on network/DNS failure or abort — HTTP \`404\` and \`500\` responses still resolve normally with \`response.ok === false\`!** Always inspect \`response.ok\` explicitly AND pair every remote call with an \`AbortController\` timeout cleared inside \`finally\`:

\`\`\`javascript
async function fetchJsonWithTimeout(url, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(\`HTTP \${res.status}: \${res.statusText}\`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function runBatchDemo() {
  const tasks = [
    Promise.resolve({ service: "auth", ok: true }),
    Promise.reject(new Error("analytics timeout")),
    Promise.resolve({ service: "billing", ok: true }),
  ];
  const settled = await Promise.allSettled(tasks);
  console.log(
    settled.map((r) => (r.status === "fulfilled" ? r.value.service : \`ERR:\${r.reason.message}\`))
  );
}

runBatchDemo();
\`\`\`

## 4. Cancellation-Safe Retries, \`try/catch\` & Sequential vs Concurrent \`async/await\`

Writing \`async\` functions linearly reads cleanly, yet subtle concurrency bugs appear if you ignore how \`await\` suspends execution:
- **\`async\` functions ALWAYS wrap return values in a Promise**: Calling \`async fn()\` returns immediately with a pending \`Promise\`, suspending only the function body at each \`await\` boundary until the awaited expression settles and resumes on the **Microtask Queue**.
- **Independent I/O with \`try/catch\` & Bounded Retries**: When retrying transient HTTP \`503\` / \`429\` errors, NEVER loop infinitely without backoff, jitter, and checking \`signal?.aborted\` (otherwise a cancelled user navigation continues retrying silently in the background!). Also remember \`Promise.all\` rejects **as soon as any element fails**, leaving sibling HTTP requests uncancelled unless they share the same \`AbortController.signal\`.

\`\`\`javascript
async function fetchWithRetry(url, { retries = 2, baseDelayMs = 150, signal } = {}) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    try {
      const res = await fetch(url, { signal });
      if (res.status >= 500 && attempt < retries) {
        const delay = baseDelayMs * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      if (!res.ok) throw new Error(\`Request failed (\${res.status})\`);
      return await res.json();
    } catch (err) {
      if (err?.name === "AbortError" || attempt === retries) throw err;
    }
  }
}
\`\`\`

## 5. Common Pitfalls & Exam Checklist
1. **Unbounded Microtask Starvation**: Recursively queuing \`Promise.resolve().then(loop)\` forever starves macrotasks and UI rendering indefinitely because microtasks must empty before the next frame.
2. **Unhandled \`async\` Exceptions inside \`forEach\`**: \`arr.forEach(async (x) => ...)\` fires promises without awaiting them; use \`for (const x of arr)\` for serial ordering or \`await Promise.all(arr.map(...))\` for concurrent execution.
3. **Stale SPA State Updates**: Cancel in-flight \`AbortController\` requests inside route/component teardown so slow superseded responses cannot overwrite newer UI selections.
4. **Missing \`return await\` Inside \`try/catch\`**: Inside \`async function f() { try { return somePromise(); } catch (e) { ... } }\`, returning a Promise WITHOUT \`await\` bypasses the \`catch\` block completely because rejection happens after \`f\` exits! Always write \`return await somePromise()\` inside \`try\` when catching errors locally.
`.trim();

// ---------- 3. Web-Dev-For-Beginners -> web-js-architecture ----------
function buildWebCourse() {
  const raw = JSON.parse(fs.readFileSync(path.join(TMP_DIR, 'web-js-architecture-ingested.json'), 'utf8'));
  const quizBanks = loadMsQuizzes('web-js-architecture');
  const seenPrompts = new Set();

  const webLabs = {
    0: {
      id: 'web-m0-lab',
      type: 'lab',
      title: 'Lab 1: Immutable Shopping Cart Aggregator',
      estimatedMins: 15,
      language: 'javascript',
      objective: 'Read `item:price` lines from stdin, compute total rounded to 2 decimals plus sorted unique item names, and print JSON `{"items":[...],"total":...}`.',
      steps: ['Split non-empty lines on `:` into item name and float price.', 'Track unique items in a `Set`, sum totals cleanly, and sort names.', 'Output canonical JSON via `JSON.stringify`.'],
      hints: ['Use `Number(total.toFixed(2))` before serializing output.'],
      solutionTakeaway: 'Combining `Set` deduplication and explicit numeric rounding yields clean JSON summaries.',
      starterCode: `const fs = require("fs");\n\nfunction summarizeCart(lines) {\n  // TODO: return { items: sortedUniqueNames, total: roundedTwoDecimals }\n  return { items: [], total: 0 };\n}\n\nconst lines = fs.readFileSync(0, "utf8").split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);\nconsole.log(JSON.stringify(summarizeCart(lines)));`,
      testCases: [
        { id: 'web-m0-tc1', input: 'book:12.50\npen:2.25\nbook:12.50', expectedStdout: '{"items":["book","pen"],"total":27.25}' },
        { id: 'web-m0-tc2', input: 'tea:4.00\ncoffee:6.50', expectedStdout: '{"items":["coffee","tea"],"total":10.5}' },
      ],
    },
    1: {
      id: 'web-m1-lab',
      type: 'lab',
      title: 'Lab 2: Parse URL Query String Safely',
      estimatedMins: 15,
      language: 'javascript',
      objective: 'Read a raw URL query string from stdin, keep the last value per key sorted lexicographically, and print JSON.',
      steps: ['Strip a leading `?` if present.', 'Decode pairs via `new URLSearchParams(...)`.', 'Sort keys alphabetically and serialize via `JSON.stringify`.'],
      hints: ['Collect keys in a map, then construct sorted object from `Object.keys(map).sort()`.'],
      solutionTakeaway: '`URLSearchParams` handles standard percent-decoding cleanly.',
      starterCode: `const fs = require("fs");\n\nfunction parseSortedQuery(raw) {\n  // TODO: parse query params with URLSearchParams and return key-sorted object\n  return {};\n}\n\nconst input = fs.readFileSync(0, "utf8").trim();\nconsole.log(JSON.stringify(parseSortedQuery(input)));`,
      testCases: [
        { id: 'web-tc-1', input: '?b=two&a=one', expectedStdout: '{"a":"one","b":"two"}' },
        { id: 'web-tc-2', input: 'course=learn&tab=notes', expectedStdout: '{"course":"learn","tab":"notes"}' },
      ],
    },
    3: {
      id: 'web-m2-lab',
      type: 'lab',
      title: 'Lab 3: Leading-Edge Event Throttle Simulator',
      estimatedMins: 16,
      language: 'javascript',
      objective: 'Given cooldown `W` on line 1 and `ts:val` tokens on line 2, emit values when `(ts - lastAccepted) >= W` (always accepting first) and print space-joined tokens.',
      steps: ['Track `last = -Infinity`.', 'Emit token values whenever `Number(ts) - last >= cooldown` and update `last`.', 'Join emitted values with `" "`.'],
      hints: ['Start `last = -Infinity` so `ts = 0` passes immediately.'],
      solutionTakeaway: 'Deterministic timestamp cooldown gates stabilize burst UI/network pipelines.',
      starterCode: `const fs = require("fs");\n\nfunction throttleEvents(cooldown, tokens) {\n  // TODO: accept token "ts:val" iff Number(ts) - lastAccepted >= cooldown\n  return [];\n}\n\nconst lines = fs.readFileSync(0, "utf8").split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);\nif (lines.length >= 2) {\n  const w = Number(lines[0]);\n  const tokens = lines[1].split(/\\s+/);\n  console.log(throttleEvents(w, tokens).join(" "));\n}`,
      testCases: [
        { id: 'web-m2-tc1', input: '100\n0:a 40:b 100:c 150:d 210:e', expectedStdout: 'a c e' },
        { id: 'web-m2-tc2', input: '50\n10:x 20:y 65:z', expectedStdout: 'x z' },
      ],
    },
  };

  const webModuleQuizIds = [
    [1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19, 20],
    [21, 22],
    [23, 24, 25, 26, 27, 28],
    [29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40],
    [41, 42, 43, 44, 45, 46, 47, 48],
  ];

  const selectedModules = raw.modules.slice(0, 7).map((mod, mIdx) => {
    const cleanedItems = mod.items.map((it) => ({ ...it, markdown: cleanInPlace(it.markdown) }));
    if (mIdx === 6) {
      cleanedItems.push({
        id: 'web-m7-event-loop',
        type: 'notes',
        title: 'Async JS Architecture: Event Loop, Microtasks & AbortController',
        readMins: 14,
        markdown: WEB_ASYNC_EVENT_LOOP_MD,
      });
    }
    if (webLabs[mIdx]) cleanedItems.push(webLabs[mIdx]);
    const quizId = mIdx === 1 ? 'web-m1-quiz' : `web-m${mIdx}-quiz`;
    const modPools = pickQuestionsByIds(quizBanks, webModuleQuizIds[mIdx] || []);
    const fallback =
      mIdx === 3
        ? [...WEB_TYPING_ASYNC_EXTRA_QUESTIONS, ...WEB_EXTRA_EXAM_QUESTIONS]
        : WEB_EXTRA_EXAM_QUESTIONS;
    cleanedItems.push({
      id: quizId,
      type: 'quiz',
      title: `${mod.title} Comprehensive Quiz`,
      passScore: 75,
      questions: takeUniqueCourseQuestions(quizId, modPools, { idx: 0 }, 12, fallback, seenPrompts),
    });
    return { ...mod, items: cleanedItems };
  });

  selectedModules.push({
    id: 'web-final-review',
    title: 'Quick Web Revision & Final Certification Exam',
    summary: 'Event Loop ordering matrix, Promise combinator comparison, flashcards, and 30-question timed Exam.',
    items: [
      {
        id: 'web-m3-rev',
        type: 'revision',
        title: 'Quick Revision: Event Loop & Promise Cheat Sheet',
        estimatedMins: 12,
        summaryPoints: [
          'Call Stack (sync) -> ALL Microtasks (`Promise.then`, `queueMicrotask`) -> Next Macrotask (`setTimeout`).',
          'Use `Promise.allSettled` when independent API requests must not fail fast.',
          'Validate URL parameters cleanly with `new URLSearchParams(query)` and check `if (!res.ok)` on every `fetch()`.',
          'Prefer semantic HTML (`<button>`, `<main>`) and `textContent` over clickable `<div>` and unsafe `innerHTML`.',
        ],
        referenceTables: [
          {
            id: 'web-comb-table',
            title: 'Promise Combinators at a Glance',
            headers: ['Method', 'Resolves On', 'Rejects On'],
            rows: [
              ['`Promise.all`', 'All fulfill', 'First rejection'],
              ['`Promise.allSettled`', 'All settle', 'Never rejects directly'],
              ['`Promise.race`', 'First fulfillment or rejection', 'First rejection'],
              ['`Promise.any`', 'First fulfillment', 'All reject (`AggregateError`)'],
            ],
          },
        ],
        commonMistakes: [
          {
            mistake: 'Sequential `await fetch(a); await fetch(b);` on independent APIs',
            whyItFails: 'Doubles tail response time unnecessarily.',
            fix: 'Fire concurrently via `await Promise.all([fetch(a), fetch(b)])`.',
          },
          {
            mistake: 'Assuming `fetch(url)` rejects automatically on HTTP 404 or 500',
            whyItFails: '`fetch()` only rejects on network failure or abort; HTTP errors return `res.ok === false`.',
            fix: 'Check `if (!res.ok) throw new Error(...)` before calling `res.json()`.',
          },
          {
            mistake: 'Rebuilding parent `innerHTML` with untrusted strings or active inputs',
            whyItFails: 'Creates XSS injection sinks and destroys focused input state.',
            fix: 'Use `textContent` and targeted DOM element updates.',
          },
        ],
        flashcards: [
          { id: 'web-fc-1', topicTag: 'Event Loop', front: 'What drains between synchronous JS execution and `setTimeout(fn, 0)`?', back: 'The entire Microtask Queue (`Promise.then`, `queueMicrotask`).' },
          { id: 'web-fc-2', topicTag: 'Operators', front: 'Why avoid loose equality `==`?', back: 'Implicit coercion causes bugs like `0 == ""` or `false == []` evaluating true.' },
          { id: 'web-fc-3', topicTag: 'APIs', front: 'How do you abort hung `fetch()` requests deterministically?', back: 'Pass an `AbortController` `signal` cancelled by `setTimeout` + `clearTimeout` in `finally`.' },
          { id: 'web-fc-4', topicTag: 'DOM', front: 'What makes Event Delegation memory-efficient on long lists?', back: 'A single delegated handler on the list container intercepts bubbled child events via `.closest()`.' },
          { id: 'web-fc-5', topicTag: 'Closures', front: 'What is a JavaScript closure?', back: 'An inner function retaining lexical access to variables from its enclosing scope after the outer call exits.' },
          { id: 'web-fc-6', topicTag: 'HTTP', front: 'Difference between HTTP `401` and `403`?', back: '`401` means unauthenticated/invalid credentials; `403` means authenticated identity lacks authorization.' },
          { id: 'web-fc-7', topicTag: 'Immutability', front: 'Does `const cfg = { port: 3000 }` prevent mutating `cfg.port = 80`?', back: 'No — `const` locks variable binding only; use `Object.freeze()` or clone immutably.' },
          { id: 'web-fc-8', topicTag: 'Events', front: 'How do Debouncing and Throttling differ?', back: 'Debouncing waits until activity pauses before firing once; throttling caps invocation frequency during continuous bursts.' },
        ],
      },
      {
        id: 'web-m3-exam',
        type: 'exam',
        title: 'Final Certification Exam: Full-Stack Web & Async JS',
        durationMins: 35,
        passScore: 75,
        questions: takeUniqueCourseQuestions(
          'web-fe',
          [{ questions: WEB_EXTRA_EXAM_QUESTIONS }, ...quizBanks],
          { idx: 0 },
          30,
          WEB_TYPING_ASYNC_EXTRA_QUESTIONS,
          seenPrompts
        ),
      },
    ],
  });

  const totalMins = selectedModules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 12), 0), 0);
  return {
    id: 'web-js-architecture',
    slug: 'modern-js-web-architecture',
    title: 'Full-Stack Web Development Bootcamp',
    track: 'SQL & Data',
    category: 'Web Development',
    level: 'Intermediate',
    description:
      'Complete multi-module web engineering curriculum adapted from Microsoft Web-Dev-For-Beginners: JavaScript foundations, closures, DOM apps, accessibility, browser APIs, async microtask loops, coding labs, 100+ exam questions, and timed Final Exam.',
    estimatedHours: Math.max(22, Math.round(totalMins / 35)),
    instructor: 'Nadia Al-Mansoor',
    instructorInit: 'NA',
    featured: false,
    following: true,
    popularity: 92,
    publishedOrder: 2,
    poster: {
      gradient: 'from-[#2A0815] via-[#6B1230] to-[#3B0B24]',
      accentHex: '#F43F5E',
      secondaryHex: '#E11D48',
      badge: 'WEB DEV · FULL-STACK',
      kicker: 'ASYNC JS · DOM · BROWSER',
      headline: 'Full-Stack Web Dev',
      codeSnippet: 'Web-Dev-For-Beginners',
      motif: 'web',
    },
    attribution: {
      sourceName: 'Adapted from Microsoft Web-Dev-For-Beginners Curriculum',
      sourceUrl: 'https://github.com/microsoft/Web-Dev-For-Beginners',
      license: 'MIT License',
    },
    modules: selectedModules,
  };
}

// ---------- 4. AI-Agents-For-Beginners -> ai-agents ----------
function buildAiAgentsCourse() {
  const raw = JSON.parse(fs.readFileSync(path.join(TMP_DIR, 'ai-agents-ingested.json'), 'utf8'));
  const seenPrompts = new Set();
  const qCursor = { idx: 0 };
  const agentPool = [{ questions: AI_AGENTS_FULL_QUESTIONS }];

  // Group all 19 AI Agents lectures evenly into 5 core modules + Module 6 Review/Final Exam
  const buckets = [
    { id: 'ai-m1', title: 'Agent Foundations, Frameworks & Design Patterns', items: raw.modules.slice(0, 4).flatMap((m) => m.items) },
    { id: 'ai-m2', title: 'Tool Use, Agentic RAG & Trustworthy Systems', items: raw.modules.slice(4, 7).flatMap((m) => m.items) },
    { id: 'ai-m3', title: 'Planning, Multi-Agent Patterns & Metacognition', items: raw.modules.slice(7, 10).flatMap((m) => m.items) },
    { id: 'ai-m4', title: 'Protocols (MCP/A2A), Context Engineering & Memory', items: raw.modules.slice(10, 14).flatMap((m) => m.items) },
    { id: 'ai-m5', title: 'Browser Agents, Local SLMs, Production & Security', items: raw.modules.slice(14).flatMap((m) => m.items) },
  ].filter((b) => b.items.length > 0);

  const labs = {
    0: {
      id: 'ai-m1-lab',
      type: 'lab',
      title: 'Lab 1: Safe Tool-Call Router & Allowlist Validator',
      estimatedMins: 16,
      language: 'python',
      objective:
        'Parse `tool_name arg` calls line by line from stdin; allow ONLY `search` (non-empty query) and `add` (two integer args) formatting `OK:<result>` or `DENIED`.',
      steps: [
        'Reject unknown tool names immediately (strict allowlist `{"search", "add"}`).',
        'For `add a b`, safely parse integer operands with `try / except ValueError` and print `OK:<a+b>`.',
        'For `search <query>`, verify non-empty stripped query and print `OK:query=<q>`.',
      ],
      hints: ['Split lines with `parts = ln.split(maxsplit=1)` or check exact arg count for `add`.'],
      solutionTakeaway: 'Strict tool allowlisting + strict argument typing prevents untrusted prompt-injected invocations.',
      starterCode: `import sys\n\ndef route_tool_call(line: str) -> str:\n    # TODO: enforce allowlist {"add", "search"} cleanly\n    return "DENIED"\n\nif __name__ == "__main__":\n    for ln in [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]:\n        print(route_tool_call(ln))`,
      testCases: [
        { id: 'ai-tc-1', input: 'add 4 9\nsearch vector rag\ndrop_db users\nadd 4 bad', expectedStdout: 'OK:13\nOK:query=vector rag\nDENIED\nDENIED' },
        { id: 'ai-tc-2', input: 'search agentic workflows\nexec rm -rf', expectedStdout: 'OK:query=agentic workflows\nDENIED' },
      ],
    },
    1: {
      id: 'ai-m2-lab',
      type: 'lab',
      title: 'Lab 2: Sliding-Window Word Chunker for RAG',
      estimatedMins: 15,
      language: 'python',
      objective:
        'Given `chunk_size overlap` on line 1 and text words on line 2, split words into chunks advancing by `step = chunk_size - overlap` and print each chunk on its own line.',
      steps: [
        'Compute `step = max(1, size - overlap)`.',
        'Slice `words[i : i + size]` advancing `i += step` cleanly; break once `i + size >= len(words)` after emitting trailing slice.',
        'Print `" ".join(chunk)` per emitted window.',
      ],
      hints: ['Stop immediately once `i + size >= len(words)` so no redundant tiny trailing slice emits.'],
      solutionTakeaway: 'Overlapping chunks preserve cross-boundary sentence context for retrieval embeddings.',
      starterCode: `import sys\n\ndef chunk_words(words: list[str], size: int, overlap: int) -> list[str]:\n    # TODO: yield sliding chunks of words advancing by (size - overlap)\n    return []\n\nif __name__ == "__main__":\n    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n    if len(lines) >= 2:\n        size, overlap = map(int, lines[0].split())\n        words = lines[1].split()\n        for ch in chunk_words(words, size, overlap):\n            print(ch)`,
      testCases: [
        { id: 'ai-m2-tc1', input: '4 1\na b c d e f g', expectedStdout: 'a b c d\nd e f g' },
        { id: 'ai-m2-tc2', input: '3 0\none two three four', expectedStdout: 'one two three\nfour' },
      ],
    },
    3: {
      id: 'ai-m3-lab',
      type: 'lab',
      title: 'Lab 3: Context-Window Budget Trimmer (Newest-First)',
      estimatedMins: 16,
      language: 'python',
      objective:
        'Given max `budget` on line 1 and `msg:cost` tokens on line 2, keep as many LATEST messages (scanning right-to-left) as fit cleanly within total cost `<= budget`, then print their names in original chronological order separated by space (`NONE` if zero fit).',
      steps: [
        'Iterate messages backward accumulating `cost` while `used + cost <= budget`.',
        'Reverse kept messages back into chronological order.',
        'Print `" ".join(kept)` or `"NONE"`.',
      ],
      hints: ['Break on the first oldest item that would overflow `budget` cleanly so contiguous latest window stays intact.'],
      solutionTakeaway: 'Bounded context budgeting keeps prompt latency predictable without truncating system instructions.',
      starterCode: `import sys\n\ndef trim_context(budget: int, items: list[str]) -> str:\n    # TODO: select contiguous newest messages whose sum(cost) <= budget in original order\n    return "NONE"\n\nif __name__ == "__main__":\n    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n    if len(lines) >= 2:\n        print(trim_context(int(lines[0]), lines[1].split()))`,
      testCases: [
        { id: 'ai-m3-tc1', input: '10\nm1:4 m2:3 m3:5 m4:4', expectedStdout: 'm3 m4' },
        { id: 'ai-m3-tc2', input: '2\nm1:5 m2:3', expectedStdout: 'NONE' },
      ],
    },
  };

  const aiModuleIndexMap = [
    [0, 10, 15, 32, 34, 35, 49, 64, 67, 71],
    [1, 2, 3, 4, 6, 9, 11, 28, 38, 43],
    [5, 16, 21, 27, 31, 39, 47, 54, 63, 74],
    [7, 12, 13, 23, 24, 26, 40, 50, 56, 61],
    [8, 19, 25, 29, 30, 41, 42, 46, 58, 65],
  ];

  const modules = buckets.map((b, mIdx) => {
    const cleanedItems = b.items.map((it) => ({ ...it, markdown: cleanInPlace(it.markdown) }));
    if (labs[mIdx]) cleanedItems.push(labs[mIdx]);
    const quizId = `ai-m${mIdx + 1}-quiz`;
    const modPool = selectByIndices(AI_AGENTS_FULL_QUESTIONS, aiModuleIndexMap[mIdx] || []);
    cleanedItems.push({
      id: quizId,
      type: 'quiz',
      title: `${b.title} Exam Check`,
      passScore: 75,
      questions: takeUniqueCourseQuestions(quizId, modPool, { idx: 0 }, 10, AI_AGENTS_FULL_QUESTIONS, seenPrompts),
    });
    return {
      id: b.id,
      title: b.title,
      summary: `University & production agent engineering module covering ${b.title}.`,
      items: cleanedItems,
    };
  });

  modules.push({
    id: 'ai-m5-review',
    title: 'Quick AI Agents Revision & Final Exam',
    summary: 'Agent architecture cheat sheet, RAG & tool-safety flashcards, and 25-question Final Exam.',
    items: [
      {
        id: 'ai-m5-rev',
        type: 'revision',
        title: 'Quick Revision: Agentic Design & Tool Safety Sheet',
        estimatedMins: 14,
        summaryPoints: [
          'Validate every tool name against an explicit allowlist and verify JSON argument schemas before execution.',
          'Agentic RAG combines hybrid lexical+vector search, reranking, and sufficiency critique loops.',
          'Cap autonomous reasoning loops (`max_turns`), enforce token budgets, and confirm irreversible writes.',
          'Keep secrets strictly in the trusted runtime host — never paste API keys or DB passwords inside LLM prompt context.',
        ],
        referenceTables: [
          {
            id: 'ai-patterns-table',
            title: 'Agentic Design Patterns Summary',
            headers: ['Pattern', 'Mechanism', 'When Applied'],
            rows: [
              ['Tool Use', 'Typed function schemas + deterministic routers', 'External APIs, math, DB queries'],
              ['Agentic RAG', 'Hybrid search + rerank + query rewrite', 'Large volatile enterprise docs'],
              ['Multi-Agent', 'Coordinator routing isolated specialized subagents', 'Complex workflows with scoped tools'],
              ['MCP / A2A', 'Standardized tool & agent discovery protocols', 'Cross-framework interoperable tools'],
            ],
          },
        ],
        commonMistakes: [
          {
            mistake: 'Allowing retrieved document text to directly trigger privileged tools unguarded',
            whyItFails: 'Indirect prompt injection inside external docs spoofs attacker instructions.',
            fix: 'Isolate untrusted data blocks, enforce host tool allowlists, and confirm state mutations.',
          },
          {
            mistake: 'Letting the LLM generate its own `Observation` text or perform exact multi-row accounting arithmetic in prose',
            whyItFails: 'Models hallucinate fake tool results and drift numerically across multi-step sums.',
            fix: 'Halt generation at tool invocation, execute real tools deterministically, and inject real results.',
          },
          {
            mistake: 'Sharing one tenant-less vector index across customers guarded only by a system prompt rule',
            whyItFails: 'Prompt injection or fuzzy semantic similarity leaks private documents across tenants.',
            fix: 'Enforce mandatory server-side `tenant_id` metadata filters in the vector store query.',
          },
        ],
        flashcards: [
          { id: 'ai-fc-1', topicTag: 'Safety', front: 'Why strict tool-call schema validation before execution?', back: 'Rejects hallucinated fields, wrong types, or unauthorized parameters cleanly.' },
          { id: 'ai-fc-2', topicTag: 'RAG', front: 'Why add overlap between consecutive document chunks?', back: 'Prevents important clauses straddling chunk cutoffs from losing context.' },
          { id: 'ai-fc-3', topicTag: 'Loops', front: 'What failure occurs without `max_turns` on autonomous loops?', back: 'Infinite reasoning/retry cycles wasting time and tokens.' },
          { id: 'ai-fc-4', topicTag: 'Memory', front: 'Distinguish semantic vs episodic memory.', back: 'Semantic holds general preferences/facts; episodic recalls concrete past execution trajectories.' },
          { id: 'ai-fc-5', topicTag: 'Retrieval', front: 'Why pair BM25 lexical search with dense embeddings?', back: 'BM25 matches exact error codes, IDs, and acronyms that broad semantic embeddings blur.' },
          { id: 'ai-fc-6', topicTag: 'Reranking', front: 'Why run Cross-Encoder reranking only as Stage 2 after Bi-Encoder retrieval?', back: 'Bi-encoders retrieve top-K fast from precomputed vectors; cross-encoders score top-K query+doc pairs accurately.' },
          { id: 'ai-fc-7', topicTag: 'Evals', front: 'What three decomposed metrics evaluate RAG systematically?', back: 'Retrieval Recall@K, Groundedness/Faithfulness to retrieved sources, and End-to-End Task Success.' },
          { id: 'ai-fc-8', topicTag: 'Reliability', front: 'Why make agent write tools idempotent?', back: 'Automatic network retries on timeouts will not duplicate database rows, emails, or payments.' },
        ],
      },
      {
        id: 'ai-m5-exam',
        type: 'exam',
        title: 'Final Certification Exam: AI Agents & LLM Engineering',
        durationMins: 32,
        passScore: 75,
        questions: takeUniqueCourseQuestions(
          'ai-fe',
          remainingByIndices(AI_AGENTS_FULL_QUESTIONS, aiModuleIndexMap),
          { idx: 0 },
          25,
          AI_AGENTS_FULL_QUESTIONS,
          seenPrompts
        ),
      },
    ],
  });

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 12), 0), 0);
  return {
    id: 'ai-agents',
    slug: 'ai-agents-llm-engineering',
    title: 'AI Agents & LLM Engineering',
    track: 'AI & ML',
    category: 'Machine Learning',
    level: 'Intermediate',
    description:
      'Build real autonomous AI agent workflows adapted from Microsoft AI Agents for Beginners (MIT): tool calling, Agentic RAG, planning, MCP/A2A protocols, context engineering, memory, coding labs, flashcards, 5 quizzes, and 25-question Final Exam.',
    estimatedHours: Math.max(20, Math.round(totalMins / 35)),
    instructor: 'Cortex Open Curriculum',
    instructorInit: 'CO',
    featured: true,
    following: true,
    popularity: 97,
    publishedOrder: 9,
    poster: {
      gradient: 'from-[#06161B] via-[#0B2D36] to-[#081F26]',
      accentHex: '#14B8A6',
      secondaryHex: '#0D9488',
      badge: 'AGENTIC AI · 19 LESSONS',
      kicker: 'TOOLS · RAG · MULTI-AGENT',
      headline: 'AI Agents & LLMs',
      codeSnippet: 'ai-agents-for-beginners',
      motif: 'ai',
    },
    attribution: {
      sourceName: 'Adapted from Microsoft AI Agents for Beginners',
      sourceUrl: 'https://github.com/microsoft/ai-agents-for-beginners',
      license: 'MIT License',
    },
    modules,
  };
}

// ---------- 5. OWASP CheatSheetSeries (CC-BY-SA-4.0) -> cyber-security-basics ----------
function buildSecurityCourse() {
  const csDir = path.join(TMP_DIR, 'owasp-cheatsheets', 'cheatsheets');
  const readSheet = (filename) => {
    const raw = fs.readFileSync(path.join(csDir, filename), 'utf8');
    return cleanInPlace(cleanMarkdown(raw, 'https://github.com/OWASP/CheatSheetSeries.git', 'cheatsheets', 'master'));
  };

  const seenPrompts = new Set();
  const sCursor = { idx: 0 };
  const secPool = [{ questions: CYBER_SECURITY_FULL_QUESTIONS }];

  const secModIndices = [
    [0, 1, 4, 18, 48, 49, 51, 57, 61, 79],
    [2, 5, 7, 20, 23, 30, 31, 39, 47, 60],
    [6, 8, 9, 21, 22, 25, 26, 27, 32, 35],
    [3, 10, 11, 15, 16, 28, 36, 37, 38, 65],
    [12, 13, 14, 17, 19, 24, 29, 33, 44, 56],
  ];

  const modules = [
    {
      id: 'sec-m0',
      title: 'Injection Prevention & Canonical Input Validation',
      summary: 'Parameterized SQL queries, dynamic identifier allowlists, input validation, and Unicode/ReDoS safety.',
      items: [
        { id: 'sec-m0-notes', type: 'notes', title: 'OWASP SQL Injection Prevention Guide', readMins: 18, markdown: readSheet('SQL_Injection_Prevention_Cheat_Sheet.md') },
        { id: 'sec-m0b-notes', type: 'notes', title: 'OWASP Input Validation & Allowlist Architecture', readMins: 16, markdown: readSheet('Input_Validation_Cheat_Sheet.md') },
        {
          id: 'sec-m0-quiz',
          type: 'quiz',
          title: 'Injection & Input Validation Check',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sec-m0-q', selectByIndices(CYBER_SECURITY_FULL_QUESTIONS, secModIndices[0]), { idx: 0 }, 10, CYBER_SECURITY_FULL_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'sec-m1',
      title: 'Authentication, Password Storage & Path Confinement',
      summary: 'OWASP Authentication, Argon2id/bcrypt password storage, timing side-channels, and workspace jail checks.',
      items: [
        { id: 'sec-m1-notes', type: 'notes', title: 'OWASP Password Storage (Argon2id, bcrypt, scrypt)', readMins: 18, markdown: readSheet('Password_Storage_Cheat_Sheet.md') },
        { id: 'sec-m1b-notes', type: 'notes', title: 'OWASP Authentication Architecture & MFA', readMins: 22, markdown: readSheet('Authentication_Cheat_Sheet.md') },
        { id: 'sec-m1c-notes', type: 'notes', title: 'OWASP Session Management & Cookie Lifecycle', readMins: 24, markdown: readSheet('Session_Management_Cheat_Sheet.md') },
        {
          id: 'sec-m1-lab',
          type: 'lab',
          title: 'Lab 1: Safe Relative Workspace Path Validator',
          estimatedMins: 15,
          language: 'python',
          objective: 'Normalize POSIX paths read from stdin, reject traversal escaping `/workspace` (`..`, null bytes, leading `/`), and print `SAFE:<normalized>` or `BLOCKED`.',
          steps: ['Reject empty inputs, null bytes `"\\0"`, or leading `/`.', 'Compute `norm = posixpath.normpath(posixpath.join("/workspace", rel))`.', 'Ensure `norm.startswith("/workspace/")` cleanly before returning `SAFE:...`.'],
          hints: ['Remember sibling escapes (`/workspace2/foo`) bypass `.startswith("/workspace")` without trailing slash!'],
          solutionTakeaway: 'Separator-bounded prefix verification guarantees confinement.',
          starterCode: `import posixpath\nimport sys\n\ndef validate_workspace_path(rel: str) -> str:\n    # TODO: reject null bytes and traversal outside /workspace\n    return "BLOCKED"\n\nif __name__ == "__main__":\n    raw = sys.stdin.read().strip()\n    print(validate_workspace_path(raw))`,
          testCases: [
            { id: 'sec-tc-1', input: 'src/app.py', expectedStdout: 'SAFE:/workspace/src/app.py' },
            { id: 'sec-tc-2', input: '../../etc/passwd', expectedStdout: 'BLOCKED' },
          ],
        },
        {
          id: 'sec-m1-quiz',
          type: 'quiz',
          title: 'Auth, Hashing & Session Architecture Check',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sec-m1-q', selectByIndices(CYBER_SECURITY_FULL_QUESTIONS, secModIndices[1]), { idx: 0 }, 10, CYBER_SECURITY_FULL_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'sec-m2',
      title: 'Cryptography at Rest, TLS 1.3 & SSRF Network Guards',
      summary: 'AEAD symmetric cryptography, key management, TLS transport hardening, and canonical egress IP allowlisting.',
      items: [
        { id: 'sec-m2-crypto', type: 'notes', title: 'OWASP Cryptographic Storage & AEAD Ciphers', readMins: 20, markdown: readSheet('Cryptographic_Storage_Cheat_Sheet.md') },
        { id: 'sec-m2-tls', type: 'notes', title: 'OWASP Transport Layer Security (TLS 1.3)', readMins: 24, markdown: readSheet('Transport_Layer_Security_Cheat_Sheet.md') },
        { id: 'sec-m2b-notes', type: 'notes', title: 'OWASP Server-Side Request Forgery (SSRF) Defense', readMins: 18, markdown: readSheet('Server_Side_Request_Forgery_Prevention_Cheat_Sheet.md') },
        {
          id: 'sec-m2-lab',
          type: 'lab',
          title: 'Lab 2: Canonical IPv4/IPv6 Public Egress Filter (SSRF Guard)',
          estimatedMins: 16,
          language: 'python',
          objective: 'Parse candidate IPs via `ipaddress.ip_address()`, printing `ALLOW` ONLY for globally routable public IPs and `BLOCK` for loopback/private/link-local/reserved or malformed strings.',
          steps: ['Parse inside `try / except ValueError`.', 'Reject any non-global, private, loopback, link-local, reserved, or multicast IP.', 'Print `ALLOW` / `BLOCK` per line.'],
          hints: ['Check `ip.is_global and not (ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast)`.'],
          solutionTakeaway: 'Canonical `ipaddress` parsing defeats alternate IP notation bypasses.',
          starterCode: `import ipaddress\nimport sys\n\ndef classify_ip(raw: str) -> str:\n    # TODO: return "ALLOW" only if raw parses as a safe globally routable IP, else "BLOCK"\n    return "BLOCK"\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    for ln in lines:\n        print(classify_ip(ln))`,
          testCases: [
            { id: 'sec-m2-tc1', input: '8.8.8.8\n127.0.0.1\n169.254.169.254\n10.12.0.5', expectedStdout: 'ALLOW\nBLOCK\nBLOCK\nBLOCK' },
            { id: 'sec-m2-tc2', input: '::1\n1.1.1.1\nnot-an-ip', expectedStdout: 'BLOCK\nALLOW\nBLOCK' },
          ],
        },
        {
          id: 'sec-m2-quiz',
          type: 'quiz',
          title: 'Crypto, TLS & SSRF Defense Check',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sec-m2-q', selectByIndices(CYBER_SECURITY_FULL_QUESTIONS, secModIndices[2]), { idx: 0 }, 10, CYBER_SECURITY_FULL_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'sec-m3-browser',
      title: 'Browser Defense: XSS, CSRF & Security Headers',
      summary: 'Context-aware HTML escaping, Synchronizer/Double-Submit CSRF tokens, SameSite, CSP, and CORS/Header hardening.',
      items: [
        { id: 'sec-m2-notes', type: 'notes', title: 'OWASP Cross-Site Scripting (XSS) Prevention', readMins: 22, markdown: readSheet('Cross_Site_Scripting_Prevention_Cheat_Sheet.md') },
        { id: 'sec-m3-csrf', type: 'notes', title: 'OWASP Cross-Site Request Forgery (CSRF) Defense', readMins: 22, markdown: readSheet('Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.md') },
        { id: 'sec-m3-headers', type: 'notes', title: 'OWASP HTTP Security Response Headers', readMins: 16, markdown: readSheet('HTTP_Headers_Cheat_Sheet.md') },
        {
          id: 'sec-m3-lab',
          type: 'lab',
          title: 'Lab 3: Constant-Time HMAC Token & Expiry Verifier',
          estimatedMins: 16,
          language: 'python',
          objective: 'Read `secret`, `now_ts`, then `token_id|exp_ts|hex_sig` lines from stdin; compute `HMAC-SHA256(secret, f"{token_id}|{exp_ts}")`, compare in constant time via `hmac.compare_digest` and verify `int(exp_ts) >= now_ts` -> print `VALID` or `REJECT`.',
          steps: ['Split each line cleanly into 3 parts (`token_id`, `exp_ts`, `sig`) guarding `ValueError`.', 'Check integer expiry `int(exp_ts) >= now_ts`.', 'Compute expected hex digest via `hmac.new(secret.encode(), msg.encode(), hashlib.sha256).hexdigest()` and verify using `hmac.compare_digest`.'],
          hints: ['Never use `expected == sig`; always check BOTH `exp >= now_ts` and `hmac.compare_digest(expected, sig.lower())`.'],
          solutionTakeaway: 'Combining constant-time MAC equality with expiration bounds blocks timing leaks and replay attacks.',
          starterCode: `import hashlib\nimport hmac\nimport sys\n\ndef verify_token(secret: str, now_ts: int, line: str) -> str:\n    # TODO: verify format, exp >= now_ts, and constant-time HMAC-SHA256 signature\n    return "REJECT"\n\nif __name__ == "__main__":\n    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n    if len(lines) >= 3:\n        secret = lines[0]\n        now_ts = int(lines[1])\n        for item in lines[2:]:\n            print(verify_token(secret, now_ts, item))`,
          testCases: [
            {
              id: 'sec-m3-tc1',
              input: 'topsecret\n1000\nu42|1200|50e3fe838993eb9048180c7a773d4ca4b0f9214257ca3865d7fc8bd29c8ef1eb\nu42|900|1111',
              expectedStdout: 'VALID\nREJECT',
            },
            {
              id: 'sec-m3-tc2',
              input: 'key\n500\nbadformat\na|600|0000',
              expectedStdout: 'REJECT\nREJECT',
            },
          ],
        },
        {
          id: 'sec-m3-quiz',
          type: 'quiz',
          title: 'XSS, CSRF, CSP & Webhook MAC Check',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sec-m3-q', selectByIndices(CYBER_SECURITY_FULL_QUESTIONS, secModIndices[3]), { idx: 0 }, 10, CYBER_SECURITY_FULL_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'sec-m4-access',
      title: 'Authorization (IDOR/RBAC), Deserialization & APIs',
      summary: 'Enforcing object/function authorization, avoiding RCE gadget chains, REST API safety, and fail-closed logging.',
      items: [
        { id: 'sec-m4-authz', type: 'notes', title: 'OWASP Authorization Architecture & IDOR Defense', readMins: 16, markdown: readSheet('Authorization_Cheat_Sheet.md') },
        { id: 'sec-m4-deser', type: 'notes', title: 'OWASP Deserialization Vulnerability Prevention', readMins: 18, markdown: readSheet('Deserialization_Cheat_Sheet.md') },
        { id: 'sec-m4-rest', type: 'notes', title: 'OWASP REST Security & API Hardening', readMins: 20, markdown: readSheet('REST_Security_Cheat_Sheet.md') },
        { id: 'sec-m4-err', type: 'notes', title: 'OWASP Error Handling Guide', readMins: 14, markdown: readSheet('Error_Handling_Cheat_Sheet.md') },
        { id: 'sec-m4-log', type: 'notes', title: 'OWASP Security Logging & Log-Injection Defense', readMins: 18, markdown: readSheet('Logging_Cheat_Sheet.md') },
        {
          id: 'sec-m4-quiz',
          type: 'quiz',
          title: 'Access Control, APIs & Observability Check',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sec-m4-q', selectByIndices(CYBER_SECURITY_FULL_QUESTIONS, secModIndices[4]), { idx: 0 }, 10, CYBER_SECURITY_FULL_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'sec-m3',
      title: 'Quick Security Revision & Final Certification Exam',
      summary: 'High-yield OWASP control matrix, active-recall flashcards, and 25-question comprehensive timed Final Exam.',
      items: [
        {
          id: 'sec-m3-rev',
          type: 'revision',
          title: 'Quick Revision: OWASP Top-10 Defense & Crypto Matrix',
          estimatedMins: 14,
          summaryPoints: [
            'SQLi -> Parameterized queries (`?` / `$1`). Dynamic identifiers -> Strict allowlist.',
            'Passwords -> Salted Argon2id/scrypt. Signature checks -> `hmac.compare_digest`.',
            'SSRF -> Block RFC1918/loopback/link-local `169.254.169.254` canonically.',
            'Sessions -> `HttpOnly`, `Secure`, `SameSite=Lax|Strict` cookies + CSRF tokens + session rotation on login.',
          ],
          referenceTables: [
            {
              id: 'sec-owasp-table',
              title: 'Vulnerability Class -> Primary Structural Control',
              headers: ['Class', 'Hazard', 'Defense'],
              rows: [
                ['SQL Injection', 'Data treated as SQL syntax', 'Prepared bound placeholders + identifier allowlists'],
                ['Password Cracking', 'Fast GPU offline guesses', 'Salted Argon2id memory-hard KDF'],
                ['XSS Cookie Theft', 'Untrusted scripts read session ID', '`HttpOnly` + context-aware encoding + CSP'],
                ['Path Traversal', 'Unsanitized `..` exits jail root', 'Canonical normalization + `/root/` trailing boundary'],
                ['IDOR / BOLA', 'Missing ownership check on object ID', 'Server-side `owner_id = current_user.id` query scoping'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Using naive `resolved.startswith("/workspace")` without separator check',
              whyItFails: 'Sibling paths like `/workspace_admin/key` satisfy `/workspace`.',
              fix: 'Verify `norm.startswith("/workspace/")`.',
            },
            {
              mistake: 'Checking `!url.startsWith("http://127.")` for SSRF URLs',
              whyItFails: 'Decimal, hex, IPv6-mapped (`::ffff:127.0.0.1`), and HTTP 302 redirects bypass string matching.',
              fix: 'Parse resolved IPs via `ipaddress` and re-validate every redirect hop.',
            },
            {
              mistake: 'Reusing an IV/nonce with the same key under `AES-GCM`',
              whyItFails: 'Leaks XOR plaintext differences and breaks GHASH authentication key security.',
              fix: 'Generate fresh unique random/monotonic 96-bit nonces per encryption.',
            },
          ],
          flashcards: [
            { id: 'sec-fc-1', topicTag: 'Timing', front: 'Why use `hmac.compare_digest` instead of `==`?', back: 'Constant-time equality prevents attackers deducing matching prefix bytes via latency measurement.' },
            { id: 'sec-fc-2', topicTag: 'SSRF', front: 'What cloud target sits at `169.254.169.254`?', back: 'The link-local instance metadata service often holding cloud IAM credentials.' },
            { id: 'sec-fc-3', topicTag: 'Auth', front: 'Which 3 cookie attributes harden web session tokens?', back: '`HttpOnly`, `Secure`, and `SameSite=Lax` or `Strict`.' },
            { id: 'sec-fc-4', topicTag: 'SQL', front: 'How do you handle dynamic `ORDER BY` sort direction safely?', back: 'Map request values against a fixed allowlist dictionary (`{"asc": "ASC", "desc": "DESC"}`).' },
            { id: 'sec-fc-5', topicTag: 'Crypto', front: 'Why avoid AES-ECB mode on multi-block structured data?', back: 'Identical plaintext blocks encrypt to identical ciphertext blocks, leaking structure.' },
            { id: 'sec-fc-6', topicTag: 'JWT', front: 'What defeats JWT Algorithm Confusion (`alg=none` or RSA-as-HMAC)?', back: 'Explicitly pin expected verification algorithms (`algorithms=["RS256"]`) server-side.' },
            { id: 'sec-fc-7', topicTag: 'Sessions', front: 'How do you prevent Session Fixation after login?', back: 'Regenerate/rotate the session identifier immediately upon authentication.' },
            { id: 'sec-fc-8', topicTag: 'Randomness', front: 'Why use `secrets` instead of `random` for API/reset tokens?', back: '`random` uses predictable Mersenne Twister; `secrets` uses the OS CSPRNG.' },
          ],
        },
        {
          id: 'sec-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: Cyber Security Fundamentals',
          durationMins: 32,
          passScore: 75,
          questions: takeUniqueCourseQuestions('sec-fe', remainingByIndices(CYBER_SECURITY_FULL_QUESTIONS, secModIndices), { idx: 0 }, 25, CYBER_SECURITY_FULL_QUESTIONS, seenPrompts),
        },
      ],
    },
  ];

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 12), 0), 0);
  return {
    id: 'cyber-security-basics',
    slug: 'applied-crypto-secure-systems',
    title: 'Cyber Security Fundamentals & OWASP Defense',
    track: 'Systems & C++',
    category: 'Cyber Security',
    level: 'Intermediate',
    description:
      'Complete 16-chapter application security curriculum adapted from OWASP CheatSheetSeries (CC-BY-SA-4.0): SQLi, input validation, authentication, Argon2id, sessions, AEAD crypto, TLS 1.3, XSS, CSRF, RBAC/IDOR, SSRF, deserialization, logging, 3 Python security labs, and 75-question exam suite.',
    estimatedHours: Math.max(20, Math.round(totalMins / 35)),
    instructor: 'Julian Hayes',
    instructorInit: 'JH',
    featured: false,
    following: false,
    popularity: 86,
    publishedOrder: 1,
    poster: {
      gradient: 'from-[#0A0B24] via-[#1B1F54] to-[#0D1030]',
      accentHex: '#6366F1',
      secondaryHex: '#4F46E5',
      badge: 'SECURITY · OWASP',
      kicker: 'APPSEC · CRYPTO · SSRF',
      headline: 'Fundamentals of Cyber Security',
      codeSnippet: 'OWASP CheatSheetSeries',
      motif: 'security',
    },
    attribution: {
      sourceName: 'Adapted from OWASP Cheat Sheet Series',
      sourceUrl: 'https://github.com/OWASP/CheatSheetSeries',
      license: 'CC BY-SA 4.0',
    },
    modules,
  };
}

const targets = [
  ['applied-machine-learning-foundations.json', buildMlCourse()],
  ['statistical-thinking-data-pipelines.json', buildDataScienceCourse()],
  ['modern-js-web-architecture.json', buildWebCourse()],
  ['ai-agents-llm-engineering.json', buildAiAgentsCourse()],
  ['applied-crypto-secure-systems.json', buildSecurityCourse()],
];

for (const [fn, data] of targets) {
  const outPath = path.join(OUT_DIR, fn);
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2), 'utf8');
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Built public/courses/${fn}: ${data.modules.length} modules, ${data.modules.flatMap((m) => m.items).length} items, ${kb} KB`);
}
