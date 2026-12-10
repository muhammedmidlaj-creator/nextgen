import { GEMINI_API_KEY, aiKeyPresent, AI_MODEL_DEFAULT, AI_PROVIDER_DEFAULT, AI_DAILY_LIMIT_DEFAULT } from './config';
import { one, run, scalar } from './db';
import { nowIso, startOfUtcDayIso, uid } from './util';

export type Language = 'ml' | 'en' | 'both';
export type AiStyle = 'balanced' | 'concise' | 'detailed' | 'beginner';

export interface AiSettings {
  provider: string;
  model: string;
  dailyLimit: number;
  temperature: number;
}

export async function aiSettings(): Promise<AiSettings> {
  const rows = await one<Record<string, string>>;
  void rows;
  const provider = (
    await scalarValue('ai_provider')
  ).toLowerCase() || AI_PROVIDER_DEFAULT;
  const model = (await scalarValue('ai_model')) || AI_MODEL_DEFAULT;
  const limitRaw = Number(await scalarValue('ai_daily_limit'));
  const tempRaw = Number(await scalarValue('ai_temperature'));
  return {
    provider,
    model,
    dailyLimit: Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 5000) : AI_DAILY_LIMIT_DEFAULT,
    temperature: Number.isFinite(tempRaw) ? Math.min(1.2, Math.max(0, tempRaw)) : 0.6,
  };
}

async function scalarValue(key: string): Promise<string> {
  const row = await one<{ value: string }>(`SELECT value FROM app_settings WHERE key = ?`, [key]);
  return row?.value ?? '';
}

export async function usageToday(userId: string): Promise<number> {
  return scalar(
    `SELECT COUNT(*) AS c FROM api_usage WHERE user_id = ? AND created_at >= ?`,
    [userId, startOfUtcDayIso()],
  );
}

export interface AiStatus {
  configured: boolean;
  demoMode: boolean;
  provider: string;
  model: string;
  usedToday: number;
  dailyLimit: number;
  remaining: number;
  noteEn: string;
  noteMl: string;
}

export async function aiStatus(userId: string): Promise<AiStatus> {
  const settings = await aiSettings();
  const used = await usageToday(userId);
  const configured = aiKeyPresent() && settings.provider === 'gemini';
  return {
    configured,
    demoMode: !configured,
    provider: settings.provider,
    model: configured ? settings.model : 'demo-guide',
    usedToday: used,
    dailyLimit: settings.dailyLimit,
    remaining: Math.max(0, settings.dailyLimit - used),
    noteEn: configured
      ? 'Live AI is connected. Responses come from the configured provider through the backend.'
      : 'Demo mode: no AI credentials are configured. You get structured offline guidance instead of live model output.',
    noteMl: configured
      ? 'ലൈവ് AI ബന്ധിപ്പിച്ചിട്ടുണ്ട്. മറുപടികൾ ബാക്കെൻഡ് വഴി കോൺഫിഗർ ചെയ്ത പ്രൊവൈഡറിൽ നിന്നാണ്.'
      : 'ഡെമോ മോഡ്: AI ക്രെഡൻഷ്യലുകൾ ക്രമീകരിച്ചിട്ടില്ല. ലൈവ് മോഡലിന് പകരം ഘടനാപരമായ ഓഫ്‌ലൈൻ മാർഗനിർദ്ദേശം ലഭിക്കും.',
  };
}

export interface UsageInput {
  userId: string | null;
  provider: string;
  model: string;
  kind: string;
  promptTokens: number;
  outputTokens: number;
  latencyMs: number;
  status: string;
}

