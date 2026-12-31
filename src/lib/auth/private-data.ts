import crypto from 'crypto';
import { ClassroomAuth } from '@/lib/classroom/auth';

export interface UserPreferencesData {
  theme?: 'cortex-dark' | 'cortex-light';
  fontSize?: number;
  tabSize?: number;
  practiceFontSize?: number;
  practiceTabSize?: number;
  minimap?: boolean;
  memoryLimit?: number;
  processTimeout?: number;
  inlineSuggestions?: boolean;
  explainErrors?: boolean;
  autoSuggest?: boolean;
  sidebarTab?: string;
  sidebarOpen?: boolean;
  sidebarWidth?: number;
  dockHeight?: number;
  welcomeEmailSent?: boolean;
  ideTourCompleted?: boolean;
}

export interface UserIdeStateData {
  activeProjectId?: string | null;
  openFileIdsByProject?: Record<string, string[]>;
  fileLanguageOverrides?: Record<string, string>;
}

export interface UserPracticeStateData {
  progressMap?: Record<string, 'solved' | 'attempted'>;
  submissionsByChallenge?: Record<string, any[]>;
}

export interface UserLearnStateData {
  completedItemIds?: string[];
  quizScores?: Record<string, any>;
  examAttempts?: Record<string, any[]>;
  labSteps?: Record<string, number[]>;
  lastVisitedLesson?: Record<string, { courseId: string; lessonId: string; updatedAt: number }>;
  lastActiveCourseId?: string | null;
  labCodeByLesson?: Record<string, string>;
}

export interface UserClassroomStateData {
  selectedClassroomId?: string | null;
  chatReadAt?: Record<string, Record<string, number>>;
}

export interface UserPrivateDataPayload {
  preferences: UserPreferencesData;
  ideState: UserIdeStateData;
  practiceState: UserPracticeStateData;
  learnState: UserLearnStateData;
  classroomState: UserClassroomStateData;
  updatedAt: number;
}

export function safeParseObject<T extends Record<string, any>>(raw: unknown, fallback: T): T {
  if (!raw || typeof raw !== 'string') return { ...fallback };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ...fallback, ...parsed };
    }
  } catch {}
  return { ...fallback };
}

function deriveEncryptionKey(userId: string): Buffer {
  const master = ClassroomAuth.getLiveSessionSigningSecret();
  return crypto.createHash('sha256').update(`${master}:user-private-vault:${userId}`).digest();
}

/**
 * Deprecated placeholder retained for DB schema compatibility; no cloud LLM API keys are stored.
 */
export function encryptUserSecrets(_userId: string, _secrets: Record<string, never>): string | null {
  return null;
}

/**
 * Deprecated placeholder retained for DB schema compatibility.
 */
export function decryptUserSecrets(_userId: string, _cipherText?: string | null): Record<string, never> {
  return {};
}

export function sanitizePlainObject(input: unknown, maxJsonBytes = 256 * 1024): Record<string, any> | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const serialized = JSON.stringify(input);
  if (serialized.length > maxJsonBytes) {
    throw new Error('Payload section exceeds maximum allowed size');
  }
  return JSON.parse(serialized) as Record<string, any>;
}
