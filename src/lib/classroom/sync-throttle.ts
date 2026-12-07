export interface LeadingTrailingController<T> {
  schedule: (arg: T) => void;
  flush: () => void;
  cancel: () => void;
}

/**
 * Fires immediately on the leading edge if idle for at least intervalMs,
 * then coalesces rapid bursts and emits at most once per intervalMs with a
 * guaranteed trailing emission of the final argument (zero debounce starvation).
 */
export function createLeadingTrailingThrottle<T>(
  fn: (arg: T) => void,
  intervalMs: number
): LeadingTrailingController<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastExecAt = 0;
  let hasPending = false;
  let pendingArg!: T;

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const invoke = (arg: T) => {
    lastExecAt = Date.now();
    hasPending = false;
    fn(arg);
  };

  const schedule = (arg: T) => {
    const now = Date.now();
    const elapsed = now - lastExecAt;
    if (lastExecAt === 0 || elapsed >= intervalMs) {
      clearTimer();
      invoke(arg);
      return;
    }

    pendingArg = arg;
    hasPending = true;
    if (timer === null) {
      const waitMs = Math.max(0, intervalMs - elapsed);
      timer = setTimeout(() => {
        timer = null;
        if (hasPending) {
          invoke(pendingArg);
        }
      }, waitMs);
    }
  };

  const flush = () => {
    clearTimer();
    if (hasPending) {
      invoke(pendingArg);
    }
  };

  const cancel = () => {
    clearTimer();
    hasPending = false;
  };

  return { schedule, flush, cancel };
}

export interface SyncCodeFile {
  id: string;
  name: string;
  language: string;
  content: string;
}

export function applyTeacherCodeUpdateFiles<T extends SyncCodeFile>(
  prev: T[],
  data: {
    files?: T[];
    fileId?: string;
    fileName?: string;
    language?: string;
    content?: string;
  }
): T[] {
  if (Array.isArray(data?.files) && data.files.length > 0) {
    return data.files;
  }
  if (!data?.fileId || data?.content === undefined) {
    return prev;
  }
  let found = false;
  const next = prev.map((f) => {
    if (f.id === data.fileId) {
      found = true;
      return {
        ...f,
        ...(data.fileName ? { name: data.fileName } : {}),
        content: data.content!,
        language: data.language || f.language,
      };
    }
    return f;
  });
  if (!found) {
    next.push({
      id: data.fileId,
      name: data.fileName || 'shared.ts',
      language: data.language || 'typescript',
      content: data.content,
    } as T);
  }
  return next;
}
