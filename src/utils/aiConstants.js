/**
 * Shared AI constants, limits, and validation helpers.
 *
 * Single source of truth — imported by AiPanel, AiPill, CsvUploadModal.
 * Limits mirror the backend config (app/config.py + app/guardrails/validators.py).
 */

// ---------------------------------------------------------------------------
// Model configuration
// ---------------------------------------------------------------------------
export const MODEL_OPTIONS = [
  { id: 'qwen2.5-coder:14b', label: 'Qwen 2.5 Coder 14B', enabled: true },
  { id: 'gpt-4o', label: 'GPT-4o', enabled: false },
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini', enabled: false },
  { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet', enabled: false },
  { id: 'claude-haiku-4-20250414', label: 'Claude Haiku', enabled: false },
]

export const AIRFLOW_MODEL = 'qwen2.5-coder:14b'
export const DEFAULT_MODEL = 'qwen2.5-coder:14b'

export function getModel(boardType) {
  return boardType === 'airflow' ? AIRFLOW_MODEL : DEFAULT_MODEL
}

// ---------------------------------------------------------------------------
// Limits (mirror backend app/config.py)
// ---------------------------------------------------------------------------
export const MAX_CHAT_MSG_LEN = 10_240       // 10 KB
export const MAX_CODE_LENGTH = 512_000        // 500 KB
export const MAX_SQL_LENGTH = 204_800         // 200 KB
export const MAX_CHAT_HISTORY = 50
export const MAX_FILE_SIZE_MB = 5
export const MAX_DESCRIBE_NODES = 200
export const MAX_ERROR_LENGTH = 10_000

// ---------------------------------------------------------------------------
// Secret / token detection patterns
// ---------------------------------------------------------------------------
const SECRET_PATTERNS = [
  // AWS credentials
  { pattern: /AKIA[0-9A-Z]{12,}/g, type: 'AWS Access Key' },
  { pattern: /(?:aws_access_key_id|AWS_ACCESS_KEY_ID)\s*[=:]\s*['"]?[A-Za-z0-9]{16,}/gi, type: 'AWS Access Key' },
  { pattern: /(?:aws_secret_access_key|AWS_SECRET_ACCESS_KEY)\s*[=:]\s*['"]?[A-Za-z0-9/+=]{20,}/gi, type: 'AWS Secret Key' },
  { pattern: /(?:aws_session_token|AWS_SESSION_TOKEN)\s*[=:]\s*['"]?[A-Za-z0-9/+=]{20,}/gi, type: 'AWS Session Token' },
  { pattern: /ghp_[A-Za-z0-9_]{36,}/g, type: 'GitHub Personal Access Token' },
  { pattern: /gho_[A-Za-z0-9_]{36,}/g, type: 'GitHub OAuth Token' },
  { pattern: /ghs_[A-Za-z0-9_]{36,}/g, type: 'GitHub Server Token' },
  { pattern: /github_pat_[A-Za-z0-9_]{22,}/g, type: 'GitHub Fine-grained Token' },
  { pattern: /xox[bpas]-[A-Za-z0-9-]{10,}/g, type: 'Slack Token' },
  { pattern: /sk-[A-Za-z0-9]{20,}/g, type: 'OpenAI / Stripe Secret Key' },
  { pattern: /sk_live_[A-Za-z0-9]{20,}/g, type: 'Stripe Live Secret Key' },
  { pattern: /pk_live_[A-Za-z0-9]{20,}/g, type: 'Stripe Live Publishable Key' },
  // Keys & certificates
  { pattern: /-----BEGIN\s+(?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g, type: 'Private Key' },
  { pattern: /-----BEGIN\s+(?:RSA |EC |DSA |OPENSSH )?PUBLIC KEY-----/g, type: 'Public Key' },
  { pattern: /-----BEGIN\s+CERTIFICATE-----/g, type: 'Certificate' },
  { pattern: /-----BEGIN\s+(?:ENCRYPTED\s+)?(?:RSA |EC |DSA )?PRIVATE KEY-----/g, type: 'Encrypted Private Key' },
  { pattern: /ssh-(?:rsa|ed25519|dss|ecdsa)\s+[A-Za-z0-9+/=]{40,}/g, type: 'SSH Public Key' },
  { pattern: /MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A[A-Za-z0-9+/=]{40,}/g, type: 'RSA Public Key (bare)' },
  // Connection strings (with credentials)
  { pattern: /(?:postgres|mysql|mongodb|redis|amqp):\/\/[^\s'"]+:[^\s'"]+@[^\s'"]+/g, type: 'Database Connection String' },
  { pattern: /jdbc:[a-z]+:\/\/[^\s'"]*(?:password|pwd)\s*=\s*[^\s&'"]+/gi, type: 'JDBC Connection String' },
  { pattern: /(?:Server|Data Source)\s*=[^\s;]*;\s*(?:.*?(?:Password|Pwd)\s*=\s*[^;]+)/gi, type: 'ODBC/ADO Connection String' },
  { pattern: /(?:mongodb\+srv):\/\/[^\s'"]+:[^\s'"]+@[^\s'"]+/g, type: 'MongoDB SRV Connection' },
  { pattern: /(?:ssh|sftp|ftp):\/\/[^\s'"]+:[^\s'"]+@[^\s'"]+/g, type: 'SSH/FTP Connection String' },
  { pattern: /(?:https?):\/\/[A-Za-z0-9._%+-]+:[^\s@'"]+@[^\s'"]+/g, type: 'HTTP Auth URL' },
  // Passphrase / secret assignments
  { pattern: /(?:passphrase|secret_key|api_key|api_secret|auth_token|access_token|client_secret|private_key)\s*[=:]\s*['"][^\s'"]{8,}['"]/gi, type: 'Passphrase / Secret Assignment' },
  // Airflow connection URIs
  { pattern: /(?:AIRFLOW_CONN_|airflow_conn_)[A-Za-z0-9_]+=\s*['"]?[^\s'"]+:\/\/[^\s'"]+/gi, type: 'Airflow Connection URI' },
  { pattern: /Connection\(\s*[^)]*(?:password|login)\s*=\s*['"][^'"]+['"]/gi, type: 'Airflow Connection Object' },
  // Tokens
  { pattern: /Bearer\s+[A-Za-z0-9\-._~+/]+=*/g, type: 'Bearer Token' },
  { pattern: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, type: 'JWT Token' },
  { pattern: /hvs\.[A-Za-z0-9_-]{24,}/g, type: 'Vault Service Token' },
  { pattern: /hvb\.[A-Za-z0-9_-]{24,}/g, type: 'Vault Batch Token' },
  { pattern: /s\.[A-Za-z0-9]{24,}/g, type: 'Vault Token (legacy)' },
  { pattern: /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/g, type: 'SendGrid API Key' },
  { pattern: /glpat-[A-Za-z0-9_-]{20,}/g, type: 'GitLab Personal Access Token' },
  { pattern: /(?:password|passwd|pwd)\s*[=:]\s*['"][^\s'"]{8,}['"]/gi, type: 'Hardcoded Password' },
]

/**
 * Scan text for potential secrets/tokens.
 * @returns {{ found: boolean, types: string[] }}
 */
export function containsSecrets(text) {
  if (!text) return { found: false, types: [] }
  const types = []
  for (const { pattern, type } of SECRET_PATTERNS) {
    // Reset lastIndex since patterns use /g flag
    pattern.lastIndex = 0
    if (pattern.test(text)) {
      types.push(type)
    }
  }
  return { found: types.length > 0, types: [...new Set(types)] }
}

/**
 * Redact detected secrets in text for safe display.
 */
export function sanitizeForDisplay(text) {
  if (!text) return text
  let result = text
  for (const { pattern, type } of SECRET_PATTERNS) {
    pattern.lastIndex = 0
    result = result.replace(pattern, `[REDACTED-${type.toUpperCase().replace(/\s+/g, '-')}]`)
  }
  return result
}

// ---------------------------------------------------------------------------
// Input validation helpers
// ---------------------------------------------------------------------------

/**
 * Validate a chat message before sending. Returns error string or null.
 */
export function validateChatMessage(text) {
  if (!text || !text.trim()) return 'Message cannot be empty'
  if (text.length > MAX_CHAT_MSG_LEN)
    return `Message is too long (${text.length.toLocaleString()} chars). Maximum is ${MAX_CHAT_MSG_LEN.toLocaleString()} characters.`
  return null
}

/**
 * Validate code before sending to fix/apply-fix. Returns error string or null.
 */
export function validateCodeLength(code) {
  if (!code) return 'No code provided'
  if (code.length > MAX_CODE_LENGTH)
    return `Code is too large (${(code.length / 1024).toFixed(0)} KB). Maximum is ${(MAX_CODE_LENGTH / 1024).toFixed(0)} KB.`
  return null
}

/**
 * Validate SQL length. Returns error string or null.
 */
export function validateSqlLength(sql) {
  if (sql && sql.length > MAX_SQL_LENGTH)
    return `SQL is too large (${(sql.length / 1024).toFixed(0)} KB). Maximum is ${(MAX_SQL_LENGTH / 1024).toFixed(0)} KB.`
  return null
}

/**
 * Validate a file before upload. Returns error string or null.
 */
export function validateFileUpload(file, expectedExtensions) {
  if (!file) return 'No file selected'

  const sizeMB = file.size / (1024 * 1024)
  if (sizeMB > MAX_FILE_SIZE_MB)
    return `File is too large (${sizeMB.toFixed(1)} MB). Maximum is ${MAX_FILE_SIZE_MB} MB.`

  if (expectedExtensions && expectedExtensions.length > 0) {
    const ext = '.' + file.name.split('.').pop().toLowerCase()
    if (!expectedExtensions.includes(ext))
      return `Invalid file type "${ext}". Expected: ${expectedExtensions.join(', ')}`
  }

  return null
}


