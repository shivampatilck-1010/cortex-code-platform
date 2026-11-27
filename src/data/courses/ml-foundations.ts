import type { Course } from '@/types/learn';

export const mlFoundationsCourse: Course = {
  id: 'ml-foundations',
  slug: 'applied-machine-learning-foundations',
  title: 'Applied Machine Learning & Gradient Descent',
  track: 'AI & ML',
  category: 'Machine Learning',
  level: 'Intermediate',
  description:
    'Master machine learning from first principles: supervised learning setup, train/val/test hygiene, MSE/MAE loss functions, gradient descent, feature normalization, logistic classification, F1 metrics, L1/L2 regularization, K-Means, quick revision sheets, and final exam.',
  estimatedHours: 16,
  instructor: 'Dr. Andrew Chen',
  instructorInit: 'AC',
  featured: true,
  following: true,
  popularity: 96,
  publishedOrder: 7,
  poster: {
    gradient: 'from-[#171226] via-[#251C3D] to-[#0E0B18]',
    accentHex: '#A78BFA',
    secondaryHex: '#6366F1',
    badge: 'ML · OPTIMIZATION',
    kicker: 'LOSS · GRADIENTS · METRICS',
    headline: 'Gradient Descent From Scratch',
    codeSnippet: 'w -= lr * grad_mse(w, X, y)',
    motif: 'ml',
  },
  attribution: {
    sourceName: 'Adapted from Microsoft ML-For-Beginners Curriculum',
    sourceUrl: 'https://github.com/microsoft/ML-For-Beginners',
    license: 'MIT License',
  },
  modules: [
    {
      id: 'ml-m1',
      title: 'Loss Functions, Data Splits & ML From Scratch',
      summary:
        'Understand how models map features to predictions, avoid data leakage across splits, and measure errors with MSE & RMSE.',
      items: [
        {
          id: 'ml-m0-notes',
          type: 'notes',
          title: 'From Scratch: Features, Labels & Data Leakage Hygiene',
          readMins: 9,
          tldr: [
            'Supervised learning approximates a mapping `y_hat = f_theta(x)` by minimizing a differentiable loss `L(y_hat, y)`.',
            'Split data into Train (fit weights), Validation (tune hyperparameters), and Held-Out Test (final unbiased audit).',
            'Never compute normalization stats (`mean`, `std`, `min`, `max`) across test samples before fitting — fit scalers strictly on Train.',
          ],
          sections: [
            {
              id: 'ml-pipeline-lifecycle',
              heading: 'How a Model Learns Without Memorizing',
              paragraphs: [
                'Traditional programming encodes explicit `if/else` rules manually. Supervised Machine Learning instead defines a parameterized hypothesis — such as `y_hat = w * x + b` — and uses numerical optimization to find `(w, b)` minimizing prediction error across training examples.',
                'A model that memorizes training noise scores near-zero training error but collapses on unseen data (overfitting). Separating Train, Validation, and Test partitions ensures hyperparameter choices never peek at the held-out Test benchmark.',
              ],
              table: {
                caption: 'Dataset Partition Roles',
                headers: ['Partition', 'Typical Share', 'Permitted Operations'],
                rows: [
                  ['Train', '60% - 80%', 'Fit weights `(w, b)`, fit feature scalers & imputers'],
                  ['Validation', '10% - 20%', 'Tune learning rate, regularization `lambda`, architecture'],
                  ['Test', '10% - 20%', 'Evaluate ONCE after all modeling choices freeze'],
                ],
              },
            },
          ],
          keyTakeaways: [
            'Fit scaling parameters (`mean`, `std`) exclusively on training folds to prevent validation/test data leakage.',
          ],
        },
        {
          id: 'ml-m1-notes',
          type: 'notes',
          title: 'Mean Squared Error, MAE & Residual Geometry',
          readMins: 9,
          tldr: [
            'Mean Squared Error (MSE) averages squared prediction residuals `(y_hat - y)^2`, squaring penalties on large outliers smoothly.',
            'MAE (`|y_hat - y|`) scales linearly with error magnitude and resists extreme outliers.',
            'Taking the square root of MSE produces RMSE in the original target unit (e.g., dollars or milliseconds).',
          ],
          sections: [
            {
              id: 'mse-and-step',
              heading: 'Measuring Fit with MSE and Comparing Losses',
              paragraphs: [
                'Before optimizing weights, a model needs a smooth scalar objective. For continuous regression targets, MSE averages squared residuals `(y_hat - y)^2` across `n` samples. Squaring ensures every error contributes non-negatively and gives larger errors steeper gradient slopes.',
              ],
              workedExample: {
                title: 'Manual MSE Calculation Trace',
                input: 'preds = [2.5, 4.0], targets = [2.0, 5.0]',
                walkthroughSteps: [
                  'Sample 0 error: `(2.5 - 2.0) = 0.5` -> squared = `0.25`.',
                  'Sample 1 error: `(4.0 - 5.0) = -1.0` -> squared = `1.00`.',
                  'Average across 2 samples: `(0.25 + 1.00) / 2 = 1.25 / 2 = 0.625` -> `0.62` at 2dp (half-to-even `f"{x:.2f}"`).',
                ],
                output: '0.62',
              },
              codeBlock: {
                filename: 'gd_step.py',
                language: 'python',
                runnableInIde: true,
                code: `def mse(preds: list[float], targets: list[float]) -> float:
    return sum((p - t) ** 2 for p, t in zip(preds, targets)) / len(targets)

print(f"{mse([2.5, 4.0], [2.0, 5.0]):.2f}")`,
              },
            },
          ],
          keyTakeaways: [
            'Choose MSE when large misses are disproportionately costly; choose MAE/Huber when noisy outlier targets exist.',
          ],
        },
        {
          id: 'ml-m1-quiz',
          type: 'quiz',
          title: 'Regression & Optimization Quiz',
          passScore: 75,
          questions: [
            {
              id: 'ml-q1',
              prompt: 'What typically happens when the gradient descent learning rate is far too large?',
              options: [
                'The model converges in one iteration on arbitrary data',
                'Training loss oscillates or diverges instead of shrinking',
                'Feature scaling becomes unnecessary',
                'Validation accuracy increases monotonically',
              ],
              correctIndex: 1,
              explanation:
                'Oversized steps jump past the minimum to higher loss regions on the opposite side of the valley.',
            },
            {
              id: 'ml-q2',
              prompt: 'Why normalize numerical features before gradient descent?',
              options: [
                'To encrypt labels in production',
                'So gradients across features share comparable scales for balanced updates',
                'To reduce Python integer bit depth',
                'To skip computing partial derivatives',
              ],
              correctIndex: 1,
              explanation:
                'Well-conditioned feature scales prevent elongated error bowls and let higher learning rates converge smoothly.',
            },
          ],
        },
        {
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
            'Format the output with `f"{value:.2f}"`.',
          ],
          hints: [
            'Check `if not targets: return 0.0` before dividing.',
          ],
          solutionTakeaway: 'MSE yields a smooth convex quadratic error surface suitable for gradient-based optimization.',
          starterCode: `import sys

def compute_mse(preds: list[float], targets: list[float]) -> float:
    # TODO: return mean squared error
    return 0.0

if __name__ == "__main__":
    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]
    if len(lines) >= 2:
        preds = [float(x) for x in lines[0].split()]
        targets = [float(x) for x in lines[1].split()]
        print(f"{compute_mse(preds, targets):.2f}")`,
          testCases: [
            {
              id: 'ml-tc-1',
              input: '2.5 4.0\n2.0 5.0',
              expectedStdout: '0.62',
            },
            {
              id: 'ml-tc-2',
              input: '1.0 2.0 3.0\n1.0 2.0 3.0',
              expectedStdout: '0.00',
            },
          ],
        },
        {
          id: 'ml-m1-exam',
          type: 'exam',
          title: 'Module 1 Checkpoint Exam: Optimization & Generalization',
          durationMins: 12,
          passScore: 75,
          questions: [
            {
              id: 'ml-e1',
              prompt: 'Which split should strictly NEVER guide hyperparameter choices during model selection?',
              options: ['Training folds', 'Validation split', 'Held-out final test set', 'Normalized features'],
              correctIndex: 2,
              explanation: 'Tuning against the test set leaks test information into model selection.',
            },
            {
              id: 'ml-e2',
              prompt: 'For predictions `[3, 5]` and targets `[1, 5]`, what is the MSE?',
              options: ['1.0', '2.0', '4.0', '0.5'],
              correctIndex: 1,
              explanation: 'Residuals are `(3-1)^2 = 4` and `(5-5)^2 = 0`; average is `4 / 2 = 2.0`.',
            },
          ],
        },
      ],
    },
    {
      id: 'ml-m2',
      title: 'Gradient Descent & Linear Regression',
      summary:
        'Derive partial gradients `dL/dw` and `dL/db` by hand and write a deterministic multi-epoch gradient descent loop.',
      items: [
        {
          id: 'ml-m2-notes',
          type: 'notes',
          title: 'Partial Derivatives & Parameter Update Equations',
          readMins: 11,
          tldr: [
            'For `y_hat = w*x + b` and `L = (1/n) * sum((y_hat - y)^2)`, gradients are `dw = (2/n) * sum((y_hat - y) * x)` and `db = (2/n) * sum(y_hat - y)`.',
            'Each epoch steps opposite the gradient: `w -= lr * dw` and `b -= lr * db`.',
            'Compute BOTH gradients using current `(w, b)` before updating either weight.',
          ],
          sections: [
            {
              id: 'gradient-derivation',
              heading: 'Why Updating `w` and `b` Simultaneously Matters',
              paragraphs: [
                'Gradient descent computes how sensitive total MSE is to small nudges in slope `w` and intercept `b`. By the chain rule, pushing `(w * x + b - y)` positively multiplies errors by feature value `x` for the slope gradient `dw` and by `1` for bias gradient `db`.',
                'Standardizing features before optimization avoids elongated narrow valleys where slope `w` needs a tiny learning rate while `b` barely moves.',
              ],
              codeBlock: {
                filename: 'linear_gd.py',
                language: 'python',
                runnableInIde: true,
                code: `def fit_line(xs: list[float], ys: list[float], lr: float, epochs: int):
    w, b = 0.0, 0.0
    n = len(xs)
    for _ in range(epochs):
        preds = [w * x + b for x in xs]
        dw = (2.0 / n) * sum((p - y) * x for p, y, x in zip(preds, ys, xs))
        db = (2.0 / n) * sum((p - y) for p, y in zip(preds, ys))
        w -= lr * dw
        b -= lr * db
    return w, b

w, b = fit_line([1.0, 2.0, 3.0], [3.0, 5.0, 7.0], lr=0.05, epochs=400)
print(f"w={w:.2f} b={b:.2f}")`,
              },
            },
          ],
          keyTakeaways: [
            'Log training loss every few iterations: non-decreasing loss immediately signals `lr` is too high or gradients have the wrong sign.',
          ],
        },
        {
          id: 'ml-m2-quiz',
          type: 'quiz',
          title: 'Gradient Descent Check',
          passScore: 75,
          questions: [
            {
              id: 'ml-q3',
              prompt: 'At a local minimum of a smooth loss curve `L(w)`, what is the value of the derivative `dL/dw`?',
              options: ['Infinity', '0', 'Equal to the learning rate `lr`', 'Always negative'],
              correctIndex: 1,
              explanation: 'A flat tangent slope `dL/dw = 0` means parameter updates stop shifting weight `w`.',
            },
            {
              id: 'ml-q4',
              prompt: 'If `preds[i] > targets[i]` on average for positive `x`, which direction does `w -= lr * dw` move `w`?',
              options: ['Increases `w`', 'Decreases `w` to bring predictions down toward targets', 'Leaves `w` unchanged', 'Sets `w = 0` immediately'],
              correctIndex: 1,
              explanation: '`p - y > 0` yields positive `dw`; subtracting `lr * dw` lowers `w`.',
            },
          ],
        },
        {
          id: 'ml-m2-lab',
          type: 'lab',
          title: 'Lab 2: Batch Gradient Descent Weight Fit',
          estimatedMins: 18,
          language: 'python',
          objective:
            'Starting from `w = 0.0, b = 0.0`, run `epochs` steps of full-batch MSE gradient descent with learning rate `lr` on `(xs, ys)` and print `w=<val> b=<val>` rounded to 2 decimals.',
          steps: [
            'Read `lr` and `epochs` on line 1, `xs` on line 2, and `ys` on line 3.',
            'Compute predictions `w * x + b`, then simultaneous gradients `dw` and `db`.',
            'Update `w -= lr * dw; b -= lr * db` each epoch.',
          ],
          hints: [
            'Exact gradient factor: `dw = (2.0 / n) * sum((w*x + b - y)*x ...)`.',
          ],
          solutionTakeaway:
            'Full-batch updates deterministically descend the convex MSE paraboloid toward optimal `w` and `b`.',
          starterCode: `import sys

def fit_linear_gd(xs: list[float], ys: list[float], lr: float, epochs: int) -> tuple[float, float]:
    # TODO: run full-batch MSE gradient descent starting at w=0.0, b=0.0
    return (0.0, 0.0)

if __name__ == "__main__":
    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]
    if len(lines) >= 3:
        lr_str, ep_str = lines[0].split()
        xs = [float(x) for x in lines[1].split()]
        ys = [float(y) for y in lines[2].split()]
        w, b = fit_linear_gd(xs, ys, float(lr_str), int(ep_str))
        print(f"w={w:.2f} b={b:.2f}")`,
          testCases: [
            {
              id: 'ml-m2-tc1',
              input: '0.05 400\n1 2 3\n3 5 7',
              expectedStdout: 'w=2.00 b=1.00',
            },
            {
              id: 'ml-m2-tc2',
              input: '0.1 1\n2 4\n4 8',
              expectedStdout: 'w=4.00 b=1.20',
            },
          ],
        },
      ],
    },
    {
      id: 'ml-m3',
      title: 'Classification, Sigmoid & Imbalanced Metrics',
      summary:
        'Move from continuous outputs to calibrated probabilities, binary cross-entropy loss, confusion matrices, Precision, Recall, and F1.',
      items: [
        {
          id: 'ml-m3-notes',
          type: 'notes',
          title: 'Logistic Sigmoid, Log Loss & Precision/Recall Tradeoffs',
          readMins: 10,
          tldr: [
            'The sigmoid `sigma(z) = 1 / (1 + e^-z)` maps raw scores `(-inf, +inf)` smoothly into probabilities `(0, 1)`.',
            'Never trust raw Accuracy under rare-event class imbalance (99% healthy, 1% fraud -> always predicting healthy gets 99% accuracy!).',
            'Precision measures purity of positive predictions (`TP / (TP + FP)`); Recall measures sensitivity (`TP / (TP + FN)`).',
          ],
          sections: [
            {
              id: 'confusion-matrix-metrics',
              heading: 'Precision vs Recall vs F1 Score',
              paragraphs: [
                'Raising the probability decision threshold (e.g., from `0.5` to `0.8`) boosts Precision because the classifier fires only when very certain, but increases False Negatives and lowers Recall. The harmonic mean `F1 = 2 * P * R / (P + R)` balances both.',
              ],
              table: {
                caption: 'Binary Classification Metric Reference',
                headers: ['Metric', 'Formula', 'When Critical'],
                rows: [
                  ['Precision', '`TP / (TP + FP)`', 'False alarms are expensive (spam block, alerts)'],
                  ['Recall (TPR)', '`TP / (TP + FN)`', 'Missing positives is dangerous (disease, fraud)'],
                  ['F1 Score', '`2 * P * R / (P + R)`', 'Balanced precision-recall under class skew'],
                ],
              },
              codeBlock: {
                filename: 'classification_metrics.py',
                language: 'python',
                runnableInIde: true,
                code: `import math

def sigmoid(z: float) -> float:
    return 1.0 / (1.0 + math.exp(-z))

print(f"{sigmoid(0.0):.2f} {sigmoid(2.0):.2f}")`,
              },
            },
          ],
          keyTakeaways: [
            'Plot Precision-Recall curves rather than accuracy alone whenever positive cases are under 10% of the dataset.',
          ],
        },
        {
          id: 'ml-m3-quiz',
          type: 'quiz',
          title: 'Classification & Metrics Check',
          passScore: 75,
          questions: [
            {
              id: 'ml-q5',
              prompt: 'If 99.5% of emails are benign and 0.5% are phishing, a dummy model predicting "benign" every time achieves:',
              options: ['99.5% accuracy and 0.0 Recall on phishing', '99.5% F1 score', '100% Precision on phishing', '0% accuracy'],
              correctIndex: 0,
              explanation: 'Accuracy is inflated by dominant negative predictions while missing every positive (`TP = 0` -> `Recall = 0`).',
            },
            {
              id: 'ml-q6',
              prompt: 'What does `sigmoid(0.0)` evaluate to?',
              options: ['0.0', '0.5', '1.0', '-1.0'],
              correctIndex: 1,
              explanation: '`1 / (1 + e^0) = 1 / 2 = 0.5`.',
            },
          ],
        },
        {
          id: 'ml-m3-lab',
          type: 'lab',
          title: 'Lab 3: Precision, Recall & F1 Calculator',
          estimatedMins: 15,
          language: 'python',
          objective:
            'Given binary predictions on line 1 and binary ground truth (`0`/`1`) on line 2, compute and print `P=<p> R=<r> F1=<f1>` formatted to 2 decimals.',
          steps: [
            'Count True Positives (`p == 1 and y == 1`), False Positives (`p == 1 and y == 0`), and False Negatives (`p == 0 and y == 1`).',
            'Guard division by zero (`0.0` when denominator is zero).',
            'Compute `f1 = 2 * precision * recall / (precision + recall)` when `(precision + recall) > 0`.',
          ],
          hints: [
            'Always convert denominator checks explicitly: `precision = tp / (tp + fp) if (tp + fp) else 0.0`.',
          ],
          solutionTakeaway:
            'Separating TP/FP/FN reveals classifier failure modes hidden behind aggregate accuracy scores.',
          starterCode: `import sys

def compute_prf(preds: list[int], targets: list[int]) -> tuple[float, float, float]:
    # TODO: return (precision, recall, f1) safely guarding zero denominators
    return (0.0, 0.0, 0.0)

if __name__ == "__main__":
    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]
    if len(lines) >= 2:
        preds = [int(x) for x in lines[0].split()]
        targets = [int(x) for x in lines[1].split()]
        p, r, f1 = compute_prf(preds, targets)
        print(f"P={p:.2f} R={r:.2f} F1={f1:.2f}")`,
          testCases: [
            {
              id: 'ml-m3-tc1',
              input: '1 1 0 1\n1 0 0 1',
              expectedStdout: 'P=0.67 R=1.00 F1=0.80',
            },
            {
              id: 'ml-m3-tc2',
              input: '0 0 0\n0 1 1',
              expectedStdout: 'P=0.00 R=0.00 F1=0.00',
            },
          ],
        },
      ],
    },
    {
      id: 'ml-m4',
      title: 'Bias-Variance, Regularization & Clustering',
      summary:
        'Diagnose underfitting vs overfitting, compare L1/L2 penalties, and cluster unlabeled points via K-Means centroids.',
      items: [
        {
          id: 'ml-m4-notes',
          type: 'notes',
          title: 'Bias-Variance, L1/L2 Regularization & K-Means Intuition',
          readMins: 9,
          tldr: [
            'High Bias (underfitting): both Train and Val error remain high. High Variance (overfitting): Train error is tiny while Val error spikes.',
            'L2 (Ridge) adds `lambda * sum(w^2)` to shrink correlated weights smoothly; L1 (Lasso) adds `lambda * sum(|w|)` to push weak weights cleanly to `0`.',
            'K-Means alternates two steps: assign each point to its nearest centroid, then recompute centroids as cluster means.',
          ],
          sections: [
            {
              id: 'bias-variance-diag',
              heading: 'Reading Error Curves to Decide Your Next Experiment',
              paragraphs: [
                'When validation loss climbs far above training loss, adding more training samples, increasing `lambda` regularization strength, or pruning feature complexity cures variance. When training loss itself plateaus high, add expressive features or decrease regularization.',
              ],
              codeBlock: {
                filename: 'kmeans_step.py',
                language: 'python',
                runnableInIde: true,
                code: `def nearest_centroid(pt: float, centroids: list[float]) -> int:
    return min(range(len(centroids)), key=lambda i: abs(pt - centroids[i]))

print([nearest_centroid(x, [2.0, 10.0]) for x in [1.0, 4.5, 8.0, 12.0]])`,
              },
            },
          ],
          keyTakeaways: [
            'Regularization penalty applies only to weights `w`, not to the bias intercept term `b`.',
          ],
        },
        {
          id: 'ml-m4-rev',
          type: 'revision',
          title: 'Quick Revision: ML Cheat Sheet & Flashcards',
          estimatedMins: 8,
          summaryPoints: [
            'MSE checks squared distance; MAE checks absolute distance; Log-Loss evaluates calibrated probabilities.',
            'Fit standardization (`mu`, `sigma`) ONLY on Train, then transform Val & Test.',
            'High Train + High Val error = Underfit (Bias). Low Train + High Val error = Overfit (Variance).',
          ],
          referenceTables: [
            {
              id: 'ml-reg-table',
              title: 'Regularization & Model Diagnostics Lookup',
              headers: ['Technique', 'Penalty Term', 'Key Effect'],
              rows: [
                ['Ridge (L2)', '`lambda * sum(w_j^2)`', 'Shrinks all weights proportionally; keeps features'],
                ['Lasso (L1)', '`lambda * sum(|w_j|)`', 'Drives uninformative feature weights to exact zero'],
                ['k-Fold CV', 'Rotate `k` validation slices', 'Reliable estimate on smaller tabular datasets'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Standardizing the full dataset before calling `train_test_split`',
              whyItFails: 'Test mean/variance leaks into training feature scale, artificially inflating validation metrics.',
              fix: 'Split first; compute `mu`/`sigma` on `X_train` only, then transform `X_val` and `X_test`.',
            },
          ],
          flashcards: [
            {
              id: 'ml-fc-1',
              topicTag: 'Optimization',
              front: 'How do you recognize a learning rate `eta` that is too high from the loss log?',
              back: 'Loss values bounce upward, oscillate sharply, or explode to `inf`/`NaN` across epochs.',
            },
            {
              id: 'ml-fc-2',
              topicTag: 'Metrics',
              front: 'When should you prefer Recall over Precision?',
              back: 'When missing a true positive (False Negative, e.g., failing to catch cancer or system breach) costs more than a false alert.',
            },
            {
              id: 'ml-fc-3',
              topicTag: 'Generalization',
              front: 'What do Low Train Error + High Validation Error diagnose?',
              back: 'High Variance (Overfitting): the model memorized training noise and fails to generalize.',
            },
            {
              id: 'ml-fc-4',
              topicTag: 'Regularization',
              front: 'Which regularization method encourages sparse feature selection (`w_j == 0`)?',
              back: 'L1 Regularization (Lasso).',
            },
          ],
        },
        {
          id: 'ml-m5-exam',
          type: 'exam',
          title: 'Final Certification Exam: Applied Machine Learning',
          durationMins: 22,
          passScore: 75,
          questions: [
            {
              id: 'ml-fe-1',
              prompt: 'In `min-max` normalization on tabular data, where must `min` and `max` be computed?',
              options: [
                'Over the entire combined Train + Test table',
                'On the Training split only, then applied cleanly to Validation and Test',
                'On the Test split only',
                'Using only target labels `y`',
              ],
              correctIndex: 1,
              explanation: 'Fitting preprocessing transforms only on Train prevents statistical leakage.',
            },
            {
              id: 'ml-fe-2',
              prompt: 'A classifier outputs `TP = 8, FP = 2, FN = 2, TN = 88`. What is its F1 score?',
              options: ['0.80', '0.90', '0.67', '0.88'],
              correctIndex: 0,
              explanation: '`Precision = 8/10 = 0.8`, `Recall = 8/10 = 0.8`, so `F1 = 0.80`.',
            },
            {
              id: 'ml-fe-3',
              prompt: 'Which action most directly fixes High Variance (overfitting) in a polynomial regression model?',
              options: [
                'Increase polynomial degree from 3 to 15',
                'Add L2 regularization and/or gather more labeled training examples',
                'Set learning rate to 10.0',
                'Train on the Test split as well',
              ],
              correctIndex: 1,
              explanation: 'Regularization shrinks excessive weight magnitudes while additional samples constrain generalization.',
            },
            {
              id: 'ml-fe-4',
              prompt: 'What does a single epoch of batch gradient descent over `n` rows do?',
              options: [
                'Updates weights using only row 0',
                'Accumulates gradients across all `n` examples and applies one update step',
                'Evaluates the Test split',
                'Re-initializes weights randomly',
              ],
              correctIndex: 1,
              explanation: 'Batch gradient descent sums/averages the full dataset gradient before performing a weight step.',
            },
            {
              id: 'ml-fe-5',
              prompt: 'In K-Means clustering, what happens during the Assignment step?',
              options: [
                'Each centroid jumps to origin `0`',
                'Each point is assigned to its closest current cluster centroid',
                'Outliers are deleted permanently',
                'Labels are sorted alphabetically',
              ],
              correctIndex: 1,
              explanation: 'Points choose the minimum Euclidean distance centroid before centroid recalculation.',
            },
            {
              id: 'ml-fe-6',
              prompt: 'Why is `sigma(z) = 1 / (1 + exp(-z))` chosen over a sharp `0/1` threshold step during training?',
              options: [
                'Sigmoid is smooth and differentiable everywhere so gradient descent gets non-zero slopes',
                'Sharp step functions always return `NaN`',
                'Sigmoid requires zero floating point operations',
                'Step functions work only in C++',
              ],
              correctIndex: 0,
              explanation: 'Step functions have zero gradient almost everywhere and an undefined jump at `0`.',
            },
          ],
        },
      ],
    },
  ],
};
