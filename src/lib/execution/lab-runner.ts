import { CHALLENGES } from '@/lib/challenges/challenges-data';
import { getLanguageConfig } from '@/config/languages';
import type { LabLesson } from '@/types/learn';
import type { ProjectFile, TestCase } from './types';
import { runTestCases } from './engine';

/**
 * Resolve runnable TestCase[] for a Learn LabLesson, checking linked Practice Hub
 * challenge cases first and falling back to standalone lab testCases.
 */
export function resolveLabTestCases(lab: LabLesson): TestCase[] {
  if (lab.ideProblemId) {
    const linked = CHALLENGES.find(
      (c) => c.id === lab.ideProblemId || c.slug === lab.ideProblemId
    );
    if (linked && linked.testCases.length > 0) {
      return linked.testCases.map((tc) => ({ ...tc }));
    }
  }

  if (Array.isArray(lab.testCases) && lab.testCases.length > 0) {
    return lab.testCases.map((tc, idx) => ({
      id: tc.id,
      name: `Test Case ${idx + 1}`,
      stdin: tc.input,
      expectedStdout: tc.expectedStdout,
      isHidden: tc.isHidden ?? false,
    }));
  }

  return [];
}

/**
 * Shared test evaluation runner supporting both standard compiled/interpreted languages
 * and SQLite SQL labs.
 */
export async function evaluateLabTestCases(params: {
  language: string;
  code: string;
  filename: string;
  testCases: TestCase[];
  projectId?: string;
}): Promise<{
  testCases: TestCase[];
  passedCount: number;
  totalCount: number;
}> {
  const { language, code, filename, testCases, projectId } = params;
  const langConfig = getLanguageConfig(language || 'python');
  const file: ProjectFile = {
    id: `lab_${filename}`,
    name: filename,
    path: `/${filename}`,
    content: code,
    isFolder: false,
  };

  return runTestCases(
    {
      projectId,
      language: langConfig.id,
      files: [file],
      entrypoint: filename,
    },
    testCases
  );
}
