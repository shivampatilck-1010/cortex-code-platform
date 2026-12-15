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
  geminiApiKey: string;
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
 * Encrypts sensitive user fields (e.g. personal Gemini API keys) with AES-256-GCM
 * bound to the owning user ID so they are never persisted in plaintext in D1 or localStorage.
 */
export function encryptUserSecrets(userId: string, secrets: { geminiApiKey?: string }): string | null {
  const apiKey = typeof secrets.geminiApiKey === 'string' ? secrets.geminiApiKey.trim() : '';
  if (!apiKey) return null;

  const key = deriveEncryptionKey(userId);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(userId, 'utf8'));
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify({ geminiApiKey: apiKey }), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return JSON.stringify({
    v: 1,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  });
}

/**
 * Decrypts AES-256-GCM encrypted user secrets strictly for the owning user ID.
 */
export function decryptUserSecrets(userId: string, cipherText?: string | null): { geminiApiKey: string } {
  if (!cipherText || typeof cipherText !== 'string') {
    return { geminiApiKey: '' };
  }
  try {
    const envelope = JSON.parse(cipherText);
    if (!envelope || envelope.v !== 1 || !envelope.iv || !envelope.tag || !envelope.data) {
      return { geminiApiKey: '' };
    }
    const key = deriveEncryptionKey(userId);
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(envelope.iv, 'base64')
    );
    decipher.setAAD(Buffer.from(userId, 'utf8'));
    decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.data, 'base64')),
      decipher.final(),
    ]).toString('utf8');
    const parsed = JSON.parse(decrypted);
    return {
      geminiApiKey: typeof parsed?.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
    };
  } catch {
    return { geminiApiKey: '' };
  }
}

export function sanitizePlainObject(input: unknown, maxJsonBytes = 256 * 1024): Record<string, any> | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const serialized = JSON.stringify(input);
  if (serialized.length > maxJsonBytes) {
    throw new Error('Payload section exceeds maximum allowed size');
  }
  return JSON.parse(serialized) as Record<string, any>;
}
