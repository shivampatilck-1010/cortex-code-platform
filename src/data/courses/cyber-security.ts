import type { Course } from '@/types/learn';

export const cyberSecurityCourse: Course = {
  id: 'cyber-security-basics',
  slug: 'applied-crypto-secure-systems',
  title: 'Applied Security & Constant-Time Defense',
  track: 'Systems & C++',
  category: 'Cyber Security',
  level: 'Intermediate',
  description:
    'Learn application security from scratch: CIA triad, trust boundaries, password KDFs, timing side-channel defense, SQL/path traversal/XSS prevention, SSRF & session security, quick revision cheat sheets, and final exam.',
  estimatedHours: 14,
  instructor: 'Julian Hayes',
  instructorInit: 'JH',
  featured: false,
  following: false,
  popularity: 86,
  publishedOrder: 1,
  poster: {
    gradient: 'from-[#221016] via-[#361620] to-[#140A0D]',
    accentHex: '#FB7185',
    secondaryHex: '#E11D48',
    badge: 'SECURITY · CRYPTO',
    kicker: 'TRUST BOUNDARIES · HMAC · OWASP',
    headline: 'Defensive App Security',
    codeSnippet: 'hmac.compare_digest(a, b)',
    motif: 'security',
  },
  attribution: {
    sourceName: 'Adapted from OWASP WSTG, OWASP Cheat Sheet Series & Python Security Docs',
    sourceUrl: 'https://cheatsheetseries.owasp.org/',
    license: 'CC BY-SA 4.0',
  },
  modules: [
    {
      id: 'sec-m0',
      title: 'Trust Boundaries, Encoding vs Encryption & Auth Foundations',
      summary:
        'Start from the CIA triad and security boundaries: separate encoding, hashing, KDFs, and authenticated encryption.',
      items: [
        {
          id: 'sec-m0-notes',
          type: 'notes',
          title: 'From Scratch: Trust Boundaries, Encoding, Hashing & KDFs',
          readMins: 9,
          tldr: [
            'Treat every external boundary (HTTP headers, query strings, filenames, cookies, webhook JSON) as attacker-controlled untrusted input.',
            'Encoding (`Base64`, URL-encoding) is reversible formatting, NOT security; hashing (`SHA-256`) is one-way; passwords require slow salted KDFs (`Argon2id`, `scrypt`).',
          ],
          sections: [
            {
              id: 'primitives-confusion',
              heading: 'Never Confuse Encoding, Fast Hashing & Password KDFs',
              paragraphs: [
                'Encoding translates bytes for transport (`Base64` decodes immediately with zero secret key). Fast cryptographic hashes (`SHA-256`, `BLAKE2b`) verify integrity quickly — which makes them dangerous for raw passwords because modern GPUs guess billions of salted SHA-256 digests per second.',
                'Always protect passwords with salted memory-hard Key Derivation Functions (`Argon2id` or `scrypt`) and verify webhooks/API tokens with HMAC signatures.',
              ],
              table: {
                caption: 'Cryptographic Primitive Roles',
                headers: ['Mechanism', 'Reversible?', 'Key / Salt', 'Correct Use Case'],
                rows: [
                  ['Base64 / Hex', 'Yes (anyone)', 'None', 'Safe binary encoding in JSON/URLs'],
                  ['SHA-256', 'One-way', 'Unkeyed digest', 'File checksums, content-addressed IDs'],
                  ['HMAC-SHA256', 'One-way', 'Shared secret key', 'Stateless webhook & API signatures'],
                  ['Argon2id / scrypt', 'One-way (slow)', 'Random per-user salt + work cost', 'Password authentication storage'],
                ],
              },
            },
          ],
          keyTakeaways: [
            'Validate input against strict positive allowlists before forwarding it across SQL, shell, or filesystem boundaries.',
          ],
        },
        {
          id: 'sec-m0-quiz',
          type: 'quiz',
          title: 'Security Primitives Quiz',
          passScore: 75,
          questions: [
            {
              id: 'sec-q0',
              prompt: 'Why is raw `SHA-256(password)` insecure for storing user passwords compared to `Argon2id`?',
              options: [
                'SHA-256 is too fast, allowing attackers with GPUs to brute-force billions of hashes per second',
                'SHA-256 throws errors on symbols',
                'Argon2id encrypts the password reversibly',
                'SHA-256 always emits identical outputs',
              ],
              correctIndex: 0,
              explanation: 'Memory-hard slow KDFs (`Argon2id`) deliberately throttle brute-force cracking speed.',
            },
          ],
        },
      ],
    },
    {
      id: 'sec-m1',
      title: 'Constant-Time Checks & Safe Path Normalization',
      summary:
        'Eliminate early-exit timing leaks (`hmac.compare_digest`) and canonicalize untrusted paths before filesystem access.',
      items: [
        {
          id: 'sec-m1-notes',
          type: 'notes',
          title: 'Timing Attacks, hmac.compare_digest & Path Canonicalization',
          readMins: 9,
          tldr: [
            'Naive `==` string checks abort on the first mismatched byte, leaking secrets statistically over timing measurements.',
            'Use `hmac.compare_digest` for signatures/tokens and canonical `realpath` prefix checks before reading files.',
          ],
          sections: [
            {
              id: 'constant-time-digest',
              heading: 'Why Early-Exit Equality Leaks Secret Bytes & Traversal Escapes',
              paragraphs: [
                'Standard equality loops stop immediately on the first mismatching byte. Measuring thousands of response times lets attackers guess HMAC tags byte by byte unless constant-time comparison accumulates XOR differences across the entire digest.',
                'Similarly, blocking naive strings like `".."` alone fails against mixed separators or symlinks: normalize to canonical absolute paths (`posixpath.normpath` / `realpath`) and verify the boundary prefix `/workspace/`.',
              ],
              codeBlock: {
                filename: 'safe_digest.py',
                language: 'python',
                runnableInIde: true,
                code: `import hmac
print(hmac.compare_digest("cortex-token", "cortex-token"))`,
              },
            },
          ],
          keyTakeaways: [
            'Combine parameterized queries with canonical path root checks to close injection and traversal classes.',
          ],
        },
        {
          id: 'sec-m1-quiz',
          type: 'quiz',
          title: 'Defensive Security Check',
          passScore: 75,
          questions: [
            {
              id: 'sec-q1',
              prompt: 'Which Python standard-library helper protects token signature verification from timing leaks?',
              options: ['str.__eq__', 'hmac.compare_digest', 'hashlib.md5', 'repr()'],
              correctIndex: 1,
              explanation: '`hmac.compare_digest` executes in fixed time independent of where the first byte differs.',
            },
            {
              id: 'sec-q2',
              prompt: 'How should a server verify a user-supplied filename stays inside `/sandbox`?',
              options: [
                'Check if the string starts with `/`',
                'Resolve the canonical absolute path and confirm it starts with the root directory boundary',
                'Block only the characters `*` and `?`',
                'Trust the client Content-Type header',
              ],
              correctIndex: 1,
              explanation: 'Canonical resolution normalizes `..`, symlinks, and encoded separators before enforcing the root boundary.',
            },
          ],
        },
        {
          id: 'sec-m1-lab',
          type: 'lab',
          title: 'Lab 1: Safe Relative Path Validator',
          estimatedMins: 15,
          language: 'python',
          objective:
            'Normalize POSIX paths read from stdin, reject any traversal escaping `/workspace` (`..`, null bytes), and print `SAFE:<normalized>` or `BLOCKED`.',
          steps: [
            'Reject empty paths or paths containing `"\\0"`.',
            'Use `posixpath.normpath` under `/workspace` and verify the prefix stays within `/workspace/`.',
            'Print `SAFE:/workspace/...` when valid or `BLOCKED` otherwise.',
          ],
          hints: [
            'Notice `/workspace2/file` starts with `/workspace` unless you check `resolved.startswith("/workspace/")` cleanly!',
            'Reject leading `/` in relative paths or compute `joined = posixpath.normpath(posixpath.join("/workspace", rel.lstrip("/")))` — watch out if `rel` starts with `/`!',
          ],
          solutionTakeaway:
            'Always enforce directory-separator boundary prefixes (`/workspace/`) after canonical normalization to reject `/workspace-other` bypasses.',
          starterCode: `import posixpath
import sys

def validate_workspace_path(rel: str) -> str:
    # TODO: reject null bytes and traversal outside /workspace
    return "BLOCKED"

if __name__ == "__main__":
    raw = sys.stdin.read().strip()
    print(validate_workspace_path(raw))`,
          testCases: [
            {
              id: 'sec-tc-1',
              input: 'src/app.py',
              expectedStdout: 'SAFE:/workspace/src/app.py',
            },
            {
              id: 'sec-tc-2',
              input: '../../etc/passwd',
              expectedStdout: 'BLOCKED',
            },
          ],
        },
      ],
    },
    {
      id: 'sec-m2',
      title: 'Injection Defense, Sessions & SSRF Guards',
      summary:
        'Prevent SQL/XSS injection via structural separation (`?` placeholders & escaping), harden cookies (`HttpOnly`, `SameSite`), and block internal SSRF IP ranges.',
      items: [
        {
          id: 'sec-m2-notes',
          type: 'notes',
          title: 'Parameterized Queries, XSS Escaping, Cookies & SSRF',
          readMins: 10,
          tldr: [
            'SQL injection happens when user strings concatenate into query code; parameterized bound placeholders (`?`, `$1`) keep code and data strictly separated.',
            'Protect session cookies with `HttpOnly` (blocks JS `document.cookie` theft on XSS), `Secure` (HTTPS only), and `SameSite=Lax|Strict` (mitigates CSRF).',
            'When fetching user-supplied URLs on a server, block RFC 1918 private, loopback (`127.0.0.0/8`), and link-local cloud metadata (`169.254.169.254`) IPs.',
          ],
          sections: [
            {
              id: 'ssrf-and-ipaddress',
              heading: 'Defending Servers Against SSRF & Metadata Theft',
              paragraphs: [
                'If a webhook tester or link-preview endpoint calls arbitrary user URLs without checking the resolved IP address, attackers pass `http://169.254.169.254/latest/meta-data/` or `http://127.0.0.1:8080/admin` to reach internal cloud credentials.',
              ],
              codeBlock: {
                filename: 'ssrf_ip_check.py',
                language: 'python',
                runnableInIde: true,
                code: `import ipaddress

for raw in ["8.8.8.8", "127.0.0.1", "169.254.169.254", "10.0.0.5"]:
    ip = ipaddress.ip_address(raw)
    print(raw, "global?", ip.is_global)`,
              },
            },
          ],
          keyTakeaways: [
            'Never validate IPs with naive string prefixes like `if ip.startswith("127.")` — alternate forms like `127.1` or IPv6 `::1` evade string checks while `ipaddress` parses canonically.',
          ],
        },
        {
          id: 'sec-m2-lab',
          type: 'lab',
          title: 'Lab 2: Canonical IPv4/IPv6 Public Egress Filter (SSRF Guard)',
          estimatedMins: 15,
          language: 'python',
          objective:
            'Parse candidate IP addresses from stdin line by line using Python `ipaddress.ip_address()`, printing `ALLOW` only for globally routable public addresses and `BLOCK` for private/loopback/link-local/reserved or malformed inputs.',
          steps: [
            'Parse each non-empty line with `ipaddress.ip_address(line)` inside `try / except ValueError`.',
            'Reject any non-global address (`ip.is_private`, `ip.is_loopback`, `ip.is_link_local`, `ip.is_reserved`, `ip.is_multicast`, or `not ip.is_global`).',
            'Output one `ALLOW` or `BLOCK` verdict per input line.',
          ],
          hints: [
            'Use `!ip.is_global or ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast` to catch internal/special ranges safely.',
          ],
          solutionTakeaway:
            'Canonical IP parsing via `ipaddress` closes decimal/octal/hex/IPv6 bypass tricks common in regex blocklists.',
          starterCode: `import ipaddress
import sys

def classify_ip(raw: str) -> str:
    # TODO: return "ALLOW" only if raw parses as a safe globally routable IP, else "BLOCK"
    return "BLOCK"

if __name__ == "__main__":
    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]
    for ln in lines:
        print(classify_ip(ln))`,
          testCases: [
            {
              id: 'sec-m2-tc1',
              input: '8.8.8.8\n127.0.0.1\n169.254.169.254\n10.12.0.5',
              expectedStdout: 'ALLOW\nBLOCK\nBLOCK\nBLOCK',
            },
            {
              id: 'sec-m2-tc2',
              input: '::1\n1.1.1.1\nnot-an-ip',
              expectedStdout: 'BLOCK\nALLOW\nBLOCK',
            },
          ],
        },
      ],
    },
    {
      id: 'sec-m3',
      title: 'Quick Security Revision & Final Exam',
      summary:
        'OWASP Top-10 defense cheat sheets, crypto selection matrix, flashcards, and graded Final Exam.',
      items: [
        {
          id: 'sec-m3-rev',
          type: 'revision',
          title: 'Quick Revision: OWASP Defense & Crypto Sheet',
          estimatedMins: 8,
          summaryPoints: [
            'SQLi -> Parameterized queries (`?` / `$1`). XSS -> Context-aware HTML escaping + strict CSP.',
            'Passwords -> Salted `Argon2id`/`scrypt`. HMAC verification -> `hmac.compare_digest`.',
            'Path traversal -> Canonical resolution + separator boundary prefix check (`/workspace/`).',
            'SSRF -> Canonical `ipaddress` global verification + DNS rebinding guard.',
          ],
          referenceTables: [
            {
              id: 'sec-owasp-table',
              title: 'Vulnerability Class -> Primary Structural Control',
              headers: ['Vulnerability', 'Root Cause', 'Primary Defense'],
              rows: [
                ['SQL Injection', 'String concatenation inside SQL query', 'Parameterized bound queries'],
                ['Timing Side-Channel', 'Early exit on first mismatch in `==`', '`hmac.compare_digest` constant-time XOR'],
                ['Path Traversal', 'Unsanitized `../` segments joined to root', 'Canonical path prefix check + `realpath`'],
                ['Session Theft via XSS', 'Client JS reads `document.cookie`', '`HttpOnly`, `Secure`, `SameSite` flags'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Using string prefix check `resolved.startswith("/workspace")` without trailing slash',
              whyItFails: 'Paths like `/workspace_secrets/key.pem` match `/workspace` despite sitting outside `/workspace/`!',
              fix: 'Append directory separator `/workspace/` (or use `Path.is_relative_to`) unless resolved == exact root.',
            },
          ],
          flashcards: [
            {
              id: 'sec-fc-1',
              topicTag: 'Crypto',
              front: 'Why is `hmac.compare_digest` critical when verifying API/webhook signatures?',
              back: 'Standard `==` returns faster on early mismatches, leaking secret tag bytes over statistical latency.',
            },
            {
              id: 'sec-fc-2',
              topicTag: 'SSRF',
              front: 'Why must SSRF allowlists reject `169.254.169.254`?',
              back: 'It is the cloud instance link-local metadata endpoint exposing IAM/service credentials.',
            },
            {
              id: 'sec-fc-3',
              topicTag: 'Cookies',
              front: 'Which three flags harden authentication session cookies in browsers?',
              back: '`HttpOnly` (inaccessible to JS), `Secure` (HTTPS only), and `SameSite=Lax` or `Strict` (CSRF defense).',
            },
            {
              id: 'sec-fc-4',
              topicTag: 'Filesystem',
              front: 'What flaw does `startswith("/var/app")` introduce in path jail validation?',
              back: 'Sibling prefix bypasses like `/var/app_admin/secret` satisfy the string prefix while escaping the folder.',
            },
          ],
        },
        {
          id: 'sec-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: Applied App Security',
          durationMins: 18,
          passScore: 75,
          questions: [
            {
              id: 'sec-fe-1',
              prompt: 'Which defense eliminates SQL injection across arbitrary user strings?',
              options: [
                'Stripping single quotes via `.replace("\'", "")` only',
                'Parameterized prepared queries binding parameters separately from SQL syntax',
                'Hex-encoding SQL tables',
                'Using Base64 headers',
              ],
              correctIndex: 1,
              explanation: 'Bound parameters keep user values strictly in data slots, never parsed as SQL keywords.',
            },
            {
              id: 'sec-fe-2',
              prompt: 'Why should `resolved.startswith("/workspace")` fail audit review for `/workspace` path confinement?',
              options: [
                '`startswith` checks case insensitively',
                'A sibling path like `/workspace_private/key` satisfies the prefix unless `/` is checked cleanly',
                'Python prohibits `/workspace` literals',
                'POSIX treats `/` as wildcard',
              ],
              correctIndex: 1,
              explanation: 'Sibling directory names starting with the same prefix bypass naive `startswith` without a path separator.',
            },
            {
              id: 'sec-fe-3',
              prompt: 'Which cookie attribute prevents client-side JavaScript (`document.cookie`) from reading an auth session token?',
              options: ['SameSite=None', 'HttpOnly', 'Path=/', 'Max-Age'],
              correctIndex: 1,
              explanation: '`HttpOnly` hides the cookie from browser DOM script execution.',
            },
            {
              id: 'sec-fe-4',
              prompt: 'Which choice is safest for validating password logins on a backend database?',
              options: [
                'Comparing Base64 strings with `==`',
                'Storing random per-user salted Argon2id/scrypt hashes and comparing constant-time digests',
                'MD5 hashing with a static global salt',
                'Encrypting passwords with AES-ECB using one key',
              ],
              correctIndex: 1,
              explanation: 'Memory-hard per-user salted KDFs protect passwords even if database dumps leak.',
            },
          ],
        },
      ],
    },
  ],
};
