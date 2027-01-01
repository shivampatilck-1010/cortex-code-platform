import type { Challenge } from './challenges-data';
import type { TestCase } from '../execution/types';
import { HIDDEN_TEST_CASES } from './hidden-tests.server';

/**
 * Returns both visible and server-only hidden test cases for authoritative grading.
 * Call only from server-side API routes or Server Components.
 */
export function getAllChallengeTestCases(challenge: Challenge): TestCase[] {
  const hidden = HIDDEN_TEST_CASES[challenge.id] || [];
  return [...(challenge.testCases || []), ...hidden];
}