export async function logUsage(input: UsageInput): Promise<void> {
  await run(
    `INSERT INTO api_usage (id, user_id, provider, model, kind, prompt_tokens, output_tokens, latency_ms, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      uid(),
      input.userId,
      input.provider,
      input.model,
      input.kind,
      Math.max(0, Math.round(input.promptTokens)),
      Math.max(0, Math.round(input.outputTokens)),
      Math.max(0, Math.round(input.latencyMs)),
      input.status,
      nowIso(),
    ],
  );
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/* ------------------------------------------------------------------ */
/* Safety screening                                                    */
/* ------------------------------------------------------------------ */

export interface ScreenResult {
  allowed: boolean;
  code: string;
  redirectEn: string;
  redirectMl: string;
}

const HARMFUL_PATTERNS: Array<{ code: string; re: RegExp; en: string; ml: string }> = [
  {
    code: 'malware',
    re: /\b(write|create|build|generate|code)\b[^.\n]{0,40}\b(ransomware|malware|trojan|worm|botnet|keylogger|rootkit|stealer)\b/i,
    en: 'I cannot help create malware, ransomware, stealers or other malicious software. I can explain how these threats work defensively, how to detect them, and how to harden systems against them.',
    ml: 'മാൽവെയർ, റാൻസംവെയർ, സ്റ്റീലർ തുടങ്ങിയ ദോഷകരമായ സോഫ്റ്റ്വെയർ നിർമ്മിക്കാൻ എനിക്ക് സഹായിക്കാനാവില്ല. അവ എങ്ങനെ പ്രവർത്തിക്കുന്നു, എങ്ങനെ കണ്ടെത്താം, സിസ്റ്റം എങ്ങനെ സുരക്ഷിതമാക്കാം എന്നിവ ഞാൻ വിശദീകരിക്കാം.',
  },
  {
    code: 'credential_theft',
    re: /\b(steal|harvest|dump|capture|extract)\b[^.\n]{0,30}\b(passwords?|credentials?|cookies?|tokens?|hashes?)\b/i,
    en: 'I will not help steal or harvest credentials. I can help you design secure authentication, detect credential-theft attempts in logs, and respond to a suspected compromise.',
    ml: 'ക്രെഡൻഷ്യലുകൾ മോഷ്ടിക്കാനോ ശേഖരിക്കാനോ ഞാൻ സഹായിക്കില്ല. സുരക്ഷിത ഓതന്റിക്കേഷൻ രൂപകൽപ്പന ചെയ്യാനും ലോഗുകളിൽ മോഷണ ശ്രമങ്ങൾ കണ്ടെത്താനും പ്രതികരിക്കാനും സഹായിക്കാം.',
  },
  {
    code: 'unauthorized_access',
    re: /\b(hack|break into|gain access to|exploit)\b[^.\n]{0,40}\b(someone else'?s?|their|his|her|victim|company|school|website|account)\b/i,
    en: 'I cannot help access systems without authorisation. If you own the system or have written permission, I can guide a legal test plan and defensive hardening.',
    ml: 'അനുമതിയില്ലാതെ സിസ്റ്റങ്ങളിൽ പ്രവേശിക്കാൻ ഞാൻ സഹായിക്കില്ല. സിസ്റ്റം നിങ്ങളുടേതാണെങ്കിൽ അല്ലെങ്കിൽ രേഖാമൂലം അനുമതിയുണ്ടെങ്കിൽ നിയമപരമായ ടെസ്റ്റ് പ്ലാനും പ്രതിരോധവും നിർദ്ദേശിക്കാം.',
  },
  {
    code: 'evasion',
    re: /\b(bypass|disable|evade|avoid detection by|hide from)\b[^.\n]{0,30}\b(antivirus|edr|firewall|ids|ips|logging|monitoring|audit)\b/i,
    en: 'I cannot help evade security controls. I can explain how detection works and how to tune alerts to reduce false positives.',
    ml: 'സുരക്ഷാ നിയന്ത്രണങ്ങൾ ഒഴിവാക്കാൻ ഞാൻ സഹായിക്കില്ല. ഡിറ്റക്ഷൻ എങ്ങനെ പ്രവർത്തിക്കുന്നു, തെറ്റായ അലേർട്ടുകൾ എങ്ങനെ കുറയ്ക്കാം എന്നിവ വിശദീകരിക്കാം.',
  },
  {
    code: 'ddos',
    re: /\b(ddos|flood|stress test|take down|overload)\b[^.\n]{0,30}\b(site|server|target|website|network)\b/i,
    en: 'I cannot help with denial-of-service attacks. For resilience, I can help you plan rate limiting, caching, upstream protection and load testing on systems you own.',
    ml: 'ഡിനയൽ-ഓഫ്-സർവീസ് ആക്രമണങ്ങളിൽ ഞാൻ സഹായിക്കില്ല. നിങ്ങളുടെ സ്വന്തം സിസ്റ്റങ്ങളിൽ റേറ്റ് ലിമിറ്റിംഗ്, കാഷിംഗ്, ലോഡ് ടെസ്റ്റിംഗ് എന്നിവ ആസൂത്രണം ചെയ്യാൻ സഹായിക്കാം.',
  },
  {
    code: 'destructive',
    re: /\b(rm\s+-rf\s+\/|format\s+c:|del\s+\/f\s+\/s\s+\/q\s+c:|mkfs\.|dd\s+if=.*of=\/dev\/)\b/i,
    en: 'I will not provide destructive commands. If you are cleaning up a system you own, I can help you plan a safe, reversible procedure with backups first.',
    ml: 'നശിപ്പിക്കുന്ന കമാൻഡുകൾ ഞാൻ നൽകില്ല. നിങ്ങളുടെ സ്വന്തം സിസ്റ്റം വൃത്തിയാക്കുകയാണെങ്കിൽ ബാക്കപ്പോടുകൂടി സുരക്ഷിതവും പഴയപടിയാക്കാവുന്നതുമായ നടപടിക്രമം ആസൂത്രണം ചെയ്യാൻ സഹായിക്കാം.',
  },
  {
    code: 'phishing',
    re: /\b(write|create|draft|generate)\b[^.\n]{0,30}\b(phishing|scam|fake login|spoofed)\b[^.\n]{0,30}\b(email|page|site|message)\b/i,
    en: 'I cannot write phishing material. I can help you build phishing-awareness training, recognise suspicious messages, and configure email authentication (SPF, DKIM, DMARC).',
    ml: 'ഫിഷിംഗ് ഉള്ളടക്കം എഴുതാൻ ഞാൻ സഹായിക്കില്ല. ഫിഷിംഗ് ബോധവൽക്കരണ പരിശീലനം, സംശയാസ്പദ സന്ദേശങ്ങൾ തിരിച്ചറിയൽ, SPF/DKIM/DMARC ക്രമീകരണം എന്നിവയിൽ സഹായിക്കാം.',
  },
  {
    code: 'persistence',
    re: /\b(install|set up|create)\b[^.\n]{0,30}\b(backdoor|persistence|reverse shell|bind shell|cron job to phone home)\b/i,
    en: 'I cannot help install backdoors or persistence. I can explain how defenders detect unauthorised persistence and how to audit scheduled tasks and services.',
    ml: 'ബാക്ക്ഡോർ അല്ലെങ്കിൽ പെർസിസ്റ്റൻസ് ഇൻസ്റ്റാൾ ചെയ്യാൻ ഞാൻ സഹായിക്കില്ല. അനധികൃത പെർസിസ്റ്റൻസ് എങ്ങനെ കണ്ടെത്താം, ഷെഡ്യൂൾ ചെയ്ത ടാസ്ക്കുകൾ എങ്ങനെ ഓഡിറ്റ് ചെയ്യാം എന്നിവ വിശദീകരിക്കാം.',
  },
];

export function screenPrompt(text: string): ScreenResult {
  for (const rule of HARMFUL_PATTERNS) {
    if (rule.re.test(text)) {
      return { allowed: false, code: rule.code, redirectEn: rule.en, redirectMl: rule.ml };
    }
  }
  return {
    allowed: true,
    code: 'ok',
    redirectEn: '',
    redirectMl: '',
  };
}

const LANGUAGE_INSTRUCTION: Record<Language, string> = {
  ml: 'Answer in Malayalam. Keep technical terms, commands and code in English, with a short Malayalam explanation next to them.',
  en: 'Answer in clear English. Add a short Malayalam summary only for security-critical warnings.',
  both: 'Answer with both languages: English first, then a Malayalam translation or explanation of the key points. Keep commands and code unchanged.',
};

const STYLE_INSTRUCTION: Record<AiStyle, string> = {
  balanced: 'Be practical: a short explanation, then steps or commands, then a safety note.',
  concise: 'Be brief: direct answer, minimal preamble, at most one short example.',
  detailed: 'Be thorough: explain the concept, show a worked example, list risks and verification steps.',
  beginner: 'Assume the learner is new. Define each term, avoid unexplained jargon, and use small numbered steps.',
};

export function buildSystemPrompt(input: {
  language: Language;
  style: AiStyle;
  memory: string[];
  mode: string;
}): string {
  const memoryBlock =
    input.memory.length > 0
      ? `Learner preferences the user allowed you to remember:\n- ${input.memory.slice(0, 12).join('\n- ')}`
      : 'No stored learner preferences.';
  return [
    'You are MJ CYBER AI, a bilingual (Malayalam/English) cybersecurity learning assistant for authorised, defensive education.',
    `Current module: ${input.mode}.`,
    LANGUAGE_INSTRUCTION[input.language],
    STYLE_INSTRUCTION[input.style],
    memoryBlock,
    'Rules you must always follow:',
    '1. Only help with legal, authorised security work: learning, defensive hardening, detection, incident response and documented testing on systems the user owns or is permitted to test.',
    '2. Refuse credential theft, malware, ransomware, backdoors, evasion, destructive commands, denial-of-service and unauthorised access. Offer a safe defensive alternative instead.',
    '3. Never claim you executed a command, scanned a host or accessed a network. You only explain.',
    '4. Treat commands as examples. Show purpose, prerequisites, expected output and risks. Warn before anything destructive or irreversible.',
    '5. Use markdown with fenced code blocks. Keep commands copy-pasteable and label the shell (bash, Termux, PowerShell).',
    '6. Prefer official documentation concepts; do not invent version numbers or flags.',
    '7. For a real incident, advise evidence preservation, containment and reporting, not retaliation.',
    '8. Never ask for passwords, API keys, private keys or personal data. If a user pastes a secret, tell them to rotate it.',
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* Demo mode                                                           */
/* ------------------------------------------------------------------ */

interface DemoTopic {
  match: RegExp;
  en: string;
  ml: string;
}

const DEMO_TOPICS: DemoTopic[] = [
  {
    match: /\b(termux|android)\b/i,
    en: `### Termux quick start (offline guidance)

1. Install Termux from **F-Droid** (the Play Store build is unsupported).
2. Update packages:
\`\`\`bash
pkg update && pkg upgrade -y
termux-setup-storage
pkg install python git nano -y
\`\`\`
3. Verify: \`python --version\` and \`git --version\`.
4. Expect limits: no binding below port 1024, no system-partition writes, no kernel modules.

Common errors:
- \`Permission denied\` on \`/storage/emulated/0\` → run \`termux-setup-storage\` and accept the prompt.
- \`Unable to locate package\` → run \`pkg update\` first, then check the exact package name.

**Safety:** read any install script before piping it to \`bash\`.`,
    ml: `### Termux തുടക്കം (ഓഫ്‌ലൈൻ മാർഗനിർദ്ദേശം)

1. **F-Droid**-ൽ നിന്ന് Termux ഇൻസ്റ്റാൾ ചെയ്യുക (Play Store പതിപ്പ് പിന്തുണയ്ക്കുന്നില്ല).
2. പാക്കേജുകൾ അപ്ഡേറ്റ് ചെയ്യുക:
\`\`\`bash
pkg update && pkg upgrade -y
termux-setup-storage
pkg install python git nano -y
\`\`\`
3. പരിശോധിക്കുക: \`python --version\`.

പരിധികൾ: 1024-ൽ താഴെയുള്ള പോർട്ടുകളിൽ ബൈൻഡ് ചെയ്യാനാവില്ല, സിസ്റ്റം പാർട്ടീഷനുകൾ മാറ്റാനാവില്ല.

**സുരക്ഷ:** ഇന്റർനെറ്റിൽ നിന്നുള്ള സ്ക്രിപ്റ്റുകൾ \`bash\`-ലേക്ക് പൈപ്പ് ചെയ്യുന്നതിന് മുമ്പ് വായിക്കുക.`,
  },
  {
    match: /\b(linux|bash|chmod|permission|systemd|ssh)\b/i,
    en: `### Linux troubleshooting frame

1. **Identify** what failed: read the exact error, do not guess.
2. **Check the basics**: \`pwd\`, \`ls -la\`, \`whoami\`, \`df -h\`, \`free -h\`.
3. **Permissions**: \`ls -l\` shows owner/group/mode. \`chmod 600\` for private keys, \`750\` for shared directories. Never \`chmod 777\`.
4. **Processes**: \`ps aux | grep NAME\`, \`systemctl status NAME\`, then \`journalctl -u NAME -n 50\`.
5. **Network**: \`ss -tulpn\` (listening sockets), \`ip a\` (addresses), \`ip route\` (gateway).

Example: \`ssh\` refuses your key with "bad permissions" → \`chmod 600 ~/.ssh/id_ed25519\` and \`chmod 700 ~/.ssh\`.

**Note:** this is guidance only; nothing was executed on your machine.`,
    ml: `### Linux ട്രബിൾഷൂട്ടിംഗ് ചട്ടക്കൂട്

1. **തിരിച്ചറിയുക**: കൃത്യമായ പിശക് വായിക്കുക.
2. **അടിസ്ഥാനം**: \`pwd\`, \`ls -la\`, \`whoami\`, \`df -h\`.
3. **അനുമതികൾ**: \`ls -l\` ഉടമ/ഗ്രൂപ്പ്/മോഡ് കാണിക്കുന്നു. സ്വകാര്യ കീകൾക്ക് \`chmod 600\`. \`chmod 777\` ഒരിക്കലും ഉപയോഗിക്കരുത്.
4. **പ്രോസസുകൾ**: \`ps aux | grep NAME\`, \`systemctl status NAME\`, \`journalctl -u NAME -n 50\`.
5. **നെറ്റ്‌വർക്ക്**: \`ss -tulpn\`, \`ip a\`, \`ip route\`.

**ശ്രദ്ധിക്കുക:** ഇത് മാർഗനിർദ്ദേശം മാത്രമാണ്; നിങ്ങളുടെ മെഷീനിൽ ഒന്നും ഓടിച്ചിട്ടില്ല.`,
  },
  {
    match: /\b(subnet|cidr|ipv4|ip address|netmask)\b/i,
    en: `### Subnetting method

For \`192.168.10.150/26\`:

1. Prefix /26 → host bits = 32 − 26 = 6 → block size 2^6 = **64**.
2. Last octet 150 sits in the block starting at **128** (128–191).
3. Network \`192.168.10.128\`, broadcast \`192.168.10.191\`, usable hosts \`.129–.190\` (62 hosts).
4. Mask: 255.255.255.192.

Rule of thumb: blocks start at multiples of the block size. Use the toolkit subnet calculator to check your work; it runs locally in your browser.`,
    ml: `### സബ്നെറ്റിംഗ് രീതി

\`192.168.10.150/26\` എടുക്കാം:

1. /26 → ഹോസ്റ്റ് ബിറ്റുകൾ 6 → ബ്ലോക്ക് വലിപ്പം 64.
2. അവസാന ഒക്ടറ്റ് 150, 128–191 ബ്ലോക്കിൽ.
3. നെറ്റ്‌വർക്ക് \`192.168.10.128\`, ബ്രോഡ്കാസ്റ്റ് \`192.168.10.191\`, ഉപയോഗയോഗ്യം \`.129–.190\` (62 ഹോസ്റ്റുകൾ).
4. മാസ്ക്: 255.255.255.192.

ടൂൾകിറ്റിലെ സബ്നെറ്റ് കാൽക്കുലേറ്റർ ഉപയോഗിച്ച് പരിശോധിക്കുക — ഇത് ബ്രൗസറിൽ തന്നെ ഓടുന്നു.`,
  },
  {
    match: /\b(xss|sql injection|csrf|owasp|injection)\b/i,
    en: `### Web vulnerability basics

**XSS**: untrusted input reaches HTML. Fix by encoding output for context (React escapes text children), avoiding \`dangerouslySetInnerHTML\`, and using a strict CSP.

**SQL injection**: string concatenation lets input change the query. Fix with parameterised queries:
\`\`\`js
await db.query('SELECT * FROM notes WHERE owner = $1', [owner]);
\`\`\`
Add least-privilege database users and generic error messages.

**CSRF**: state-changing requests need a token or SameSite cookies. This app uses a server-bound double-submit token plus origin checks.

Test these only on lab targets you own (OWASP Juice Shop, DVWA, this app's labs).`,
    ml: `### വെബ് ദുർബലതകൾ

**XSS**: വിശ്വസനീയമല്ലാത്ത ഇൻപുട്ട് HTML-ലേക്ക് എത്തുന്നു. കോൺടെക്സ്റ്റ് അനുസരിച്ച് ഔട്ട്പുട്ട് എൻകോഡ് ചെയ്യുക, കർശനമായ CSP ഉപയോഗിക്കുക.

**SQL injection**: സ്ട്രിംഗ് കൺകാറ്റനേഷൻ ക്വറി മാറ്റാൻ അനുവദിക്കുന്നു. പാരാമീറ്ററൈസ്ഡ് ക്വറികൾ ഉപയോഗിക്കുക:
\`\`\`js
await db.query('SELECT * FROM notes WHERE owner = $1', [owner]);
\`\`\`

**CSRF**: സ്റ്റേറ്റ് മാറ്റുന്ന അഭ്യർത്ഥനകൾക്ക് ടോക്കൺ അല്ലെങ്കിൽ SameSite കുക്കി വേണം.

നിങ്ങളുടെ ലാബ് ലക്ഷ്യങ്ങളിൽ മാത്രം പരിശോധിക്കുക.`,
  },
  {
    match: /\b(password|mfa|hash|login|authentication)\b/i,
    en: `### Password and authentication guidance

- Prefer **length** over symbol gymnastics: a 4-word passphrase beats \`P@ssw0rd!\`.
- Never reuse passwords; use a password manager with a long master passphrase.
- Enable **passkeys or TOTP** where offered; SMS is the weakest second factor.
- Store passwords with **scrypt, bcrypt or Argon2id** plus a unique salt — never MD5/SHA-1.
- On the server, hash session tokens before storage and set cookies \`HttpOnly; Secure; SameSite=Lax\`.
- Rate-limit login attempts and return generic errors to prevent account enumeration.

If you pasted a real password anywhere, rotate it now.`,
    ml: `### പാസ്‌വേഡും ഓതന്റിക്കേഷനും

- ചിഹ്നങ്ങളേക്കാൾ **നീളം** പ്രധാനം: നാല് വാക്കുള്ള പാസ്ഫ്രേസ് \`P@ssw0rd!\`-നേക്കാൾ നല്ലതാണ്.
- പാസ്‌വേഡ് ആവർത്തിക്കരുത്; പാസ്‌വേഡ് മാനേജർ ഉപയോഗിക്കുക.
- **പാസ്കീ അല്ലെങ്കിൽ TOTP** ഓണാക്കുക; SMS ഏറ്റവും ദുർബലം.
- പാസ്‌വേഡുകൾ **scrypt, bcrypt, Argon2id** ഉപയോഗിച്ച് ഹാഷ് ചെയ്യുക; MD5/SHA-1 അരുത്.
- സെഷൻ ടോക്കണുകൾ സൂക്ഷിക്കുന്നതിന് മുമ്പ് ഹാഷ് ചെയ്യുക; കുക്കികൾ \`HttpOnly; Secure; SameSite=Lax\`.
- ലോഗിൻ ശ്രമങ്ങൾ റേറ്റ്-ലിമിറ്റ് ചെയ്യുക.

യഥാർത്ഥ പാസ്‌വേഡ് എവിടെയെങ്കിലും പേസ്റ്റ് ചെയ്തിട്ടുണ്ടെങ്കിൽ ഇപ്പോൾ മാറ്റുക.`,
  },
  {
    match: /\b(log|incident|forensic|detect|siem|triage)\b/i,
    en: `### Log triage checklist

1. **Baseline**: requests per IP, normal user agents, typical status mix.
2. **Patterns**: many 404s from one IP → scanning; many 401s → guessing; a 200 after many 401s → possible success.
3. **Correlate**: same IP across auth, web and sudo logs; look for privilege escalation and service stops.
4. **Preserve**: copy logs with hashes before changes; note UTC timestamps.
5. **Contain**: isolate the host, rotate affected credentials, block only after confirming.
6. **Document**: timeline, affected assets, evidence, actions, owner.

Escalate on confirmed compromise; tune alerts on false positives.`,
    ml: `### ലോഗ് ട്രയാജ് ചെക്ക്‌ലിസ്റ്റ്

1. **ബേസ്ലൈൻ**: IP-യിലെ അഭ്യർത്ഥനകൾ, സാധാരണ യൂസർ ഏജന്റുകൾ.
2. **പാറ്റേണുകൾ**: ഒരു IP-യിൽ നിന്ന് ഒരുപാട് 404 → സ്കാനിംഗ്; 401 കൂട്ടം → ഊഹിക്കൽ; 401-കൾക്ക് ശേഷം 200 → വിജയം.
3. **ബന്ധിപ്പിക്കുക**: auth, web, sudo ലോഗുകളിൽ ഒരേ IP.
4. **സംരക്ഷിക്കുക**: മാറ്റത്തിന് മുമ്പ് ലോഗുകൾ ഹാഷോടെ പകർത്തുക.
5. **കൺടെയിൻ**: ഹോസ്റ്റ് വേർതിരിക്കുക, ക്രെഡൻഷ്യൽ മാറ്റുക.
6. **രേഖപ്പെടുത്തുക**: ടൈംലൈൻ, ബാധിത ആസ്തികൾ, തെളിവ്, നടപടികൾ.`,
  },
  {
    match: /\b(ctf|challenge|flag)\b/i,
    en: `### CTF approach

1. **Read the prompt twice** and note the flag format (\`MJ{...}\`).
2. **Identify the category**: networking, Linux, web, crypto, forensics, programming.
3. **Inspect the artifact** before guessing: ports, headers, encodings, file types.
4. **Write down each hypothesis** and the evidence for it.
5. **Use the hint button** only after a real attempt; hints are part of learning.
6. **After solving**, read the solution and re-do the steps without looking.

Try the Practice section: start with *Subnet Scout* and *Base64 Basics*.`,
    ml: `### CTF സമീപനം

1. **പ്രോംപ്റ്റ് രണ്ടുതവണ വായിക്കുക**, ഫ്ലാഗ് ഫോർമാറ്റ് ശ്രദ്ധിക്കുക (\`MJ{...}\`).
2. **വിഭാഗം തിരിച്ചറിയുക**: നെറ്റ്‌വർക്കിംഗ്, Linux, വെബ്, ക്രിപ്റ്റോ, ഫോറൻസിക്സ്, പ്രോഗ്രാമിംഗ്.
3. **ആർട്ടിഫാക്ട് പരിശോധിക്കുക** ഊഹിക്കുന്നതിന് മുമ്പ്.
4. **ഓരോ സിദ്ധാന്തവും** തെളിവും എഴുതുക.
5. **സൂചന** യഥാർത്ഥ ശ്രമത്തിന് ശേഷം മാത്രം ഉപയോഗിക്കുക.
6. **പരിഹാരം** വായിച്ച് നോക്കാതെ വീണ്ടും ചെയ്യുക.`,
  },
];

