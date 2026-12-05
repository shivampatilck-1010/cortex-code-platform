export interface ClassroomClientIdentity {
  id: string;
  name: string;
  email?: string;
  role: string;
}

/**
 * Standard request headers for Classroom API calls.
 * Authentication is maintained server-side via the HttpOnly `cortex_session` cookie.
 */
export function getClassroomAuthHeaders(): Record<string, string> {
  return { 'Content-Type': 'application/json' };
}
