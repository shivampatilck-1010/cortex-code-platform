import type { Course } from '@/types/learn';

export const dataScienceCourse: Course = {
  id: 'data-science-pipelines',
  slug: 'statistical-thinking-data-pipelines',
  title: 'Statistical Thinking & Data Cleaning Pipelines',
  track: 'SQL & Data',
  category: 'Data Science',
  level: 'Beginner',
  description:
    'Learn exploratory data science from scratch: data taxonomy, robust summary statistics, IQR outlier detection, deterministic normalization pipelines, Bayes & correlation vs causation, rolling window smoothing, quick revision sheets, and final exam.',
  estimatedHours: 14,
  instructor: 'Claire Bennett',
  instructorInit: 'CB',
  featured: false,
  following: true,
  popularity: 89,
  publishedOrder: 6,
  poster: {
    gradient: 'from-[#0D1C24] via-[#112B38] to-[#081217]',
    accentHex: '#22D3EE',
    secondaryHex: '#0284C7',
    badge: 'DATA SCIENCE · STATS',
    kicker: 'DISTRIBUTIONS · IQR · SIGNALS',
    headline: 'Stats & Cleaning Pipelines',
    codeSnippet: 'z = (x - mean) / std_dev',
    motif: 'data',
  },
  attribution: {
    sourceName: 'Adapted from Microsoft Data-Science-For-Beginners & OpenStax Statistics',
    sourceUrl: 'https://github.com/microsoft/Data-Science-For-Beginners',
    license: 'MIT License',
  },
  modules: [
    {
      id: 'ds-m1',
      title: 'Summary Statistics, Skew & Normalization',
      summary:
        'Understand data scales from scratch, compare mean vs median under heavy skew, and normalize columns safely.',
      items: [
        {
          id: 'ds-m1-notes',
          type: 'notes',
          title: 'From Scratch: Mean vs. Median, IQR & Min-Max Normalization',
          readMins: 9,
          tldr: [
            'Heavy right skew pulls the arithmetic mean upward; median captures the true middle rank.',
            'Spread should pair with center: pair Mean with Standard Deviation (`sigma`), and Median with Interquartile Range (`IQR = Q3 - Q1`).',
            'Zero-range series (`max == min`) must be guarded during min-max scaling to avoid division by zero.',
          ],
          sections: [
            {
              id: 'median-vs-mean',
              heading: 'Choosing Skew-Resilient Summary Metrics',
              paragraphs: [
                'Raw tabular numbers have no inherent meaning until you verify scale and distribution shape. In skewed telemetry datasets such as API tail latency or household income, a single extreme outlier (`950 ms` vs `[12, 15, 18, 22]`) multiplies the mean upward while leaving the sorted median at `18`.',
              ],
              table: {
                caption: 'Summary Center & Spread Pairings',
                headers: ['Distribution Shape', 'Recommended Center', 'Recommended Spread', 'Outlier Resistance'],
                rows: [
                  ['Symmetric bell curve', 'Mean', 'Standard Deviation', 'Low (sensitive to extremes)'],
                  ['Skewed or heavy-tailed', 'Median (`P50`)', 'IQR (`Q3 - Q1`)', 'High (rank-based percentiles)'],
                  ['Categorical counts', 'Mode', 'Unique cardinality', 'High'],
                ],
              },
              codeBlock: {
                filename: 'median_check.py',
                language: 'python',
                runnableInIde: true,
                code: `vals = sorted([12, 15, 18, 22, 950])
print("mean:", sum(vals) / len(vals))
print("median:", vals[len(vals) // 2])`,
              },
            },
          ],
          keyTakeaways: [
            'Guard normalization denominators against constant-value columns (`hi == lo`).',
          ],
        },
        {
          id: 'ds-m1-quiz',
          type: 'quiz',
          title: 'Exploratory Statistics Quiz',
          passScore: 75,
          questions: [
            {
              id: 'ds-q1',
              prompt: 'Which measure of center stays stable when one measurement jumps from 50 to 50,000?',
              options: ['Mean', 'Median', 'Range', 'Variance'],
              correctIndex: 1,
              explanation: 'Median depends only on ordinal middle position rather than extreme magnitude.',
            },
            {
              id: 'ds-q2',
              prompt: 'What should a min-max scaler return when all values in a column are identical?',
              options: ['NaN for every entry', 'Zeroes cleanly without dividing by zero', 'Raise MemoryError', 'Negative infinity'],
              correctIndex: 1,
              explanation: 'Returning `0.0` when `hi == lo` prevents ZeroDivisionError and `NaN` propagation.',
            },
          ],
        },
        {
          id: 'ds-m1-lab',
          type: 'lab',
          title: 'Lab 1: Safe Min-Max Feature Normalization',
          estimatedMins: 14,
          language: 'python',
          objective: 'Scale space-separated floats into `[0.00, 1.00]` floats formatted to 2 decimals.',
          steps: [
            'Compute `lo = min(nums)` and `hi = max(nums)`.',
            'Guard `hi == lo` by returning `[0.0] * len(nums)`.',
            'Format space-joined output rounded to 2 decimal places.',
          ],
          hints: [
            'Formula for each element: `(x - lo) / (hi - lo)`.',
          ],
          solutionTakeaway:
            'Explicit zero-span handling makes production preprocessing deterministic across degenerate single-value columns.',
          starterCode: `import sys

def normalize_series(nums: list[float]) -> list[float]:
    # TODO: return scaled values in [0, 1] handling constant lists safely
    return nums

if __name__ == "__main__":
    raw = sys.stdin.read().strip()
    if raw:
        nums = [float(x) for x in raw.split()]
        print(" ".join(f"{v:.2f}" for v in normalize_series(nums)))`,
          testCases: [
            {
              id: 'ds-tc-1',
              input: '10 20 30',
              expectedStdout: '0.00 0.50 1.00',
            },
            {
              id: 'ds-tc-2',
              input: '5 5 5',
              expectedStdout: '0.00 0.00 0.00',
            },
          ],
        },
      ],
    },
    {
      id: 'ds-m2',
      title: 'Missingness, Outliers & Z-Score Pipelines',
      summary:
        'Handle missing values cleanly (`MCAR`/`MAR`), spot Tukey fences (`1.5 * IQR`), and standardize distributions.',
      items: [
        {
          id: 'ds-m2-notes',
          type: 'notes',
          title: 'Missing Data Strategies & Tukey IQR Outlier Fences',
          readMins: 9,
          tldr: [
            'Missingness carries signal: deleting rows silently can bias estimates if values drop systematically (`MNAR`).',
            'Tukey fences flag observations outside `[Q1 - 1.5*IQR, Q3 + 1.5*IQR]` without needing normal distribution assumptions.',
          ],
          sections: [
            {
              id: 'outlier-fences',
              heading: 'Quantifying Outliers Without Distorting Mean/Std',
              paragraphs: [
                'Using mean + 3 standard deviations fails on corrupted logs because extreme corrupt points inflate BOTH the mean and standard deviation, hiding themselves! Non-parametric IQR fences anchor at `P25` (`Q1`) and `P75` (`Q3`), keeping detection immune to wild tails.',
              ],
              codeBlock: {
                filename: 'zscore_safe.py',
                language: 'python',
                runnableInIde: true,
                code: `import math

def zscore(vals: list[float]) -> list[float]:
    mu = sum(vals) / len(vals)
    var = sum((v - mu) ** 2 for v in vals) / len(vals)
    sd = math.sqrt(var)
    return [0.0] * len(vals) if sd == 0 else [(v - mu) / sd for v in vals]

print([round(z, 2) for z in zscore([10, 20, 30])])`,
              },
            },
          ],
          keyTakeaways: [
            'Add a binary missing-indicator flag column alongside imputed values whenever missingness correlates with labels.',
          ],
        },
        {
          id: 'ds-m2-quiz',
          type: 'quiz',
          title: 'Data Cleaning & Standardization Check',
          passScore: 75,
          questions: [
            {
              id: 'ds-q3',
              prompt: 'Why is IQR outlier detection often safer than Mean +/- 3*StdDev on heavily skewed data?',
              options: [
                'Outliers inflate both Mean and Standard Deviation themselves, masking smaller anomalies',
                'IQR ignores negative numbers',
                'Mean requires sorting first',
                'Standard deviation is only defined for integers',
              ],
              correctIndex: 0,
              explanation: 'Quartiles depend on ranks rather than outlier distance magnitude.',
            },
          ],
        },
        {
          id: 'ds-m2-lab',
          type: 'lab',
          title: 'Lab 2: Deterministic Mean Imputation Pipeline',
          estimatedMins: 15,
          language: 'python',
          objective:
            'Read tokens from stdin where `"NA"` marks missing measurements, replace each `"NA"` with the arithmetic mean of present numbers, and print all values at 2 decimal places.',
          steps: [
            'Parse numeric strings while skipping `"NA"` when calculating present sum and count.',
            'Compute `fill = sum(present) / len(present)` (defaulting to `0.0` if all values are `"NA"`).',
            'Replace `"NA"` tokens cleanly and print space-joined floats formatted with `:.2f`.',
          ],
          hints: [
            'Guard the edge case where zero non-NA numbers exist.',
          ],
          solutionTakeaway:
            'Deterministic missing-value pipelines isolate formatting bugs from downstream modeling steps.',
          starterCode: `import sys

def impute_mean(tokens: list[str]) -> list[float]:
    # TODO: replace "NA" entries with mean of valid numeric values
    return []

if __name__ == "__main__":
    raw = sys.stdin.read().strip()
    if raw:
        res = impute_mean(raw.split())
        print(" ".join(f"{v:.2f}" for v in res))`,
          testCases: [
            {
              id: 'ds-m2-tc1',
              input: '10 NA 20 30',
              expectedStdout: '10.00 20.00 20.00 30.00',
            },
            {
              id: 'ds-m2-tc2',
              input: 'NA NA',
              expectedStdout: '0.00 0.00',
            },
          ],
        },
      ],
    },
    {
      id: 'ds-m3',
      title: 'Probability, Correlation & Temporal Pipelines',
      summary:
        'Measure linear association with Pearson `r`, spot Simpson paradox traps, and smooth noisy telemetry signals.',
      items: [
        {
          id: 'ds-m3-notes',
          type: 'notes',
          title: 'Pearson Correlation, Simpson Paradox & Moving Averages',
          readMins: 10,
          tldr: [
            'Pearson `r` ranges from `-1.0` (perfect inverse line) through `0.0` (no linear correlation) to `+1.0` (perfect positive line).',
            'Zero linear correlation (`r ~ 0`) does NOT imply statistical independence — nonlinear U-shapes score `r = 0`!',
            'Temporal moving averages smooth short-term jitter without leaking future data when using backward lookback windows.',
          ],
          sections: [
            {
              id: 'correlation-math',
              heading: 'Pearson r and Causation Pitfalls',
              paragraphs: [
                'Pearson correlation normalizes sample covariance by the product of both standard deviations: `r = sum((x - mx)*(y - my)) / sqrt(sum((x - mx)^2) * sum((y - my)^2))`. Dividing by spreads makes `r` invariant to unit scaling (Celsius vs Fahrenheit).',
                'When aggregating grouped data, trends visible inside sub-groups can reverse when combined carelessly (**Simpson\'s Paradox**) because group sample sizes act as hidden confounders.',
              ],
              codeBlock: {
                filename: 'moving_avg.py',
                language: 'python',
                runnableInIde: true,
                code: `def moving_avg(vals: list[float], w: int) -> list[float]:
    out = []
    cur = sum(vals[:w])
    out.append(cur / w)
    for i in range(w, len(vals)):
        cur += vals[i] - vals[i - w]
        out.append(cur / w)
    return out

print([round(x, 2) for x in moving_avg([10, 20, 30, 40], 2)])`,
              },
            },
          ],
          keyTakeaways: [
            'Always plot scatter relationships alongside summary `r` so parabolic or clustered patterns are not missed.',
          ],
        },
        {
          id: 'ds-m3-lab',
          type: 'lab',
          title: 'Lab 3: Pearson Linear Correlation Calculator',
          estimatedMins: 18,
          language: 'python',
          objective:
            'Given series `X` on line 1 and `Y` on line 2, compute Pearson correlation coefficient `r` (or `0.00` if zero variance) rounded to 2 decimal places.',
          steps: [
            'Compute `mx = mean(xs)` and `my = mean(ys)`.',
            'Compute `num = sum((x - mx) * (y - my))`, `dx = sum((x - mx) ** 2)`, and `dy = sum((y - my) ** 2)`.',
            'Return `0.0` if `dx == 0 or dy == 0`, else `num / math.sqrt(dx * dy)`.',
          ],
          hints: [
            'Import `math` and guard `denom = math.sqrt(dx * dy); return num / denom if denom > 0 else 0.0`.',
          ],
          solutionTakeaway:
            'Pearson correlation measures scale-free linear alignment between two paired random variables.',
          starterCode: `import math
import sys

def pearson_r(xs: list[float], ys: list[float]) -> float:
    # TODO: compute Pearson r safely guarding zero variance
    return 0.0

if __name__ == "__main__":
    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]
    if len(lines) >= 2:
        xs = [float(v) for v in lines[0].split()]
        ys = [float(v) for v in lines[1].split()]
        print(f"{pearson_r(xs, ys):.2f}")`,
          testCases: [
            {
              id: 'ds-m3-tc1',
              input: '1 2 3 4\n2 4 6 8',
              expectedStdout: '1.00',
            },
            {
              id: 'ds-m3-tc2',
              input: '1 2 3 4\n8 6 4 2',
              expectedStdout: '-1.00',
            },
          ],
        },
      ],
    },
    {
      id: 'ds-m4',
      title: 'Quick Data Science Revision & Final Exam',
      summary:
        'High-yield formula sheets, preprocessing pitfalls, active-recall flashcards, and graded Final Exam.',
      items: [
        {
          id: 'ds-m4-rev',
          type: 'revision',
          title: 'Quick Revision: Stats Formulas & Preprocessing Playbook',
          estimatedMins: 9,
          summaryPoints: [
            'Symmetric data -> Mean + StdDev (`z = (x - mu) / sigma`); Skewed data -> Median + IQR (`Q3 - Q1`).',
            'Always guard `max == min` in min-max scaling and `sigma == 0` in z-score scaling.',
            'Pearson `r` captures ONLY linear correlation (`y = ax + b`); scatter-inspect nonlinear data.',
          ],
          referenceTables: [
            {
              id: 'ds-scaling-table',
              title: 'Scaling & Summary Transformation Matrix',
              headers: ['Method', 'Formula', 'Output Range / Property'],
              rows: [
                ['Min-Max Scaling', '`(x - min) / (max - min)`', 'Bounded `[0, 1]`; sensitive to outliers'],
                ['Z-Score Standardization', '`(x - mu) / sigma`', 'Mean `0`, StdDev `1`; unbounded tails'],
                ['IQR Fence', '`[Q1 - 1.5*IQR, Q3 + 1.5*IQR]`', 'Robust outlier boundary'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Using random shuffle splits on chronological time-series records',
              whyItFails: 'Future days leak directly into training averages and lag predictors.',
              fix: 'Use strict forward chronological cutoff splits (`Train < Val < Test` by timestamp).',
            },
          ],
          flashcards: [
            {
              id: 'ds-fc-1',
              topicTag: 'Central Tendency',
              front: 'When should Median replace Arithmetic Mean?',
              back: 'When data is heavily skewed or contains extreme tail outliers (income, web latency).',
            },
            {
              id: 'ds-fc-2',
              topicTag: 'Scaling',
              front: 'What prevents ZeroDivisionError in Z-score and Min-Max normalization?',
              back: 'Explicitly checking `sigma == 0` or `hi == lo` and outputting `0.0` cleanly.',
            },
            {
              id: 'ds-fc-3',
              topicTag: 'Correlation',
              front: 'If two variables follow `y = x^2` symmetrically around 0, what is Pearson `r`?',
              back: 'Approximately `0.0` — strong nonlinear dependence can have zero linear correlation.',
            },
            {
              id: 'ds-fc-4',
              topicTag: 'Data Traps',
              front: 'What is Simpson Paradox?',
              back: 'A statistical trend present inside separate strata disappears or reverses once subgroups are merged without controlling for sample size.',
            },
          ],
        },
        {
          id: 'ds-m4-exam',
          type: 'exam',
          title: 'Final Certification Exam: Statistical Data Science',
          durationMins: 20,
          passScore: 75,
          questions: [
            {
              id: 'ds-fe-1',
              prompt: 'Given `[10, 12, 13, 15, 5000]`, which statistic remains virtually unchanged compared to replacing `5000` with `16`?',
              options: ['Arithmetic Mean', 'Median', 'Sample Variance', 'Range'],
              correctIndex: 1,
              explanation: 'Median remains `13` in both lists while mean, variance, and range jump massively.',
            },
            {
              id: 'ds-fe-2',
              prompt: 'What does `z = -2.0` tell you about observation `x`?',
              options: [
                '`x` is negative two',
                '`x` lies 2 standard deviations below the sample mean',
                '`x` is an invalid missing entry',
                '`x` lies in the top 2% of the sample',
              ],
              correctIndex: 1,
              explanation: 'A negative z-score counts standard deviations below the sample mean.',
            },
            {
              id: 'ds-fe-3',
              prompt: 'Which correlation value indicates a stronger linear relationship between `X` and `Y`?',
              options: ['`+0.45`', '`0.02`', '`-0.92`', '`+0.68`'],
              correctIndex: 2,
              explanation: 'Linear strength depends on magnitude `|r|`; `|-0.92| = 0.92` is strongest.',
            },
            {
              id: 'ds-fe-4',
              prompt: 'What error happens if a constant column `[7, 7, 7, 7]` enters unguarded `(x - min) / (max - min)`?',
              options: ['Returns `[1, 1, 1, 1]`', 'ZeroDivisionError / NaN propagation', 'Returns `[7, 7, 7, 7]`', 'Raises IndexError'],
              correctIndex: 1,
              explanation: '`max - min == 0` causes division by zero unless explicitly guarded.',
            },
          ],
        },
      ],
    },
  ],
};