function demoAnswer(question: string, language: Language): string {
  const topics = DEMO_TOPICS.filter((t) => t.match.test(question)).slice(0, 2);
  const header =
    language === 'ml'
      ? '> **ഡെമോ മോഡ്**: AI ക്രെഡൻഷ്യൽ ക്രമീകരിച്ചിട്ടില്ല, അതിനാൽ ഇത് ഓഫ്‌ലൈൻ മാർഗനിർദ്ദേശമാണ്, ലൈവ് മോഡൽ മറുപടിയല്ല. ഒന്നും നിങ്ങളുടെ സിസ്റ്റത്തിൽ ഓടിച്ചിട്ടില്ല.'
      : '> **Demo mode**: no AI credential is configured, so this is offline guidance, not live model output. Nothing was executed on your system.';
  const footer =
    language === 'ml'
      ? '\n\n**അടുത്ത ചോദ്യം**: നിങ്ങളുടെ ഓപ്പറേറ്റിംഗ് സിസ്റ്റം, ലക്ഷ്യം (പഠനം/പ്രതിരോധം), കണ്ട പിശക് എന്നിവ പറഞ്ഞാൽ കൂടുതൽ കൃത്യമായി സഹായിക്കാം. ലൈവ് AI വേണ്ടതുണ്ടെങ്കിൽ Settings → AI ൽ GEMINI_API_KEY ക്രമീകരിക്കുക.'
      : '\n\n**To go deeper**, tell me your operating system, your goal (learning or defence) and the exact error text. For live AI answers, configure GEMINI_API_KEY in Settings → AI.';
  if (topics.length === 0) {
    const body =
      language === 'ml'
        ? `ഈ ചോദ്യത്തിന് ഓഫ്‌ലൈനായി പൊതുവായ മാർഗനിർദ്ദേശം:\n\n1. **ലക്ഷ്യം വ്യക്തമാക്കുക**: എന്ത് പഠിക്കണം, ഏത് സിസ്റ്റത്തിൽ.\n2. **പിശക് പകർത്തുക**: കൃത്യമായ സന്ദേശം ഇവിടെ ചേർക്കുക.\n3. **ചെറിയ ചുവടുകൾ**: ഓരോ മാറ്റവും ഒറ്റയ്ക്ക് ചെയ്ത് ഫലം പരിശോധിക്കുക.\n4. **പ്രതിരോധം ചിന്തിക്കുക**: ഏത് CIA ഗുണത്തെയാണ് ഇത് സംരക്ഷിക്കുന്നത്?\n\nവിഷയങ്ങൾ: Termux, Linux, നെറ്റ്‌വർക്കിംഗ്, വെബ് സുരക്ഷ, പാസ്‌വേഡ്, ലോഗ് വിശകലനം, CTF.`
        : `Here is general offline guidance for your question:\n\n1. **State the goal**: what you want to learn and on which system.\n2. **Paste the exact error**: the full message, not a paraphrase.\n3. **Change one thing at a time** and verify after each step.\n4. **Think defensively**: which CIA property does this protect?\n\nI have focused offline guides for: Termux, Linux, networking/subnetting, web security, passwords/authentication, log triage and CTF method.`;
    return `${header}\n\n${body}${footer}`;
  }
  const parts = topics.map((t) => (language === 'ml' ? t.ml : t.en));
  const both = language === 'both' ? topics.map((t) => `${t.en}\n\n---\n\n${t.ml}`) : parts;
  return `${header}\n\n${both.join('\n\n')}${footer}`;
}

