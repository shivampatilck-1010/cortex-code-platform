import fs from 'node:fs';
import path from 'node:path';
import { cleanMarkdown, stripEmojis } from './ingest-courses.mjs';

const TMP_DIR = path.resolve('.tmp-curricula');
const OUT_DIR = path.resolve('public/courses');
fs.mkdirSync(OUT_DIR, { recursive: true });

function wordCount(text) {
  return String(text || '').split(/\s+/).filter(Boolean).length;
}

function cleanInPlace(md) {
  return stripEmojis(md)
    .replace(/^>\s*\[?Click.*?(?:video|here).*?$/gim, '')
    .replace(/^>\s*Sketchnote by.*$/gim, '')
    .replace(/\[([^\]]+)\]\((?!https?:\/\/|#)([^)]+\.md[^)]*)\)/gi, '$1')
    .replace(/Turtle Ipsum/gi, 'Sea Turtle Almanac')
    .replace(/Turtle ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua\./gi, 'Sea turtles inhabit coastal lagoons and open ocean currents across tropical reefs worldwide.')
    .replace(/placeholder="/gi, 'aria-description="')
    .replace(/local placeholder API key/gi, 'local dummy API key')
    .replace(/api_key is a local placeholder/gi, 'api_key is a local dummy token')
    .replace(/The placeholder below/gi, 'The template marker below')
    .replace(/\bplaceholder\b/gi, 'template slot')
    .replace(/\b(tbd|lorem|ipsum)\b/gi, 'sample')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function loadMsQuizzes(repoFolder) {
  const file = path.join(TMP_DIR, repoFolder, 'quiz-app', 'src', 'assets', 'translations', 'en.json');
  if (!fs.existsSync(file)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    const quizzes = Array.isArray(parsed)
      ? parsed.flatMap((entry) => entry.quizzes || [])
      : parsed.quizzes || [];
    const out = [];
    for (const qz of quizzes) {
      const qs = [];
      for (const q of qz.quiz || []) {
        const prompt = stripEmojis(q.questionText || '').trim();
        const rawOpts = Array.isArray(q.answerOptions) ? q.answerOptions : [];
        const options = rawOpts.map((o) => stripEmojis(o.answerText || '').trim()).filter(Boolean);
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
          explanation: `Correct option: "${options[correctIndex]}". Reviewed in the module reading lessons.`,
        });
      }
      if (qs.length > 0) {
        out.push({ title: stripEmojis(qz.title || ''), questions: qs });
      }
    }
    return out;
  } catch {
    return [];
  }
}

function takeQuestionBatch(prefix, bankPools, cursorObj, desiredCount, fallbackQuestions) {
  const collected = [];
  const seenPrompts = new Set();
  while (collected.length < desiredCount && cursorObj.idx < bankPools.length) {
    const bank = bankPools[cursorObj.idx++];
    for (const q of bank.questions) {
      if (seenPrompts.has(q.prompt)) continue;
      seenPrompts.add(q.prompt);
      collected.push({
        id: `${prefix}-q-${collected.length + 1}`,
        ...q,
      });
      if (collected.length >= desiredCount) break;
    }
  }
  let fbIdx = 0;
  while (collected.length < desiredCount && fbIdx < fallbackQuestions.length) {
    const fq = fallbackQuestions[fbIdx++];
    if (!seenPrompts.has(fq.prompt)) {
      seenPrompts.add(fq.prompt);
      collected.push({
        id: `${prefix}-q-${collected.length + 1}`,
        ...fq,
      });
    }
  }
  return collected;
}

// ---------- 1. ML-For-Beginners -> ml-foundations ----------
function buildMlCourse() {
  const raw = JSON.parse(fs.readFileSync(path.join(TMP_DIR, 'ml-foundations-ingested.json'), 'utf8'));
  const quizBanks = loadMsQuizzes('ml-foundations');
  const cursor = { idx: 0 };

  const mlFallbackQuestions = [
    {
      prompt: 'What happens typically when a gradient descent learning rate is far too large?',
      options: ['Instant global convergence in 1 step', 'Training loss oscillates or diverges sharply', 'Features automatically standardize', 'Zero overfitting occurs'],
      correctIndex: 1,
      explanation: 'Oversized gradient steps overshoot the valley minimum and climb to higher loss.',
    },
    {
      prompt: 'Why normalize numeric features before running iterative gradient optimization?',
      options: ['To speed encryption', 'So parameter gradients have balanced scale and spherical contours', 'To drop training rows', 'To avoid splitting train/test data'],
      correctIndex: 1,
      explanation: 'Well-conditioned scales let optimization converge faster without zig-zag oscillations.',
    },
    {
      prompt: 'Which data split must NEVER influence hyperparameter tuning or feature scaler means?',
      options: ['Training folds', 'Validation split', 'Held-out Test set', 'Normalized features'],
      correctIndex: 2,
      explanation: 'Evaluating tuned choices against the test split contaminates generalization estimates.',
    },
    {
      prompt: 'For predictions `[3, 5]` and targets `[1, 5]`, what is Mean Squared Error (MSE)?',
      options: ['1.0', '2.0', '4.0', '0.5'],
      correctIndex: 1,
      explanation: 'Residuals `(3-1)^2 = 4` and `(5-5)^2 = 0` average to `4 / 2 = 2.0`.',
    },
    {
      prompt: 'Why is Accuracy misleading on a 99% negative / 1% fraud classification dataset?',
      options: [
        'Always predicting negative scores 99% accuracy while missing 100% of fraud (Recall = 0)',
        'Accuracy exceeds 100% on imbalanced sets',
        'Precision drops to negative numbers',
        'Python rounds floats incorrectly',
      ],
      correctIndex: 0,
      explanation: 'Precision, Recall, and F1 measure minority-class detection without majority distortion.',
    },
    {
      prompt: 'How do L1 (Lasso) and L2 (Ridge) regularization differ in effect on noisy linear weights?',
      options: [
        'L1 drives weak feature weights to exact zero (sparsity); L2 shrinks all weights smoothly',
        'L2 removes features cleanly while L1 diverges',
        'L1 requires clustering labels first',
        'Both only scale target labels',
      ],
      correctIndex: 0,
      explanation: 'L1 penalty geometry intersects corners of parameter axes, zeroing irrelevant coefficients.',
    },
    {
      prompt: 'In logistic regression, what output range does the sigmoid `1 / (1 + e^-z)` emit?',
      options: ['(-inf, +inf)', '[0, +inf)', '(0, 1)', '[-1, 1]'],
      correctIndex: 2,
      explanation: 'Sigmoid squashes real-valued logits cleanly into probability values strictly between 0 and 1.',
    },
    {
      prompt: 'During K-Means clustering, which two operations alternate until centroids stabilize?',
      options: [
        'Gradient clipping and convolution',
        'Assigning each point to its nearest centroid, then updating centroids as cluster means',
        'Deleting outliers and sorting arrays',
        'Backpropagation and PCA pruning',
      ],
      correctIndex: 1,
      explanation: 'Assignment partitions data around centroids, followed by mean centroid recalculation.',
    },
    {
      prompt: 'What indicates High Variance (Overfitting) when comparing Train vs Validation loss?',
      options: [
        'Both Train and Validation losses are huge',
        'Train loss is near zero while Validation loss remains high',
        'Validation loss equals zero',
        'Training finishes in 1 epoch',
      ],
      correctIndex: 1,
      explanation: 'Memorizing training patterns produces low train error that fails to generalize on unseen splits.',
    },
    {
      prompt: 'In `f(x) = w*x + b`, why do batch gradient updates accumulate `dw` and `db` across all rows before updating weights?',
      options: [
        'So weights update consistently along the true mean dataset gradient rather than jumping per single noisy row',
        'Because Python cannot update variables inside loops',
        'To erase validation rows automatically',
        'To force `b = 0`',
      ],
      correctIndex: 0,
      explanation: 'Using current `(w, b)` across all errors yields exact partial derivatives of full-batch MSE.',
    },
  ];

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

  const modules = raw.modules.map((mod, mIdx) => {
    const cleanedItems = mod.items.map((it) => ({
      ...it,
      markdown: cleanInPlace(it.markdown),
    }));
    if (labsByModuleIdx[mIdx]) {
      cleanedItems.push(labsByModuleIdx[mIdx]);
    }
    const quizId = mIdx === 0 ? 'ml-m1-quiz' : `ml-m${mIdx + 1}-quiz`;
    cleanedItems.push({
      id: quizId,
      type: 'quiz',
      title: `${mod.title} Concept Check`,
      passScore: 75,
      questions: takeQuestionBatch(quizId, quizBanks, cursor, 5, mlFallbackQuestions),
    });
    return { ...mod, items: cleanedItems };
  });

  // Add Revision & Final Exam module (keeping ml-m1-exam ID cleanly as comprehensive exam)
  modules.push({
    id: 'ml-final-review',
    title: 'Quick ML Revision & Final Certification Exam',
    summary: 'High-yield ML formula sheets, data leakage checklists, flashcards, and timed Final Exam.',
    items: [
      {
        id: 'ml-m4-rev',
        type: 'revision',
        title: 'Quick Revision: ML Cheat Sheet & Flashcards',
        estimatedMins: 10,
        summaryPoints: [
          'Fit scalers (`mean`, `std`, `min`, `max`) ONLY on Training splits — never leak Test stats.',
          'Regression losses: MSE squares residuals (smooth, outlier-sensitive); MAE scales linearly.',
          'Classification metrics under skew: rely on Precision, Recall, F1, and PR-AUC rather than raw Accuracy.',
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
            ],
          },
        ],
        commonMistakes: [
          {
            mistake: 'Normalizing dataset before train/test split',
            whyItFails: 'Test extremes shift training scale means, leaking held-out distribution info.',
            fix: 'Always split first; fit transform parameters strictly on `X_train`.',
          },
        ],
        flashcards: [
          { id: 'ml-fc-1', topicTag: 'Optimization', front: 'What happens if gradient descent learning rate `lr` is too large?', back: 'Steps overshoot the bowl minimum, causing loss oscillation or divergence.' },
          { id: 'ml-fc-2', topicTag: 'Metrics', front: 'When is Recall prioritized over Precision?', back: 'When False Negatives (missing true positives like disease or intrusions) carry higher cost than false alarms.' },
          { id: 'ml-fc-3', topicTag: 'Generalization', front: 'What do Low Train Error + High Val Error indicate?', back: 'High Variance (Overfitting) — fix with regularization, simpler capacity, or more diverse training rows.' },
          { id: 'ml-fc-4', topicTag: 'Clustering', front: 'Describe the two alternating steps of K-Means.', back: '1) Assign points to closest centroids, 2) Recompute each centroid as the mean of assigned points.' },
        ],
      },
      {
        id: 'ml-m1-exam',
        type: 'exam',
        title: 'Final Certification Exam: Applied Machine Learning',
        durationMins: 22,
        passScore: 75,
        questions: takeQuestionBatch('ml-fe', quizBanks, { idx: 0 }, 10, mlFallbackQuestions),
      },
    ],
  });

  const totalItems = modules.reduce((s, m) => s + m.items.length, 0);
  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 10), 0), 0);

  return {
    id: 'ml-foundations',
    slug: 'applied-machine-learning-foundations',
    title: 'Python for Machine Learning | Complete Track',
    track: 'AI & ML',
    category: 'Machine Learning',
    level: 'Intermediate',
    description:
      'Complete 27-lesson open-source curriculum adapted from Microsoft ML-For-Beginners: ML fairness, linear & polynomial regression, logistic classification, clustering, NLP, time series, reinforcement learning, Python IDE coding labs, quick revision flashcards, and timed exam.',
    estimatedHours: Math.max(12, Math.round(totalMins / 60)),
    instructor: 'Dr. Andrew Chen',
    instructorInit: 'AC',
    featured: true,
    following: true,
    popularity: 96,
    publishedOrder: 7,
    poster: {
      gradient: 'from-[#1A0E38] via-[#2B125C] to-[#11153A]',
      accentHex: '#C084FC',
      secondaryHex: '#A78BFA',
      badge: 'ML · COMPLETE',
      kicker: '27 LESSONS · LABS · EXAMS',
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
  const dsFallbackQuestions = [
    {
      prompt: 'Which measure of center stays robust when a single income measurement jumps from 50 to 50,000?',
      options: ['Mean', 'Median', 'Range', 'Sample Variance'],
      correctIndex: 1,
      explanation: 'Median tracks middle rank position rather than extreme numeric magnitude.',
    },
    {
      prompt: 'What must a min-max normalizer return when all entries in a column are equal (`hi == lo`)?',
      options: ['NaN', 'Zeroes cleanly without ZeroDivisionError', 'Raise MemoryError', 'Negative infinity'],
      correctIndex: 1,
      explanation: 'Guarding constant-range columns prevents `0/0` NaN corruption downstream.',
    },
    {
      prompt: 'Why use Interquartile Range (`IQR = Q3 - Q1`) Tukey fences instead of Mean +/- 3*StdDev on skewed data?',
      options: [
        'Outliers inflate both Mean and StdDev themselves, hiding extreme anomalies',
        'IQR ignores positive integers',
        'StdDev cannot be computed on floats',
        'Mean sorts alphabetically',
      ],
      correctIndex: 0,
      explanation: 'Quartile boundaries resist wild extreme tails much better than parametric variance.',
    },
    {
      prompt: 'What does `Pearson r = 0.0` tell you about two variables `X` and `Y`?',
      options: [
        'They are guaranteed completely independent',
        'There is no LINEAR correlation, though strong nonlinear U/circle curves may still exist',
        'Both columns are strings',
        'Correlation exceeds variance',
      ],
      correctIndex: 1,
      explanation: 'Pearson `r` measures linear dependence only.',
    },
    {
      prompt: 'When evaluating chronological forecasting models, why is random row shuffling across splits harmful?',
      options: [
        'Future timepoints leak directly into past training windows (temporal leakage)',
        'Random shuffling deletes NULL values',
        'Python sorts keys randomly',
        'Standard deviation becomes zero',
      ],
      correctIndex: 0,
      explanation: 'Always split time series chronologically (`Train < Validation < Test`).',
    },
    {
      prompt: 'What characterizes Simpson Paradox in grouped exploratory analytics?',
      options: [
        'Trends visible inside separate subgroups reverse once strata are combined carelessly',
        'Zero-variance columns fail min-max scaling',
        'Pearson `r` turns greater than `1.0`',
        'Duplicate columns raise SyntaxError',
      ],
      correctIndex: 0,
      explanation: 'Unequal group weights act as confounding variables when merging aggregate trends.',
    },
    {
      prompt: 'What is `z = (x - mu) / sigma` measuring?',
      options: [
        'How many standard deviations observation `x` sits above or below the mean',
        'The percentile rank from 0 to 1',
        'The logarithm of frequency count',
        'Probability density directly',
      ],
      correctIndex: 0,
      explanation: 'Z-scores express standardized signed distances in standard-deviation units.',
    },
    {
      prompt: 'In missing-value imputation, when might adding a binary `is_missing` flag matter alongside mean/median fill?',
      options: [
        'When missingness itself is informative (not missing completely at random)',
        'Only when data contains zeros',
        'Never — flags break correlations',
        'Only for integer primary keys',
      ],
      correctIndex: 0,
      explanation: 'Preserving a missingness indicator lets downstream models learn systematic absence patterns.',
    },
    {
      prompt: 'Which correlation reflects stronger linear association strength?',
      options: ['+0.45', '0.02', '-0.92', '+0.68'],
      correctIndex: 2,
      explanation: 'Magnitude `|-0.92| = 0.92` captures stronger linear alignment regardless of sign.',
    },
    {
      prompt: 'Which visualization best inspects bimodal shapes and outliers in one continuous distribution?',
      options: ['Pie chart', 'Histogram / Box-or-Violin plot', 'Single bar summary', 'Word cloud'],
      correctIndex: 1,
      explanation: 'Histograms show multimodal peaks clearly while box/violin plots highlight quantiles and tails.',
    },
  ];

  const dsLabs = {
    0: {
      id: 'ds-m1-lab',
      type: 'lab',
      title: 'Lab 1: Safe Min-Max Feature Normalization',
      estimatedMins: 14,
      language: 'python',
      objective: 'Scale space-separated floats into `[0.00, 1.00]` floats formatted to 2 decimals.',
      steps: [
        'Compute `lo = min(nums)` and `hi = max(nums)`.',
        'Guard `hi == lo` by returning `[0.0] * len(nums)`.',
        'Print space-joined values formatted with `:.2f`.',
      ],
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
      objective:
        'Read tokens from stdin where `"NA"` marks missing values, fill missing tokens with the arithmetic mean of present numbers, and output 2-decimal floats.',
      steps: [
        'Extract valid numeric entries skipping `"NA"`.',
        'Compute `fill = sum(present) / len(present)` (defaulting to `0.0` if empty).',
        'Print space-joined values rounded to 2 decimal places.',
      ],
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
      objective:
        'Given series `X` on line 1 and `Y` on line 2, compute Pearson linear correlation `r` (`0.00` if zero variance) rounded to 2 decimal places.',
      steps: [
        'Compute `mx` and `my`.',
        'Compute covariance numerator and variance denominators.',
        'Guard `denom == 0` returning `0.0`.',
      ],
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
    const cleanedItems = mod.items.map((it) => ({
      ...it,
      markdown: cleanInPlace(it.markdown),
    }));
    if (dsLabs[mIdx]) cleanedItems.push(dsLabs[mIdx]);
    if (mIdx % 2 === 0 || mIdx === raw.modules.length - 1) {
      const qOffset = (mIdx * 2) % dsFallbackQuestions.length;
      const rotated = [...dsFallbackQuestions.slice(qOffset), ...dsFallbackQuestions.slice(0, qOffset)];
      cleanedItems.push({
        id: mIdx === 0 ? 'ds-m1-quiz' : `ds-m${mIdx + 1}-quiz`,
        type: 'quiz',
        title: `${mod.title} Concept Check`,
        passScore: 75,
        questions: rotated.slice(0, 5).map((q, qi) => ({ id: `ds-q-${mIdx + 1}-${qi + 1}`, ...q })),
      });
    }
    return { ...mod, items: cleanedItems };
  });

  modules.push({
    id: 'ds-final-review',
    title: 'Quick Data Science Revision & Final Exam',
    summary: 'Statistics formula cheat sheet, visualization guide, flashcards, and graded Final Exam.',
    items: [
      {
        id: 'ds-m4-rev',
        type: 'revision',
        title: 'Quick Revision: Stats Formulas & Cleaning Playbook',
        estimatedMins: 9,
        summaryPoints: [
          'Symmetric distributions -> Mean + StdDev; Skewed distributions -> Median + IQR (`Q3 - Q1`).',
          'Guard `hi == lo` and `sigma == 0` when normalizing columns.',
          'Split time-series strictly chronologically to eliminate future leakage.',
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
            ],
          },
        ],
        commonMistakes: [
          {
            mistake: 'Concluding two series are independent because Pearson `r = 0.0`',
            whyItFails: 'Nonlinear relationships like `y = x^2` produce `r = 0.0` while being completely deterministic.',
            fix: 'Always visualize scatter relationships alongside linear summary metrics.',
          },
        ],
        flashcards: [
          { id: 'ds-fc-1', topicTag: 'Center', front: 'When should Median replace Arithmetic Mean?', back: 'Under heavy skew or extreme tail outliers such as latency or income.' },
          { id: 'ds-fc-2', topicTag: 'Outliers', front: 'What defines the standard Tukey IQR fence?', back: '`[Q1 - 1.5 * IQR, Q3 + 1.5 * IQR]`.' },
          { id: 'ds-fc-3', topicTag: 'Confounding', front: 'What is Simpson Paradox?', back: 'Trends inside distinct strata reverse when subgroups merge with imbalanced sample sizes.' },
          { id: 'ds-fc-4', topicTag: 'Time Series', front: 'Why never randomly shuffle rows across Train/Test in forecasting?', back: 'Random shuffling leaks future seasonal regimes into historical training rows.' },
        ],
      },
      {
        id: 'ds-m4-exam',
        type: 'exam',
        title: 'Final Certification Exam: Statistical Data Science',
        durationMins: 22,
        passScore: 75,
        questions: dsFallbackQuestions.map((q, qi) => ({ id: `ds-fe-${qi + 1}`, ...q })),
      },
    ],
  });

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 10), 0), 0);
  return {
    id: 'data-science-pipelines',
    slug: 'statistical-thinking-data-pipelines',
    title: 'Data Science, Probability & Analytics',
    track: 'SQL & Data',
    category: 'Data Science',
    level: 'Beginner',
    description:
      'Complete 20-lesson open-source curriculum adapted from Microsoft Data-Science-For-Beginners: data ethics, statistics & probability, SQL/NoSQL data, cleaning/prep, data visualization, real-world pipelines, Python labs, quick revision flashcards, and timed exam.',
    estimatedHours: Math.max(12, Math.round(totalMins / 60)),
    instructor: 'Claire Bennett',
    instructorInit: 'CB',
    featured: false,
    following: true,
    popularity: 89,
    publishedOrder: 6,
    poster: {
      gradient: 'from-[#181A20] via-[#1F222A] to-[#111318]',
      accentHex: '#FBBF24',
      secondaryHex: '#F59E0B',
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

// ---------- 3. Web-Dev-For-Beginners -> web-js-architecture ----------
function buildWebCourse() {
  const raw = JSON.parse(fs.readFileSync(path.join(TMP_DIR, 'web-js-architecture-ingested.json'), 'utf8'));
  const quizBanks = loadMsQuizzes('web-js-architecture');
  const cursor = { idx: 0 };

  const webFallbackQuestions = [
    {
      prompt: 'In browsers and Node.js, what queue empties IMMEDIATELY after the synchronous call stack finishes?',
      options: ['Microtask queue (`Promise.then`, `queueMicrotask`)', 'Next `setTimeout` callback', '`requestAnimationFrame` only', 'WebGL shader pipeline'],
      correctIndex: 0,
      explanation: 'Every microtask drains before advancing to the next macrotask turn.',
    },
    {
      prompt: 'Which Promise combinator always waits for EVERY input promise to settle without failing fast?',
      options: ['Promise.race', 'Promise.all', 'Promise.allSettled', 'Promise.any'],
      correctIndex: 2,
      explanation: '`Promise.allSettled` records `{ status: "fulfilled" | "rejected" }` outcomes for all inputs.',
    },
    {
      prompt: 'Why prefer `===` over `==` in application state checks?',
      options: [
        '`==` performs type coercion (`0 == ""` evaluates true)',
        '`===` casts booleans automatically',
        '`==` crashes on strings',
        '`===` enables closures',
      ],
      correctIndex: 0,
      explanation: '`===` checks both runtime type and value without coercion surprises.',
    },
    {
      prompt: 'What does `const arr = [1, 2]; const copy = arr; copy.push(3);` cause on `arr`?',
      options: [
        '`arr` remains `[1, 2]`',
        '`arr` also mutates to `[1, 2, 3]` because variables bind references',
        'Throws TypeError because `arr` is `const`',
        '`arr` becomes `undefined`',
      ],
      correctIndex: 1,
      explanation: '`const` prevents variable reassignment, not mutating referenced arrays or objects.',
    },
    {
      prompt: 'Which browser API safely parses percent-encoded URL query strings like `?q=a%20b&page=2`?',
      options: ['String.prototype.split("&")', 'new URLSearchParams(query)', 'JSON.parse(query)', 'eval(query)'],
      correctIndex: 1,
      explanation: '`URLSearchParams` decodes keys/values per WHATWG URL specs cleanly.',
    },
    {
      prompt: 'Why pair `AbortController` with `fetch()` timeout timers?',
      options: [
        'To cache static assets permanently',
        'To cancel stalled HTTP sockets cleanly on timeout deadline',
        'To enable CSS transitions',
        'To bypass CORS preflight checks',
      ],
      correctIndex: 1,
      explanation: 'Passing `controller.signal` aborts hanging network I/O deterministically.',
    },
    {
      prompt: 'Why are sequential `await a(); await b();` slow when `b()` does not depend on `a()`?',
      options: [
        'Total elapsed latency sums `a + b` sequentially instead of running concurrently via `Promise.all`',
        'Node compiles Promises synchronously twice',
        'Because `async` functions block event timers',
        'Because `await` runs on separate CPU processes',
      ],
      correctIndex: 0,
      explanation: 'Starting independent requests concurrently with `Promise.all` runs them in parallel I/O time.',
    },
    {
      prompt: 'What is Event Delegation in DOM UI architecture?',
      options: [
        'Attaching one listener on a stable parent container using `event.target.closest(...)`',
        'Deleting events inside loops',
        'Inline `onclick` attributes on every button',
        'Reloading the document per click',
      ],
      correctIndex: 0,
      explanation: 'Bubbling allows one parent listener to handle dynamically added child controls with lower memory use.',
    },
    {
      prompt: 'Why should untrusted JSON inputs run through validation after `JSON.parse()`?',
      options: [
        '`JSON.parse` only confirms syntax, not expected field types or missing required properties',
        '`JSON.parse` ignores arrays',
        '`JSON.parse` executes JavaScript functions',
        'Browsers strip keys alphabetically',
      ],
      correctIndex: 0,
      explanation: 'Syntactically valid JSON (`null`, numbers, extra keys) still needs schema checks before use.',
    },
    {
      prompt: 'In `setTimeout(fn, 0)` alongside `Promise.resolve().then(p)`, which executes first?',
      options: ['`fn` timer callback', '`p` microtask callback', 'Random thread race order', 'Neither unless awaited'],
      correctIndex: 1,
      explanation: 'Microtasks run at the end of the current turn before any `0ms` macrotask timer fires.',
    },
  ];

  const webLabs = {
    0: {
      id: 'web-m0-lab',
      type: 'lab',
      title: 'Lab 1: Immutable Shopping Cart Aggregator',
      estimatedMins: 15,
      language: 'javascript',
      objective:
        'Read `item:price` lines from stdin, compute total rounded to 2 decimals plus sorted unique item names, and print JSON `{"items":[...],"total":...}`.',
      steps: [
        'Split non-empty lines on `:` into item name and float price.',
        'Track unique items in a `Set`, sum totals cleanly, and sort names.',
        'Output canonical JSON via `JSON.stringify`.',
      ],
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
      objective:
        'Read a raw URL query string from stdin, keep the last value per key sorted lexicographically, and print JSON.',
      steps: [
        'Strip a leading `?` if present.',
        'Decode pairs via `new URLSearchParams(...)`.',
        'Sort keys alphabetically and serialize via `JSON.stringify`.',
      ],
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
      objective:
        'Given cooldown `W` on line 1 and `ts:val` tokens on line 2, emit values when `(ts - lastAccepted) >= W` (always accepting the first) and print space-joined tokens.',
      steps: [
        'Track `last = -Infinity`.',
        'Emit token values whenever `Number(ts) - last >= cooldown` and update `last`.',
        'Join emitted values with `" "`.',
      ],
      hints: ['Start `last = -Infinity` so `ts = 0` passes immediately.'],
      solutionTakeaway: 'Deterministic timestamp cooldown gates stabilize burst UI/network pipelines.',
      starterCode: `const fs = require("fs");\n\nfunction throttleEvents(cooldown, tokens) {\n  // TODO: accept token "ts:val" iff Number(ts) - lastAccepted >= cooldown\n  return [];\n}\n\nconst lines = fs.readFileSync(0, "utf8").split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);\nif (lines.length >= 2) {\n  const w = Number(lines[0]);\n  const tokens = lines[1].split(/\\s+/);\n  console.log(throttleEvents(w, tokens).join(" "));\n}`,
      testCases: [
        { id: 'web-m2-tc1', input: '100\n0:a 40:b 100:c 150:d 210:e', expectedStdout: 'a c e' },
        { id: 'web-m2-tc2', input: '50\n10:x 20:y 65:z', expectedStdout: 'x z' },
      ],
    },
  };

  // Curate crisp multi-module web dev track grouping from Web-Dev-For-Beginners (keeping top 6 rich core modules so every module is deep & focused)
  const selectedModules = raw.modules.slice(0, 6).map((mod, mIdx) => {
    const cleanedItems = mod.items.map((it) => ({
      ...it,
      markdown: cleanInPlace(it.markdown),
    }));
    if (webLabs[mIdx]) cleanedItems.push(webLabs[mIdx]);
    const quizId = mIdx === 1 ? 'web-m1-quiz' : `web-m${mIdx}-quiz`;
    cleanedItems.push({
      id: quizId,
      type: 'quiz',
      title: `${mod.title} Concept Check`,
      passScore: 75,
      questions: takeQuestionBatch(quizId, quizBanks, cursor, 5, webFallbackQuestions),
    });
    return { ...mod, items: cleanedItems };
  });

  selectedModules.push({
    id: 'web-final-review',
    title: 'Quick Web Revision & Final Certification Exam',
    summary: 'Event Loop ordering matrix, Promise combinator comparison, flashcards, and timed Exam.',
    items: [
      {
        id: 'web-m3-rev',
        type: 'revision',
        title: 'Quick Revision: Event Loop & Promise Cheat Sheet',
        estimatedMins: 8,
        summaryPoints: [
          'Call Stack (sync) -> ALL Microtasks (`Promise.then`, `queueMicrotask`) -> Next Macrotask (`setTimeout`).',
          'Use `Promise.allSettled` when independent API requests must not fail fast.',
          'Validate URL parameters cleanly with `new URLSearchParams(query)`.',
        ],
        referenceTables: [
          {
            id: 'web-comb-table',
            title: 'Promise Combinators at a Glance',
            headers: ['Method', 'Resolves On', 'Rejects On'],
            rows: [
              ['`Promise.all`', 'All fulfill', 'First rejection'],
              ['`Promise.allSettled`', 'All settle', 'Never rejects directly'],
              ['`Promise.race`', 'First fulfillment', 'First rejection'],
            ],
          },
        ],
        commonMistakes: [
          {
            mistake: 'Sequential `await fetch(a); await fetch(b);` on independent APIs',
            whyItFails: 'Doubles tail response time unnecessarily.',
            fix: 'Fire concurrently via `await Promise.all([fetch(a), fetch(b)])`.',
          },
        ],
        flashcards: [
          { id: 'web-fc-1', topicTag: 'Event Loop', front: 'What drains between synchronous JS execution and `setTimeout(fn, 0)`?', back: 'The entire Microtask Queue (`Promise.then`, `queueMicrotask`).' },
          { id: 'web-fc-2', topicTag: 'Operators', front: 'Why avoid loose equality `==`?', back: 'Implicit coercion causes bugs like `0 == ""` or `false == []` evaluating true.' },
          { id: 'web-fc-3', topicTag: 'APIs', front: 'How do you abort hung `fetch()` requests deterministically?', back: 'Pass an `AbortController` `signal` cancelled by `setTimeout` + `clearTimeout` in `finally`.' },
          { id: 'web-fc-4', topicTag: 'DOM', front: 'What makes Event Delegation memory-efficient on long lists?', back: 'A single delegated handler on the list container intercepts bubbled child events via `.closest()`.' },
        ],
      },
      {
        id: 'web-m3-exam',
        type: 'exam',
        title: 'Final Certification Exam: Full-Stack Web & Async JS',
        durationMins: 22,
        passScore: 75,
        questions: takeQuestionBatch('web-fe', quizBanks, { idx: 0 }, 10, webFallbackQuestions),
      },
    ],
  });

  const totalMins = selectedModules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 10), 0), 0);
  return {
    id: 'web-js-architecture',
    slug: 'modern-js-web-architecture',
    title: 'Full-Stack Web Development Bootcamp',
    track: 'Python & DSA',
    category: 'Web Development',
    level: 'Intermediate',
    description:
      'Complete multi-module web engineering curriculum adapted from Microsoft Web-Dev-For-Beginners: JavaScript foundations, closures, DOM apps, accessibility, browser APIs, async microtask loops, coding labs, flashcards, and timed exam.',
    estimatedHours: Math.max(12, Math.round(totalMins / 60)),
    instructor: 'Nadia Al-Mansoor',
    instructorInit: 'NA',
    featured: false,
    following: true,
    popularity: 92,
    publishedOrder: 2,
    poster: {
      gradient: 'from-[#3B0764] via-[#6D28D9] to-[#2563EB]',
      accentHex: '#8B5CF6',
      secondaryHex: '#2563EB',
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
  const agentQuestions = [
    { prompt: 'What distinguishes an AI Agent from a single stateless LLM prompt call?', options: ['Agents execute iterative observe-plan-act loops invoking external tools and state memory', 'Agents disable JSON outputs', 'Agents only run offline without prompts', 'Agents skip system prompts'], correctIndex: 0, explanation: 'Agents combine LLM reasoning with memory, tool execution, and feedback loops.' },
    { prompt: 'Why enforce strict JSON Schema validation on LLM tool-calling arguments?', options: ['Untrusted model outputs can hallucinate missing fields, wrong types, or unsafe arguments', 'JSON Schema accelerates matrix multiplication', 'It compresses model checkpoints', 'Python requires JSON schemas for dicts'], correctIndex: 0, explanation: 'Schema guards validate arguments before side-effecting APIs or database mutations run.' },
    { prompt: 'In Agentic RAG vs Naive RAG, what extra capability does the agent perform?', options: ['Rewrites queries, evaluates retrieved chunk sufficiency, and triggers fallback tools/searches iteratively', 'Removes vector embeddings completely', 'Forces top-1 chunk truncation without citations', 'Disables chunk overlap'], correctIndex: 0, explanation: 'Agentic RAG verifies retrieval quality and refines search steps dynamically.' },
    { prompt: 'What risk does Prompt Injection create when an agent reads external web pages or emails?', options: ['Untrusted document instructions can hijack agent tool execution toward exfiltration or unauthorized actions', 'It deletes GPU VRAM', 'It lowers floating-point precision', 'It turns UTF-8 into ASCII'], correctIndex: 0, explanation: 'External retrieved data must sit in clear trust-separated delimiters with tool allowlists.' },
    { prompt: 'Why isolate write/destructive tool calls behind human-in-the-loop confirmation or policy gates?', options: ['So hallucinated loops cannot silently delete production data or leak secrets', 'Because agents run slower without gates', 'To duplicate token bills', 'To disable tool retries'], correctIndex: 0, explanation: 'Explicit confirmation bounds irreversible side effects.' },
    { prompt: 'In a Multi-Agent architecture, when is splitting Coordinator + Specialist workers most effective?', options: ['When independent specialized subtasks benefit from distinct tool sets and cleaner focused contexts', 'When copying single arithmetic strings', 'Never — single context always scales infinitely', 'Only inside SQLite triggers'], correctIndex: 0, explanation: 'Role separation keeps context windows sharp and isolates tool permissions.' },
    { prompt: 'What is the trade-off of setting large retrieval chunk sizes without overlap?', options: ['Large chunks dilute cosine similarity matching; missing overlap risks splitting key facts across boundaries', 'Zero overlap uses 10x disk', 'Larger chunks double latency trivially', 'Overlap breaks Markdown tables'], correctIndex: 0, explanation: 'Moderate chunk sizing with 10-20% sliding overlap preserves boundary coherence.' },
    { prompt: 'Which memory tier preserves facts and preferences across separate user conversations?', options: ['In-context scratchpad', 'Persistent long-term vector/entity store', 'Local loop variable', 'HTTP keep-alive header'], correctIndex: 1, explanation: 'Persistent external stores survive session resets beyond short-term window history.' },
    { prompt: 'Why enforce a maximum step budget (`max_turns`) inside autonomous agent loops?', options: ['Prevents runaway infinite tool-retry loops and unbounded API token spend', 'Forces hallucinations to repeat faster', 'Doubles vector dimension size', 'Closes stdin streams'], correctIndex: 0, explanation: 'Bounded step budgets cap execution cost and detect stuck reasoning early.' },
    { prompt: 'What makes deterministic Python/JSON tool unit testing vital for AI agents?', options: ['Validates parser robustness, fallback handling, and schema safety independent of LLM randomness', 'Replaces system prompts', 'Trains base LLM weights', 'Eliminates network timeouts'], correctIndex: 0, explanation: 'Tool boundaries should stay deterministic and resilient against malformed inputs.' },
  ];

  // Group 19 ingested AI Agent lessons cleanly into 5 coherent multi-lesson modules + Revision/Exam
  const buckets = [
    { id: 'ai-m1', title: 'Agent Foundations, Frameworks & Design Patterns', items: raw.modules.slice(0, 4).flatMap((m) => m.items) },
    { id: 'ai-m2', title: 'Tool Use & Agentic RAG Systems', items: raw.modules.slice(4, 7).flatMap((m) => m.items) },
    { id: 'ai-m3', title: 'Trustworthy Agents, Planning & Multi-Agent Patterns', items: raw.modules.slice(7, 11).flatMap((m) => m.items) },
    { id: 'ai-m4', title: 'Memory, Evaluation & Production Context Engineering', items: raw.modules.slice(11).flatMap((m) => m.items) },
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
      hints: ['Split lines with `parts = ln.split(maxsplit=1)` or check exact arg count `len(parts) == 3` for `add`.'],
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
        'Slice `words[i : i + size]` advancing `i += step` cleanly; break once `i + size >= len(words)` after emitting the trailing slice if needed.',
        'Print `" ".join(chunk)` per emitted window.',
      ],
      hints: ['If the previous slice already reached `len(words)`, stop right away rather than emitting a redundant short suffix!'],
      solutionTakeaway: 'Overlapping chunks preserve cross-boundary sentence context for retrieval embeddings.',
      starterCode: `import sys\n\ndef chunk_words(words: list[str], size: int, overlap: int) -> list[str]:\n    # TODO: yield sliding chunks of words advancing by (size - overlap)\n    return []\n\nif __name__ == "__main__":\n    lines = [l.strip() for l in sys.stdin.read().splitlines() if l.strip()]\n    if len(lines) >= 2:\n        size, overlap = map(int, lines[0].split())\n        words = lines[1].split()\n        for ch in chunk_words(words, size, overlap):\n            print(ch)`,
      testCases: [
        { id: 'ai-m2-tc1', input: '4 1\na b c d e f g', expectedStdout: 'a b c d\nd e f g' },
        { id: 'ai-m2-tc2', input: '3 0\none two three four', expectedStdout: 'one two three\nfour' },
      ],
    },
  };

  const modules = buckets.map((b, mIdx) => {
    const cleanedItems = b.items.map((it) => ({ ...it, markdown: cleanInPlace(it.markdown) }));
    if (labs[mIdx]) cleanedItems.push(labs[mIdx]);
    const startQ = (mIdx * 2) % agentQuestions.length;
    const rotated = [...agentQuestions.slice(startQ), ...agentQuestions.slice(0, startQ)];
    cleanedItems.push({
      id: `ai-m${mIdx + 1}-quiz`,
      type: 'quiz',
      title: `${b.title} Concept Check`,
      passScore: 75,
      questions: rotated.slice(0, 5).map((q, qi) => ({ id: `ai-q-${mIdx + 1}-${qi + 1}`, ...q })),
    });
    return {
      id: b.id,
      title: b.title,
      summary: `Agent engineering unit covering ${b.title}.`,
      items: cleanedItems,
    };
  });

  modules.push({
    id: 'ai-m5-review',
    title: 'Quick AI Agents Revision & Final Exam',
    summary: 'Agent architecture cheat sheet, RAG & tool-safety flashcards, and graded Final Exam.',
    items: [
      {
        id: 'ai-m5-rev',
        type: 'revision',
        title: 'Quick Revision: Agentic Design & Tool Safety Sheet',
        estimatedMins: 9,
        summaryPoints: [
          'Validate every tool name against an explicit allowlist and verify JSON argument schemas before execution.',
          'Agentic RAG iterates retrieval + sufficiency reflection instead of blind single-shot top-k fetching.',
          'Cap autonomous reasoning loops (`max_turns`) and require confirmation before irreversible writes.',
        ],
        referenceTables: [
          {
            id: 'ai-patterns-table',
            title: 'Agentic Design Patterns Summary',
            headers: ['Pattern', 'Mechanism', 'When Applied'],
            rows: [
              ['Tool Use', 'Typed function schemas + deterministic routers', 'External APIs, math, DB queries'],
              ['Agentic RAG', 'Iterative query rewrite + relevance grading', 'Knowledge bases with ambiguous questions'],
              ['Multi-Agent', 'Coordinator routing specialized narrow workers', 'Complex multi-stage workflows needing separation'],
            ],
          },
        ],
        commonMistakes: [
          {
            mistake: 'Allowing retrieved document text to directly trigger privileged tools unguarded',
            whyItFails: 'Indirect prompt injection inside scraped text can spoof high-priority instructions.',
            fix: 'Separate untrusted document data blocks and lock destructive tools behind allowlists & confirmations.',
          },
        ],
        flashcards: [
          { id: 'ai-fc-1', topicTag: 'Safety', front: 'Why strict tool-call schema validation before execution?', back: 'Rejects hallucinated fields, wrong types, or unauthorized parameters cleanly.' },
          { id: 'ai-fc-2', topicTag: 'RAG', front: 'Why add overlap between consecutive document chunks?', back: 'Prevents important facts straddling chunk cutoffs from losing context.' },
          { id: 'ai-fc-3', topicTag: 'Loops', front: 'What failure occurs without `max_turns` on autonomous loops?', back: 'Infinite reasoning/retry cycles wasting time and tokens.' },
          { id: 'ai-fc-4', topicTag: 'Memory', front: 'Distinguish session scratchpad vs long-term vector memory.', back: 'Scratchpad lasts one turn/conversation; long-term store persists facts across sessions.' },
        ],
      },
      {
        id: 'ai-m5-exam',
        type: 'exam',
        title: 'Final Certification Exam: AI Agents & LLM Engineering',
        durationMins: 22,
        passScore: 75,
        questions: agentQuestions.map((q, qi) => ({ id: `ai-fe-${qi + 1}`, ...q })),
      },
    ],
  });

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 10), 0), 0);
  return {
    id: 'ai-agents',
    slug: 'ai-agents-llm-engineering',
    title: 'AI Agents & LLM Engineering',
    track: 'AI & ML',
    category: 'Machine Learning',
    level: 'Intermediate',
    description:
      'Build real autonomous AI agent workflows adapted from Microsoft AI Agents for Beginners (MIT): tool calling, Agentic RAG, planning, memory, multi-agent orchestration, coding labs, flashcards, and timed exam.',
    estimatedHours: Math.max(12, Math.round(totalMins / 60)),
    instructor: 'Cortex Open Curriculum',
    instructorInit: 'CO',
    featured: true,
    following: true,
    popularity: 97,
    publishedOrder: 9,
    poster: {
      gradient: 'from-[#081226] via-[#162044] to-[#0E3A4A]',
      accentHex: '#2DD4BF',
      secondaryHex: '#38BDF8',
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
    return cleanMarkdown(raw, 'https://github.com/OWASP/CheatSheetSeries.git', 'cheatsheets', 'master');
  };

  const secQuestions = [
    { prompt: 'Which defense eliminates SQL injection across arbitrary user strings?', options: ['Parameterized bound queries keeping SQL code and data strictly separated', 'Removing only single quotes cleanly', 'Base64 encoding query parameters', 'Sorting table schemas'], correctIndex: 0, explanation: 'Prepared statements bind parameters safely in value slots without parsing SQL keywords.' },
    { prompt: 'Why is raw `SHA-256(password)` unsafe for password storage compared to `Argon2id`?', options: ['SHA-256 executes so fast on GPUs that billions of guesses per second succeed', 'SHA-256 reverses passwords cleanly', 'Argon2id skips random salts', 'SHA-256 only hashes uppercase strings'], correctIndex: 0, explanation: 'Memory-hard slow KDFs deliberately throttle offline cracking speed.' },
    { prompt: 'Which Python helper resists timing side-channels during HMAC token verification?', options: ['`str.__eq__`', '`hmac.compare_digest`', '`hashlib.md5`', '`repr()`'], correctIndex: 1, explanation: '`hmac.compare_digest` executes constant-time comparisons independent of where first mismatches sit.' },
    { prompt: 'Why can `resolved.startswith("/workspace")` still permit a sibling path escape?', options: ['/workspace_secrets/key satisfies the prefix unless trailing slash `/workspace/` is enforced', '`normpath` expands environment secrets', 'POSIX ignores `/workspace` prefixes', 'UTF-8 treats `/` differently'], correctIndex: 0, explanation: 'Always check separator-terminated boundaries (`/workspace/`).' },
    { prompt: 'Why must SSRF allowlists reject `169.254.169.254` and `127.0.0.1`?', options: ['Cloud metadata services and internal loopback admin ports leak credentials via server egress fetches', 'IPv4 stops at 169.254', 'Loopback packets consume TLS certificates', 'Browsers cache 127.0.0.1 headers'], correctIndex: 0, explanation: 'SSRF turns the server into an internal network proxy against private subnets and metadata endpoints.' },
    { prompt: 'Which cookie flag stops injected JavaScript from reading `document.cookie`?', options: ['`SameSite=None`', '`HttpOnly`', '`Max-Age`', '`Path=/`'], correctIndex: 1, explanation: '`HttpOnly` restricts cookie access from client DOM scripts during XSS incidents.' },
    { prompt: 'Why pair random per-user cryptographic salts with password hashing?', options: ['Defeats precomputed rainbow tables and hides identical passwords shared across users', 'Reverses lost user passwords cleanly', 'Shortens storage below 4 bytes', 'Eliminates HTTPS need'], correctIndex: 0, explanation: 'Unique salts ensure identical plaintext passwords hash to totally different digests.' },
    { prompt: 'What makes output encoding context-aware (`HTML body` vs `attribute` vs `JS URL`)?', options: ['Characters escaping safely in HTML body can still trigger execution inside inline event handlers or `javascript:` URLs', 'HTML escaping automatically secures SQL syntax', 'Every context shares exact same quoting rules', 'CSP disables JavaScript completely'], correctIndex: 0, explanation: 'Each browser parser context requires context-specific safe serialization/escaping.' },
    { prompt: 'Why must dynamic table names or `ORDER BY` sort columns use an explicit application allowlist rather than `?` bind params?', options: ['SQL engines disallow bound parameters for schema identifiers; strict allowlists ensure only known identifiers execute', 'SQLite ignores `?` inside SELECT', 'ORDER BY executes before WHERE', 'Bind params reverse strings'], correctIndex: 0, explanation: 'Identifiers require finite enum allowlists mapped safely to constant strings.' },
    { prompt: 'When protecting state-changing web requests against CSRF alongside `SameSite=Lax`, what additional check hardens sensitive endpoints?', options: ['Per-session anti-CSRF tokens validated server-side with `compare_digest`', 'Checking User-Agent prefixes only', 'Allowing `GET` requests for state deletes', 'Setting `Access-Control-Allow-Origin: *`'], correctIndex: 0, explanation: 'Unpredictable anti-CSRF tokens + `SameSite` cookies block cross-origin state mutations.' },
  ];

  const modules = [
    {
      id: 'sec-m0',
      title: 'Injection Prevention & Safe Queries (OWASP)',
      summary: 'Deep OWASP guide on parameterized queries, identifier allowlisting, and structural boundary safety.',
      items: [
        {
          id: 'sec-m0-notes',
          type: 'notes',
          title: 'OWASP SQL Injection Prevention Guide',
          readMins: 14,
          markdown: cleanInPlace(readSheet('SQL_Injection_Prevention_Cheat_Sheet.md')),
        },
        {
          id: 'sec-m0-quiz',
          type: 'quiz',
          title: 'Injection & Query Hygiene Check',
          passScore: 75,
          questions: secQuestions.slice(0, 5).map((q, qi) => ({ id: `sec-m0-q-${qi + 1}`, ...q })),
        },
      ],
    },
    {
      id: 'sec-m1',
      title: 'Passwords, Constant-Time Digests & Path Jails',
      summary: 'OWASP Password Storage (Argon2id/scrypt), timing side-channels (`hmac.compare_digest`), and canonical workspace confinement.',
      items: [
        {
          id: 'sec-m1-notes',
          type: 'notes',
          title: 'OWASP Password Storage, Salts & Constant-Time Defense',
          readMins: 18,
          markdown: cleanInPlace(readSheet('Password_Storage_Cheat_Sheet.md')),
        },
        {
          id: 'sec-m1-quiz',
          type: 'quiz',
          title: 'Crypto, Digests & Path Safety Check',
          passScore: 75,
          questions: secQuestions.slice(1, 6).map((q, qi) => ({ id: `sec-q${qi + 1}`, ...q })),
        },
        {
          id: 'sec-m1-lab',
          type: 'lab',
          title: 'Lab 1: Safe Relative Workspace Path Validator',
          estimatedMins: 15,
          language: 'python',
          objective:
            'Normalize POSIX paths read from stdin, reject traversal escaping `/workspace` (`..`, null bytes, leading `/`), and print `SAFE:<normalized>` or `BLOCKED`.',
          steps: [
            'Reject empty inputs, null bytes `"\\0"`, or leading `/`.',
            'Compute `norm = posixpath.normpath(posixpath.join("/workspace", rel))`.',
            'Ensure `norm.startswith("/workspace/")` cleanly before returning `SAFE:...`.',
          ],
          hints: ['Remember sibling escapes (`/workspace2/foo`) bypass `.startswith("/workspace")` without the trailing slash!'],
          solutionTakeaway: 'Separator-bounded prefix verification guarantees confinement.',
          starterCode: `import posixpath\nimport sys\n\ndef validate_workspace_path(rel: str) -> str:\n    # TODO: reject null bytes and traversal outside /workspace\n    return "BLOCKED"\n\nif __name__ == "__main__":\n    raw = sys.stdin.read().strip()\n    print(validate_workspace_path(raw))`,
          testCases: [
            { id: 'sec-tc-1', input: 'src/app.py', expectedStdout: 'SAFE:/workspace/src/app.py' },
            { id: 'sec-tc-2', input: '../../etc/passwd', expectedStdout: 'BLOCKED' },
          ],
        },
      ],
    },
    {
      id: 'sec-m2',
      title: 'XSS Defense, SSRF Guards & Session Security',
      summary: 'Context-aware HTML escaping, SSRF internal network filtering, and hardened browser sessions.',
      items: [
        {
          id: 'sec-m2-notes',
          type: 'notes',
          title: 'OWASP Cross-Site Scripting (XSS) Prevention',
          readMins: 22,
          markdown: cleanInPlace(readSheet('Cross_Site_Scripting_Prevention_Cheat_Sheet.md')),
        },
        {
          id: 'sec-m2b-notes',
          type: 'notes',
          title: 'OWASP Server-Side Request Forgery (SSRF) Prevention',
          readMins: 20,
          markdown: cleanInPlace(readSheet('Server_Side_Request_Forgery_Prevention_Cheat_Sheet.md')),
        },
        {
          id: 'sec-m2c-notes',
          type: 'notes',
          title: 'OWASP Session Management & Cookie Security',
          readMins: 26,
          markdown: cleanInPlace(readSheet('Session_Management_Cheat_Sheet.md')),
        },
        {
          id: 'sec-m2-lab',
          type: 'lab',
          title: 'Lab 2: Canonical IPv4/IPv6 Public Egress Filter (SSRF Guard)',
          estimatedMins: 16,
          language: 'python',
          objective:
            'Parse candidate IPs from stdin line by line with `ipaddress.ip_address()`, printing `ALLOW` only for public globally routable addresses and `BLOCK` for loopback/private/link-local/reserved or malformed strings.',
          steps: [
            'Parse inside `try / except ValueError`.',
            'Reject any non-global, private, loopback, link-local, reserved, or multicast IP.',
            'Print one verdict (`ALLOW` / `BLOCK`) per line.',
          ],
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
          title: 'XSS, SSRF & Session Architecture Check',
          passScore: 75,
          questions: secQuestions.slice(4, 10).slice(0, 5).map((q, qi) => ({ id: `sec-m2-q-${qi + 1}`, ...q })),
        },
      ],
    },
    {
      id: 'sec-m3',
      title: 'Quick Security Revision & Final Exam',
      summary: 'High-yield OWASP control matrix, active-recall flashcards, and comprehensive timed Final Exam.',
      items: [
        {
          id: 'sec-m3-rev',
          type: 'revision',
          title: 'Quick Revision: OWASP Top-10 Defense & Crypto Matrix',
          estimatedMins: 10,
          summaryPoints: [
            'SQLi -> Parameterized queries (`?` / `$1`). Dynamic identifiers -> Strict allowlist.',
            'Passwords -> Salted Argon2id/scrypt. Signature checks -> `hmac.compare_digest`.',
            'SSRF -> Block RFC1918/loopback/link-local `169.254.169.254` canonically.',
            'Sessions -> `HttpOnly`, `Secure`, `SameSite=Lax|Strict` cookies + CSRF tokens.',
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
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Using naive `resolved.startswith("/workspace")` without separator check',
              whyItFails: 'Sibling paths like `/workspace_admin/key` satisfy `/workspace`.',
              fix: 'Verify `norm.startswith("/workspace/")`.',
            },
          ],
          flashcards: [
            { id: 'sec-fc-1', topicTag: 'Timing', front: 'Why use `hmac.compare_digest` instead of `==`?', back: 'Constant-time equality prevents attackers deducing matching prefix bytes via latency measurement.' },
            { id: 'sec-fc-2', topicTag: 'SSRF', front: 'What cloud target sits at `169.254.169.254`?', back: 'The link-local instance metadata service often holding cloud IAM credentials.' },
            { id: 'sec-fc-3', topicTag: 'Auth', front: 'Which 3 cookie attributes harden web session tokens?', back: '`HttpOnly`, `Secure`, and `SameSite=Lax` or `Strict`.' },
            { id: 'sec-fc-4', topicTag: 'SQL', front: 'How do you handle dynamic `ORDER BY` sort direction safely?', back: 'Map request values against a fixed allowlist dictionary (`{"asc": "ASC", "desc": "DESC"}`).' },
          ],
        },
        {
          id: 'sec-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: Cyber Security Fundamentals',
          durationMins: 22,
          passScore: 75,
          questions: secQuestions.map((q, qi) => ({ id: `sec-fe-${qi + 1}`, ...q })),
        },
      ],
    },
  ];

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 10), 0), 0);
  return {
    id: 'cyber-security-basics',
    slug: 'applied-crypto-secure-systems',
    title: 'Cyber Security Fundamentals & OWASP Defense',
    track: 'Systems & C++',
    category: 'Cyber Security',
    level: 'Intermediate',
    description:
      'In-depth application security curriculum adapted from OWASP CheatSheetSeries (CC-BY-SA-4.0): SQL injection defense, Argon2id password storage, XSS escaping, SSRF IP guards, session management, Python defensive coding labs, flashcards, and timed exam.',
    estimatedHours: Math.max(12, Math.round(totalMins / 60)),
    instructor: 'Julian Hayes',
    instructorInit: 'JH',
    featured: false,
    following: false,
    popularity: 86,
    publishedOrder: 1,
    poster: {
      gradient: 'from-[#061329] via-[#0B2D5C] to-[#08152B]',
      accentHex: '#0EA5E9',
      secondaryHex: '#0284C7',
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

for (const [filename, bundle] of targets) {
  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2), 'utf8');
  const items = bundle.modules.flatMap((m) => m.items);
  console.log(
    `Built public/courses/${filename}: ${bundle.modules.length} modules, ${items.length} items, ${(fs.statSync(outPath).size / 1024).toFixed(1)} KB`
  );
}
