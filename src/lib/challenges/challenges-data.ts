import { TestCase } from '../execution/types';
import { DSA_CHALLENGES as BASE_DSA_CHALLENGES } from './dsa-challenges';
import { DSA_CHALLENGES_EXTRA } from './dsa-challenges-extra';
import { PROGRAMMING_CHALLENGES as BASE_PROGRAMMING_CHALLENGES } from './programming-challenges';
import { PROGRAMMING_CHALLENGES_EXTRA } from './programming-challenges-extra';
import { SQL_CHALLENGES as BASE_SQL_CHALLENGES } from './sql-challenges';
import { SQL_CHALLENGES_EXTRA } from './sql-challenges-extra';

export type ChallengeTrack = 'Programming' | 'DSA' | 'SQL';
export type ChallengeTopicCategory = 'Algorithms' | 'Database' | 'Programming';
export type ChallengeLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export interface Challenge {
  id: string;
  title: string;
  slug: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  track: ChallengeTrack;
  topicCategory: ChallengeTopicCategory;
  level: ChallengeLevel;
  category: string;
  tags: string[];
  companyTags: string[];
  description: string;
  constraints: string[];
  examples: {
    input: string;
    output: string;
    explanation?: string;
  }[];
  starterTemplates: Record<string, string>;
  testCases: TestCase[];
  hints: string[];
  acceptanceRate: string;
}

export function difficultyToLevel(difficulty: Challenge['difficulty']): ChallengeLevel {
  switch (difficulty) {
    case 'Easy':
      return 'Beginner';
    case 'Medium':
      return 'Intermediate';
    case 'Hard':
      return 'Advanced';
  }
}

export const DSA_CHALLENGES: Challenge[] = [
  ...BASE_DSA_CHALLENGES,
  ...DSA_CHALLENGES_EXTRA,
];

export const PROGRAMMING_CHALLENGES: Challenge[] = [
  ...BASE_PROGRAMMING_CHALLENGES,
  ...PROGRAMMING_CHALLENGES_EXTRA,
];

export const SQL_CHALLENGES: Challenge[] = [
  ...BASE_SQL_CHALLENGES,
  ...SQL_CHALLENGES_EXTRA,
];

export const CHALLENGES: Challenge[] = [
  ...DSA_CHALLENGES,
  ...PROGRAMMING_CHALLENGES,
  ...SQL_CHALLENGES,
];

/**
 * Removes hidden test case inputs and expected outputs before serializing
 * challenge objects into SSR/RSC props or client API responses.
 */
export function stripHiddenTests(challenge: Challenge): Challenge {
  return {
    ...challenge,
    testCases: (challenge.testCases || []).filter((tc) => !tc.isHidden),
  };
}