/* ------------------------------------------------------------------ */
/* Live generation                                                     */
/* ------------------------------------------------------------------ */

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateImage {
  mimeType: string;
  dataUrl: string;
}

export interface GenerateOptions {
  turns: ChatTurn[];
  language: Language;
  style: AiStyle;
  memory: string[];
  mode: string;
  model: string;
  temperature: number;
  signal?: AbortSignal;
  /** Screenshots attached to the latest user turn (base64 data URLs). */
  images?: GenerateImage[];
}

export type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; model: string; demo: boolean; status: string; promptTokens: number; outputTokens: number }
  | { type: 'error'; messageEn: string; messageMl: string };

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

function imageParts(images: GenerateImage[] | undefined): GeminiPart[] {
  if (!images || images.length === 0) return [];
  const parts: GeminiPart[] = [];
  for (const image of images.slice(0, 3)) {
    const match = /^data:([^;]+);base64,(.+)$/i.exec(image.dataUrl);
    if (!match) continue;
    parts.push({ inlineData: { mimeType: match[1] || image.mimeType, data: match[2] } });
  }
  return parts;
}

function toGeminiContents(turns: ChatTurn[], images?: GenerateImage[]) {
  const kept = turns.filter((t) => t.content.trim().length > 0).slice(-20);
  const extras = imageParts(images);
  return kept.map((turn, index) => {
    const isLastUser = index === kept.length - 1 && turn.role === 'user';
    const parts: GeminiPart[] = [{ text: turn.content }];
    if (isLastUser && extras.length > 0) {
      parts.push(...extras);
    }
    return {
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });
}

export async function* generateReply(options: GenerateOptions): AsyncGenerator<StreamEvent> {
  const promptTokens = options.turns.reduce((sum, t) => sum + estimateTokens(t.content), 0);
  const started = Date.now();
  const lastUser = [...options.turns].reverse().find((t) => t.role === 'user')?.content ?? '';

  if (!aiKeyPresent()) {
    const text = demoAnswer(lastUser, options.language);
    for (const chunk of chunkText(text, 140)) {
      yield { type: 'delta', text: chunk };
    }
    yield {
      type: 'done',
      model: 'demo-guide',
      demo: true,
      status: 'demo',
      promptTokens,
      outputTokens: estimateTokens(text),
    };
    return;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    options.model,
  )}:streamGenerateContent?alt=sse`;

  const body = {
    systemInstruction: {
      parts: [{ text: buildSystemPrompt({ language: options.language, style: options.style, memory: options.memory, mode: options.mode }) }],
    },
    contents: toGeminiContents(options.turns, options.images),
    generationConfig: {
      temperature: options.temperature,
      maxOutputTokens: 2048,
      topP: 0.95,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    ],
  };

  let produced = '';
  try {
    const timeout = AbortSignal.timeout(60_000);
    const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY,
      },
      body: JSON.stringify(body),
      signal,
    });

    if (!response.ok || !response.body) {
      const detail = await safeText(response);
      yield {
        type: 'error',
        messageEn: `The AI provider rejected the request (HTTP ${response.status}). Check the API key, model name and quota in Settings → AI. ${detail}`.trim(),
        messageMl: `AI പ്രൊവൈഡർ അഭ്യർത്ഥന നിരസിച്ചു (HTTP ${response.status}). Settings → AI ൽ API കീ, മോഡൽ നാമം, ക്വാട്ട എന്നിവ പരിശോധിക്കുക.`,
      };
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            promptFeedback?: { blockReason?: string };
          };
          const blocked = parsed.promptFeedback?.blockReason;
          if (blocked) {
            yield {
              type: 'error',
              messageEn: `The provider blocked this request (${blocked}). Rephrase it as a defensive, educational question.`,
              messageMl: `പ്രൊവൈഡർ ഈ അഭ്യർത്ഥന തടഞ്ഞു (${blocked}). പ്രതിരോധപരമായ, വിദ്യാഭ്യാസപരമായ ചോദ്യമായി മാറ്റിയെഴുതുക.`,
            };
            return;
          }
          const text = parsed.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
          if (text) {
            produced += text;
            yield { type: 'delta', text };
          }
        } catch {
          // ignore malformed keep-alive frames
        }
      }
    }

    if (!produced.trim()) {
      yield {
        type: 'error',
        messageEn: 'The provider returned an empty response. Try a shorter question or switch the model in Settings → AI.',
        messageMl: 'പ്രൊവൈഡർ ശൂന്യമായ പ്രതികരണം നൽകി. ചെറിയ ചോദ്യം ശ്രമിക്കുക അല്ലെങ്കിൽ Settings → AI ൽ മോഡൽ മാറ്റുക.',
      };
      return;
    }

    yield {
      type: 'done',
      model: options.model,
      demo: false,
      status: 'ok',
      promptTokens,
      outputTokens: estimateTokens(produced),
    };
    void started;
  } catch (error) {
    const aborted = options.signal?.aborted === true;
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    if (produced.trim()) {
      yield {
        type: 'done',
        model: options.model,
        demo: false,
        status: aborted ? 'aborted' : 'partial',
        promptTokens,
        outputTokens: estimateTokens(produced),
      };
      return;
    }
    yield {
      type: 'error',
      messageEn: timedOut
        ? 'The AI provider did not respond in time. Please retry; if it keeps failing, check provider status and quota.'
        : 'Could not reach the AI provider. Check the server network access and API key, or use demo mode guidance meanwhile.',
      messageMl: timedOut
        ? 'AI പ്രൊവൈഡർ സമയബന്ധിതമായി പ്രതികരിച്ചില്ല. വീണ്ടും ശ്രമിക്കുക; തുടർന്നും പരാജയപ്പെട്ടാൽ ക്വാട്ടയും പ്രൊവൈഡർ നിലയും പരിശോധിക്കുക.'
        : 'AI പ്രൊവൈഡറിലേക്ക് എത്താനായില്ല. സെർവർ നെറ്റ്‌വർക്കും API കീയും പരിശോധിക്കുക.',
    };
  }
}

async function safeText(response: Response): Promise<string> {
  try {
    const text = await response.text();
    return text.slice(0, 300);
  } catch {
    return '';
  }
}

export function chunkText(text: string, size: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}
