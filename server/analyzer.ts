import type { Severity } from './util';

export type AnalysisLanguage = 'python' | 'javascript' | 'html' | 'sql' | 'php' | 'bash' | 'unknown';

export interface Finding {
  ruleId: string;
  severity: Severity;
  confidence: 'high' | 'medium' | 'low';
  category: string;
  line: number;
  column: number;
  snippet: string;
  titleEn: string;
  titleMl: string;
  explanationEn: string;
  explanationMl: string;
  remediationEn: string;
  remediationMl: string;
  fixEn?: string;
  fixMl?: string;
  cwe?: string;
}

export interface AnalysisResult {
  language: AnalysisLanguage;
  findings: Finding[];
  counts: Record<Severity, number>;
  highestSeverity: Severity;
  summaryEn: string;
  summaryMl: string;
  limitationsEn: string;
  limitationsMl: string;
}

const SEVERITY_ORDER: Severity[] = ['info', 'low', 'medium', 'high', 'critical'];

export function severityRank(severity: Severity): number {
  return SEVERITY_ORDER.indexOf(severity);
}

export function highestSeverity(findings: Finding[]): Severity {
  return findings.reduce<Severity>(
    (worst, f) => (severityRank(f.severity) > severityRank(worst) ? f.severity : worst),
    'info',
  );
}

interface Rule {
  id: string;
  languages: AnalysisLanguage[];
  severity: Severity;
  confidence: 'high' | 'medium' | 'low';
  category: string;
  cwe?: string;
  pattern: RegExp;
  titleEn: string;
  titleMl: string;
  explanationEn: string;
  explanationMl: string;
  remediationEn: string;
  remediationMl: string;
  fixEn?: string;
  fixMl?: string;
}

const RULES: Rule[] = [
  {
    id: 'py-eval-input',
    languages: ['python'],
    severity: 'critical',
    confidence: 'high',
    category: 'Injection',
    cwe: 'CWE-95',
    pattern: /\beval\s*\(|\bexec\s*\(/,
    titleEn: 'Dynamic code execution with eval/exec',
    titleMl: 'eval/exec ഉപയോഗിച്ചുള്ള ഡൈനാമിക് കോഡ് എക്സിക്യൂഷൻ',
    explanationEn:
      'eval() and exec() run arbitrary Python. If any part of the string comes from a request, file or user input, an attacker can execute their own code on your server.',
    explanationMl:
      'eval(), exec() എന്നിവ ഏത് Python കോഡും ഓടിക്കും. സ്ട്രിംഗിൽ ഉപയോക്തൃ ഇൻപുട്ട് ഉണ്ടെങ്കിൽ ആക്രമണകാരന് സ്വന്തം കോഡ് സെർവറിൽ ഓടിക്കാം.',
    remediationEn:
      'Remove eval/exec. Parse data with json.loads, ast.literal_eval for constants, or an explicit mapping of allowed operations.',
    remediationMl:
      'eval/exec ഒഴിവാക്കുക. json.loads, ast.literal_eval അല്ലെങ്കിൽ അനുവദനീയമായ പ്രവർത്തനങ്ങളുടെ മാപ്പിംഗ് ഉപയോഗിക്കുക.',
    fixEn: 'value = json.loads(payload)  # never eval(payload)',
    fixMl: 'value = json.loads(payload)  # eval(payload) ഒരിക്കലും ഉപയോഗിക്കരുത്',
  },
  {
    id: 'py-shell-true',
    languages: ['python'],
    severity: 'high',
    confidence: 'high',
    category: 'Command injection',
    cwe: 'CWE-78',
    pattern: /subprocess\.(run|call|Popen|check_output)\s*\([^)]*shell\s*=\s*True|os\.(system|popen)\s*\(/,
    titleEn: 'Shell command built from a string',
    titleMl: 'സ്ട്രിംഗിൽ നിന്ന് നിർമ്മിച്ച ഷെൽ കമാൻഡ്',
    explanationEn:
      'shell=True and os.system pass the string to a shell, so characters like ;, | and $() let input add extra commands.',
    explanationMl:
      'shell=True, os.system എന്നിവ സ്ട്രിംഗ് ഷെല്ലിന് നൽകുന്നു; ;, |, $() പോലുള്ള പ്രതീകങ്ങൾ കൂടുതൽ കമാൻഡുകൾ ചേർക്കാൻ അനുവദിക്കുന്നു.',
    remediationEn:
      'Pass an argument list with shell=False and validate against an allowlist. Use shutil/subprocess APIs instead of shell pipelines.',
    remediationMl:
      'shell=False ഉപയോഗിച്ച് ആർഗ്യുമെന്റ് ലിസ്റ്റ് നൽകുക, അനുവദനീയമായ ലിസ്റ്റിനെതിരെ പരിശോധിക്കുക.',
    fixEn: 'subprocess.run(["ping", "-c", "1", host], shell=False, check=True)',
    fixMl: 'subprocess.run(["ping", "-c", "1", host], shell=False, check=True)',
  },
  {
    id: 'py-pickle',
    languages: ['python'],
    severity: 'high',
    confidence: 'high',
    category: 'Unsafe deserialization',
    cwe: 'CWE-502',
    pattern: /pickle\.loads?\s*\(|yaml\.load\s*\((?![^)]*Loader\s*=\s*yaml\.SafeLoader)/,
    titleEn: 'Unsafe deserialization',
    titleMl: 'സുരക്ഷിതമല്ലാത്ത ഡീസീരിയലൈസേഷൻ',
    explanationEn:
      'pickle and unsafe yaml.load can construct arbitrary objects and run code when loading untrusted data.',
    explanationMl:
      'pickle, സുരക്ഷിതമല്ലാത്ത yaml.load എന്നിവ വിശ്വസനീയമല്ലാത്ത ഡാറ്റ ലോഡ് ചെയ്യുമ്പോൾ കോഡ് ഓടിക്കാനും ഒബ്ജക്ടുകൾ നിർമ്മിക്കാനും കഴിയും.',
    remediationEn: 'Use json for data interchange, or yaml.safe_load(). Never unpickle data from a network or upload.',
    remediationMl: 'ഡാറ്റയ്ക്ക് json അല്ലെങ്കിൽ yaml.safe_load() ഉപയോഗിക്കുക. നെറ്റ്‌വർക്കിൽ നിന്നുള്ള pickle ഒരിക്കലും ലോഡ് ചെയ്യരുത്.',
    fixEn: 'data = yaml.safe_load(text)',
    fixMl: 'data = yaml.safe_load(text)',
  },
  {
    id: 'py-sql-format',
    languages: ['python'],
    severity: 'high',
    confidence: 'high',
    category: 'SQL injection',
    cwe: 'CWE-89',
    pattern: /(execute|executemany)\s*\(\s*(f["']|["'][^"']*["']\s*%|["'][^"']*["']\s*\.format|["'][^"']*["']\s*\+)/,
    titleEn: 'SQL query assembled with string formatting',
    titleMl: 'സ്ട്രിംഗ് ഫോർമാറ്റിംഗ് ഉപയോഗിച്ച് നിർമ്മിച്ച SQL ക്വറി',
    explanationEn: 'Formatting user values into SQL lets input change the query structure (SQL injection).',
    explanationMl: 'ഉപയോക്തൃ മൂല്യങ്ങൾ SQL-ലേക്ക് ഫോർമാറ്റ് ചെയ്യുന്നത് ക്വറിയുടെ ഘടന മാറ്റാൻ അനുവദിക്കുന്നു (SQL injection).',
    remediationEn: 'Use driver parameters: cursor.execute("SELECT ... WHERE id = %s", (user_id,)).',
    remediationMl: 'ഡ്രൈവർ പാരാമീറ്ററുകൾ ഉപയോഗിക്കുക: cursor.execute("SELECT ... WHERE id = %s", (user_id,)).',
    fixEn: 'cursor.execute("SELECT * FROM users WHERE email = %s", (email,))',
    fixMl: 'cursor.execute("SELECT * FROM users WHERE email = %s", (email,))',
  },
  {
    id: 'py-verify-false',
    languages: ['python'],
    severity: 'critical',
    confidence: 'high',
    category: 'Transport security',
    cwe: 'CWE-295',
    pattern: /verify\s*=\s*False|ssl\._create_unverified_context/,
    titleEn: 'TLS certificate verification disabled',
    titleMl: 'TLS സർട്ടിഫിക്കറ്റ് പരിശോധന അപ്രാപ്തമാക്കി',
    explanationEn: 'Disabling verification removes protection against man-in-the-middle attackers.',
    explanationMl: 'പരിശോധന അപ്രാപ്തമാക്കുന്നത് മാൻ-ഇൻ-ദി-മിഡിൽ ആക്രമണത്തിൽ നിന്നുള്ള സംരക്ഷണം ഒഴിവാക്കുന്നു.',
    remediationEn: 'Keep verification on and install the correct CA bundle (certifi) instead.',
    remediationMl: 'പരിശോധന ഓണാക്കി വയ്ക്കുക, ശരിയായ CA ബണ്ടിൽ (certifi) ഇൻസ്റ്റാൾ ചെയ്യുക.',
    fixEn: 'requests.get(url, timeout=10)  # verification enabled by default',
    fixMl: 'requests.get(url, timeout=10)  # സ്വതവേ പരിശോധന ഓണാണ്',
  },
  {
    id: 'py-hardcoded-secret',
    languages: ['python', 'javascript', 'php', 'bash'],
    severity: 'high',
    confidence: 'medium',
    category: 'Secrets',
    cwe: 'CWE-798',
    pattern: /(api[_-]?key|secret|password|token)\s*[:=]\s*["'][A-Za-z0-9_\-\.\/+=]{12,}["']/i,
    titleEn: 'Possible hardcoded credential',
    titleMl: 'കോഡിൽ ഉറപ്പിച്ച ക്രെഡൻഷ്യൽ സാധ്യത',
    explanationEn: 'Secrets committed to source end up in git history, backups and logs. Rotating them is expensive.',
    explanationMl: 'സോഴ്സിൽ ഉറപ്പിച്ച രഹസ്യങ്ങൾ git ചരിത്രത്തിലും ലോഗുകളിലും എത്തും; പിന്നീട് മാറ്റേണ്ടി വരും.',
    remediationEn: 'Read secrets from environment variables or a secret manager, and rotate anything already committed.',
    remediationMl: 'രഹസ്യങ്ങൾ എൻവയോൺമെന്റ് വേരിയബിളുകളിൽ നിന്ന് വായിക്കുക; ഇതിനകം കമ്മിറ്റ് ചെയ്തവ മാറ്റുക.',
    fixEn: 'api_key = os.environ["API_KEY"]',
    fixMl: 'api_key = os.environ["API_KEY"]',
  },
  {
    id: 'py-debug-true',
    languages: ['python'],
    severity: 'medium',
    confidence: 'medium',
    category: 'Misconfiguration',
    cwe: 'CWE-489',
    pattern: /debug\s*=\s*True/,
    titleEn: 'Debug mode enabled',
    titleMl: 'ഡീബഗ് മോഡ് ഓണാണ്',
    explanationEn: 'Framework debug pages can expose source, configuration and an interactive console.',
    explanationMl: 'ഡീബഗ് പേജുകൾ സോഴ്സ്, കോൺഫിഗറേഷൻ, ഇന്ററാക്ടീവ് കൺസോൾ എന്നിവ വെളിപ്പെടുത്താം.',
    remediationEn: 'Drive debug from an environment flag that is off in production.',
    remediationMl: 'പ്രൊഡക്ഷനിൽ ഓഫ് ആകുന്ന എൻവയോൺമെന്റ് ഫ്ലാഗിൽ നിന്ന് മാത്രം ഡീബഗ് നിയന്ത്രിക്കുക.',
    fixEn: 'app.run(debug=os.environ.get("FLASK_DEBUG") == "1")',
    fixMl: 'app.run(debug=os.environ.get("FLASK_DEBUG") == "1")',
  },
  {
    id: 'py-random-token',
    languages: ['python'],
    severity: 'medium',
    confidence: 'high',
    category: 'Cryptography',
    cwe: 'CWE-338',
    pattern: /random\.(random|randint|choice|choices)\s*\([^)]*\)[^\n]*(token|password|secret|session|reset)/i,
    titleEn: 'Non-cryptographic randomness for a security value',
    titleMl: 'സുരക്ഷാ മൂല്യത്തിന് ക്രിപ്റ്റോഗ്രാഫിക് അല്ലാത്ത റാൻഡം',
    explanationEn: 'random is predictable. Tokens, salts and reset codes must use a CSPRNG.',
    explanationMl: 'random പ്രവചിക്കാവുന്നതാണ്. ടോക്കണുകൾ, സാൾട്ടുകൾ, റീസെറ്റ് കോഡുകൾ CSPRNG ഉപയോഗിക്കണം.',
    remediationEn: 'Use secrets.token_urlsafe(32) or secrets.token_hex(16).',
    remediationMl: 'secrets.token_urlsafe(32) അല്ലെങ്കിൽ secrets.token_hex(16) ഉപയോഗിക്കുക.',
    fixEn: 'token = secrets.token_urlsafe(32)',
    fixMl: 'token = secrets.token_urlsafe(32)',
  },
  {
    id: 'py-md5',
    languages: ['python', 'javascript', 'php'],
    severity: 'medium',
    confidence: 'high',
    category: 'Cryptography',
    cwe: 'CWE-328',
    pattern: /\b(md5|sha1)\s*\(|hashlib\.(md5|sha1)\s*\(/i,
    titleEn: 'Weak hash algorithm',
    titleMl: 'ദുർബലമായ ഹാഷ് അൽഗോരിതം',
    explanationEn: 'MD5 and SHA-1 are broken for security use: collisions and fast offline cracking.',
    explanationMl: 'MD5, SHA-1 എന്നിവ സുരക്ഷയ്ക്ക് ഉപയോഗിക്കരുത്: കൂട്ടിയിടിപ്പിക്കൽ സാധ്യമാണ്, വേഗത്തിൽ ക്രാക്ക് ചെയ്യാം.',
    remediationEn: 'For passwords use scrypt/bcrypt/Argon2id; for integrity use SHA-256 or SHA-3.',
    remediationMl: 'പാസ്‌വേഡുകൾക്ക് scrypt/bcrypt/Argon2id; അഖണ്ഡതയ്ക്ക് SHA-256 അല്ലെങ്കിൽ SHA-3.',
    fixEn: 'digest = hashlib.sha256(data).hexdigest()',
    fixMl: 'digest = hashlib.sha256(data).hexdigest()',
  },
  {
    id: 'js-innerhtml',
    languages: ['javascript'],
    severity: 'high',
    confidence: 'high',
    category: 'Cross-site scripting',
    cwe: 'CWE-79',
    pattern: /\.innerHTML\s*=|dangerouslySetInnerHTML|document\.write\s*\(|\.outerHTML\s*=/,
    titleEn: 'HTML sink with possible untrusted input',
    titleMl: 'വിശ്വസനീയമല്ലാത്ത ഇൻപുട്ട് എത്താവുന്ന HTML സിങ്ക്',
    explanationEn:
      'Assigning HTML strings (innerHTML, document.write, dangerouslySetInnerHTML) executes embedded markup and scripts. Untrusted data here becomes stored or reflected XSS.',
    explanationMl:
      'innerHTML, document.write, dangerouslySetInnerHTML എന്നിവ ഉള്ളിലെ മാർക്ക്അപ്പ് ഓടിക്കും. വിശ്വസനീയമല്ലാത്ത ഡാറ്റ ഇവിടെ എത്തിയാൽ XSS ഉണ്ടാകും.',
    remediationEn:
      'Use textContent or framework text rendering. If HTML is required, sanitise with DOMPurify and keep a strict CSP.',
    remediationMl:
      'textContent അല്ലെങ്കിൽ ഫ്രെയിംവർക്കിന്റെ ടെക്സ്റ്റ് റെൻഡറിംഗ് ഉപയോഗിക്കുക. HTML ആവശ്യമെങ്കിൽ DOMPurify ഉപയോഗിച്ച് ശുദ്ധീകരിക്കുക, കർശനമായ CSP നിലനിർത്തുക.',
    fixEn: 'element.textContent = userInput;',
    fixMl: 'element.textContent = userInput;',
  },
  {
    id: 'js-eval',
    languages: ['javascript'],
    severity: 'critical',
    confidence: 'high',
    category: 'Injection',
    cwe: 'CWE-95',
    pattern: /(?<![\w.])eval\s*\(|new\s+Function\s*\(|setTimeout\s*\(\s*["']/,
    titleEn: 'Dynamic JavaScript execution',
    titleMl: 'ഡൈനാമിക് JavaScript എക്സിക്യൂഷൻ',
    explanationEn: 'eval, new Function and string setTimeout execute arbitrary code in your page or process.',
    explanationMl: 'eval, new Function, സ്ട്രിംഗ് setTimeout എന്നിവ ഏത് കോഡും ഓടിക്കും.',
    remediationEn: 'Parse JSON with JSON.parse and dispatch behaviour through explicit functions or a lookup table.',
    remediationMl: 'JSON.parse ഉപയോഗിക്കുക; പ്രവർത്തനങ്ങൾ വ്യക്തമായ ഫങ്ക്ഷനുകളിലൂടെ നിയന്ത്രിക്കുക.',
    fixEn: 'const data = JSON.parse(text);',
    fixMl: 'const data = JSON.parse(text);',
  },
  {
    id: 'js-exec',
    languages: ['javascript'],
    severity: 'high',
    confidence: 'high',
    category: 'Command injection',
    cwe: 'CWE-78',
    pattern: /child_process[^\n]*exec\s*\(|execSync\s*\(|require\(["']child_process["']\)/,
    titleEn: 'Shell execution in Node.js',
    titleMl: 'Node.js-ൽ ഷെൽ എക്സിക്യൂഷൻ',
    explanationEn: 'child_process.exec runs through a shell; interpolated input can add commands.',
    explanationMl: 'child_process.exec ഷെല്ലിലൂടെ ഓടുന്നു; ഇൻപുട്ട് ചേർത്താൽ കൂടുതൽ കമാൻഡുകൾ ചേർക്കാം.',
    remediationEn: 'Use execFile/spawn with an argument array, and validate arguments against an allowlist.',
    remediationMl: 'ആർഗ്യുമെന്റ് അറേയോടെ execFile/spawn ഉപയോഗിക്കുക, ആർഗ്യുമെന്റുകൾ പരിശോധിക്കുക.',
    fixEn: 'execFile("ping", ["-c", "1", host])',
    fixMl: 'execFile("ping", ["-c", "1", host])',
  },
  {
    id: 'js-jwt-none',
    languages: ['javascript'],
    severity: 'critical',
    confidence: 'high',
    category: 'Authentication',
    cwe: 'CWE-347',
    pattern: /jwt\.(verify|decode)\s*\([^)]*ignoreExpiration\s*:\s*true|algorithms\s*:\s*\[\s*["']none["']/i,
    titleEn: 'JWT verification weakened',
    titleMl: 'JWT പരിശോധന ദുർബലമാക്കി',
    explanationEn: 'Ignoring expiry or allowing "none" lets forged or expired tokens be accepted.',
    explanationMl: 'കാലഹരണം അവഗണിക്കുകയോ "none" അനുവദിക്കുകയോ ചെയ്താൽ വ്യാജമായ ടോക്കണുകൾ സ്വീകരിക്കപ്പെടും.',
    remediationEn: 'Verify with a fixed algorithm list, check exp/iss/aud, and keep the secret server-side.',
    remediationMl: 'നിശ്ചിത അൽഗോരിതം ലിസ്റ്റ് ഉപയോഗിച്ച് പരിശോധിക്കുക, exp/iss/aud പരിശോധിക്കുക, രഹസ്യം സെർവറിൽ സൂക്ഷിക്കുക.',
    fixEn: 'jwt.verify(token, publicKey, { algorithms: ["RS256"], issuer, audience })',
    fixMl: 'jwt.verify(token, publicKey, { algorithms: ["RS256"], issuer, audience })',
  },
  {
    id: 'js-random-token',
    languages: ['javascript'],
    severity: 'medium',
    confidence: 'high',
    category: 'Cryptography',
    cwe: 'CWE-338',
    pattern: /Math\.random\s*\(\s*\)[^\n]*(token|password|secret|session|reset|otp)/i,
    titleEn: 'Math.random used for a security value',
    titleMl: 'സുരക്ഷാ മൂല്യത്തിന് Math.random',
    explanationEn: 'Math.random is not cryptographically secure and can be predicted from observed output.',
    explanationMl: 'Math.random ക്രിപ്റ്റോഗ്രാഫിക് സുരക്ഷിതമല്ല; ഔട്ട്പുട്ടിൽ നിന്ന് പ്രവചിക്കാം.',
    remediationEn: 'Use crypto.randomBytes(32).toString("base64url") or crypto.randomUUID().',
    remediationMl: 'crypto.randomBytes(32).toString("base64url") അല്ലെങ്കിൽ crypto.randomUUID() ഉപയോഗിക്കുക.',
    fixEn: 'const token = crypto.randomBytes(32).toString("base64url");',
    fixMl: 'const token = crypto.randomBytes(32).toString("base64url");',
  },
  {
    id: 'js-cors-star',
    languages: ['javascript'],
    severity: 'medium',
    confidence: 'high',
    category: 'Misconfiguration',
    cwe: 'CWE-942',
    pattern: /Access-Control-Allow-Origin["']?\s*[:,]\s*["']\*["']|cors\(\s*\{\s*origin\s*:\s*["']\*["']/,
    titleEn: 'Wildcard CORS with credentials',
    titleMl: 'ക്രെഡൻഷ്യലുകളോടെ വൈൽഡ്കാർഡ് CORS',
    explanationEn: 'A wildcard origin lets any site call your API from a browser. Combined with cookies it becomes dangerous.',
    explanationMl: 'വൈൽഡ്കാർഡ് ഒറിജിൻ ഏത് സൈറ്റിനും ബ്രൗസറിൽ നിന്ന് API വിളിക്കാൻ അനുവദിക്കുന്നു.',
    remediationEn: 'Allow only your own origins and keep credentials off wildcard responses.',
    remediationMl: 'നിങ്ങളുടെ ഒറിജിനുകൾ മാത്രം അനുവദിക്കുക, വൈൽഡ്കാർഡിൽ ക്രെഡൻഷ്യൽ ഒഴിവാക്കുക.',
    fixEn: 'app.use(cors({ origin: ["https://app.example.com"], credentials: true }));',
    fixMl: 'app.use(cors({ origin: ["https://app.example.com"], credentials: true }));',
  },
  {
    id: 'js-http-url',
    languages: ['javascript', 'html', 'php'],
    severity: 'low',
    confidence: 'medium',
    category: 'Transport security',
    cwe: 'CWE-319',
    pattern: /["']http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0)[a-z0-9.-]+\.[a-z]{2,}/i,
    titleEn: 'Plain HTTP endpoint',
    titleMl: 'സാധാരണ HTTP എൻഡ്പോയിന്റ്',
    explanationEn: 'Plain HTTP can be read and modified in transit.',
    explanationMl: 'HTTP ട്രാൻസിറ്റിൽ വായിക്കാനും മാറ്റാനും കഴിയും.',
    remediationEn: 'Use https:// and enable HSTS.',
    remediationMl: 'https:// ഉപയോഗിക്കുക, HSTS ഓണാക്കുക.',
  },
  {
    id: 'html-inline-handler',
    languages: ['html'],
    severity: 'medium',
    confidence: 'medium',
    category: 'Cross-site scripting',
    cwe: 'CWE-79',
    pattern: /<[^>]+\son(click|error|load|mouseover|focus)\s*=/i,
    titleEn: 'Inline event handler',
    titleMl: 'ഇൻലൈൻ ഇവന്റ് ഹാൻഡ്ലർ',
    explanationEn: 'Inline handlers need unsafe-inline in CSP and make it easy to inject script through data.',
    explanationMl: 'ഇൻലൈൻ ഹാൻഡ്ലറുകൾക്ക് CSP-യിൽ unsafe-inline വേണം, ഡാറ്റയിലൂടെ സ്ക്രിപ്റ്റ് കുത്തിവയ്ക്കാൻ എളുപ്പമാണ്.',
    remediationEn: 'Attach listeners in JavaScript and keep CSP without unsafe-inline for scripts.',
    remediationMl: 'JavaScript-ൽ ലിസണർ ചേർക്കുക, സ്ക്രിപ്റ്റുകൾക്ക് unsafe-inline ഇല്ലാത്ത CSP നിലനിർത്തുക.',
    fixEn: '<button id="save">Save</button> <!-- listener added in JS -->',
    fixMl: '<button id="save">Save</button> <!-- ലിസണർ JS-ൽ ചേർക്കുക -->',
  },
  {
    id: 'html-blank-target',
    languages: ['html'],
    severity: 'low',
    confidence: 'high',
    category: 'Client-side',
    cwe: 'CWE-1022',
    pattern: /target\s*=\s*["']_blank["'](?![^>]*rel\s*=\s*["'][^"']*noopener)/i,
    titleEn: 'target="_blank" without rel="noopener"',
    titleMl: 'rel="noopener" ഇല്ലാത്ത target="_blank"',
    explanationEn: 'The opened page can access window.opener and redirect your tab.',
    explanationMl: 'തുറക്കുന്ന പേജിന് window.opener ഉപയോഗിച്ച് നിങ്ങളുടെ ടാബ് മാറ്റാനാകും.',
    remediationEn: 'Add rel="noopener noreferrer".',
    remediationMl: 'rel="noopener noreferrer" ചേർക്കുക.',
    fixEn: '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Docs</a>',
    fixMl: '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Docs</a>',
  },
  {
    id: 'sql-concat',
    languages: ['sql', 'javascript', 'php'],
    severity: 'high',
    confidence: 'medium',
    category: 'SQL injection',
    cwe: 'CWE-89',
    pattern: /(SELECT|INSERT|UPDATE|DELETE)[^;\n]{0,80}(\+\s*\w|\|\|\s*\w|["']\s*\+|\.\s*format|\$\{)/i,
    titleEn: 'Query string concatenation',
    titleMl: 'ക്വറി സ്ട്രിംഗ് കൺകാറ്റനേഷൻ',
    explanationEn: 'Building SQL by concatenation lets input alter the statement. This is the classic SQL injection pattern.',
    explanationMl: 'കൺകാറ്റനേഷൻ ഉപയോഗിച്ച് SQL നിർമ്മിക്കുന്നത് ഇൻപുട്ടിനെ സ്റ്റേറ്റ്മെന്റ് മാറ്റാൻ അനുവദിക്കുന്നു.',
    remediationEn: 'Use prepared statements with bound parameters and validate identifiers against an allowlist.',
    remediationMl: 'ബൗണ്ട് പാരാമീറ്ററുകളുള്ള പ്രിപെയർഡ് സ്റ്റേറ്റ്മെന്റുകൾ ഉപയോഗിക്കുക.',
    fixEn: 'db.query("SELECT * FROM items WHERE id = $1", [id])',
    fixMl: 'db.query("SELECT * FROM items WHERE id = $1", [id])',
  },
  {
    id: 'sql-grant-all',
    languages: ['sql'],
    severity: 'medium',
    confidence: 'high',
    category: 'Misconfiguration',
    cwe: 'CWE-250',
    pattern: /GRANT\s+ALL[^;]*TO\s+(PUBLIC|["']?root|["']?admin)/i,
    titleEn: 'Over-privileged database grant',
    titleMl: 'അധിക അനുമതിയുള്ള ഡാറ്റാബേസ് ഗ്രാന്റ്',
    explanationEn: 'Granting ALL (especially to PUBLIC) breaks least privilege and widens any SQL injection.',
    explanationMl: 'ALL (പ്രത്യേകിച്ച് PUBLIC-ന്) നൽകുന്നത് ലീസ്റ്റ് പ്രിവിലേജ് തകർക്കും, SQL injection ന്റെ ആഘാതം കൂട്ടും.',
    remediationEn: 'Grant only the needed statements on the needed tables to a dedicated application role.',
    remediationMl: 'ആവശ്യമായ ടേബിളുകളിൽ ആവശ്യമായ സ്റ്റേറ്റ്മെന്റുകൾ മാത്രം ഒരു ആപ്ലിക്കേഷൻ റോളിന് നൽകുക.',
    fixEn: 'GRANT SELECT, INSERT, UPDATE ON app.items TO app_user;',
    fixMl: 'GRANT SELECT, INSERT, UPDATE ON app.items TO app_user;',
  },
  {
    id: 'sql-no-where',
    languages: ['sql'],
    severity: 'medium',
    confidence: 'medium',
    category: 'Data integrity',
    cwe: 'CWE-1327',
    pattern: /\b(DELETE\s+FROM|UPDATE)\s+\w+\s*(SET[^;]*)?;/i,
    titleEn: 'UPDATE/DELETE without WHERE',
    titleMl: 'WHERE ഇല്ലാത്ത UPDATE/DELETE',
    explanationEn: 'Without a WHERE clause the statement affects every row in the table.',
    explanationMl: 'WHERE ഇല്ലെങ്കിൽ സ്റ്റേറ്റ്മെന്റ് ടേബിളിലെ എല്ലാ വരികളെയും ബാധിക്കും.',
    remediationEn: 'Add a WHERE clause and test it with SELECT first inside a transaction.',
    remediationMl: 'WHERE ചേർക്കുക, ട്രാൻസാക്ഷനിൽ SELECT ഉപയോഗിച്ച് ആദ്യം പരിശോധിക്കുക.',
    fixEn: 'UPDATE items SET status = $1 WHERE id = $2;',
    fixMl: 'UPDATE items SET status = $1 WHERE id = $2;',
  },
  {
    id: 'php-superglobal',
    languages: ['php'],
    severity: 'high',
    confidence: 'medium',
    category: 'Injection',
    cwe: 'CWE-20',
    pattern: /\$_(GET|POST|REQUEST|COOKIE)\s*\[[^\]]+\]\s*(?![^;]*htmlspecialchars)/,
    titleEn: 'Raw request data used directly',
    titleMl: 'അഭ്യർത്ഥനാ ഡാറ്റ നേരിട്ട് ഉപയോഗിക്കുന്നു',
    explanationEn: 'Superglobals are attacker controlled. Use them without validation, escaping or parameter binding and you get XSS, SQLi or file inclusion.',
    explanationMl: 'സൂപ്പർഗ്ലോബലുകൾ ആക്രമണകാരന് നിയന്ത്രിക്കാം. പരിശോധനയോ എസ്കേപ്പിംഗോ ഇല്ലാതെ ഉപയോഗിച്ചാൽ XSS/SQLi ഉണ്ടാകും.',
    remediationEn: 'Validate input, escape output with htmlspecialchars, and bind SQL parameters.',
    remediationMl: 'ഇൻപുട്ട് പരിശോധിക്കുക, htmlspecialchars ഉപയോഗിച്ച് എസ്കേപ്പ് ചെയ്യുക, SQL പാരാമീറ്ററുകൾ ബൈൻഡ് ചെയ്യുക.',
    fixEn: 'echo htmlspecialchars($_POST["name"] ?? "", ENT_QUOTES, "UTF-8");',
    fixMl: 'echo htmlspecialchars($_POST["name"] ?? "", ENT_QUOTES, "UTF-8");',
  },
  {
    id: 'php-include',
    languages: ['php'],
    severity: 'high',
    confidence: 'medium',
    category: 'File inclusion',
    cwe: 'CWE-98',
    pattern: /\b(include|require)(_once)?\s*\(?\s*\$_(GET|POST|REQUEST|COOKIE)/i,
    titleEn: 'Include path from request data',
    titleMl: 'അഭ്യർത്ഥനാ ഡാറ്റയിൽ നിന്നുള്ള ഇൻക്ലൂഡ് പാത',
    explanationEn: 'User-controlled include paths can load remote or local files, leading to code execution.',
    explanationMl: 'ഉപയോക്താവ് നിയന്ത്രിക്കുന്ന ഇൻക്ലൂഡ് പാത റിമോട്ട്/ലോക്കൽ ഫയലുകൾ ലോഡ് ചെയ്ത് കോഡ് ഓടിക്കാം.',
    remediationEn: 'Map request values to a fixed allowlist of template files.',
    remediationMl: 'അഭ്യർത്ഥനാ മൂല്യങ്ങൾ നിശ്ചിത ടെംപ്ലേറ്റ് ലിസ്റ്റിലേക്ക് മാപ്പ് ചെയ്യുക.',
    fixEn: '$pages = ["home" => "home.php", "about" => "about.php"]; include $pages[$page] ?? "home.php";',
    fixMl: '$pages = ["home" => "home.php", "about" => "about.php"]; include $pages[$page] ?? "home.php";',
  },
  {
    id: 'bash-curl-pipe',
    languages: ['bash'],
    severity: 'medium',
    confidence: 'high',
    category: 'Supply chain',
    cwe: 'CWE-494',
    pattern: /curl[^\n|]*\|\s*(sudo\s+)?(bash|sh)\b|wget[^\n|]*\|\s*(sudo\s+)?(bash|sh)\b/,
    titleEn: 'Remote script piped to a shell',
    titleMl: 'റിമോട്ട് സ്ക്രിപ്റ്റ് നേരിട്ട് ഷെല്ലിലേക്ക്',
    explanationEn: 'Piping a download into bash runs whatever the server returns, with no review or integrity check.',
    explanationMl: 'ഡൗൺലോഡ് നേരിട്ട് bash-ലേക്ക് പൈപ്പ് ചെയ്യുന്നത് പരിശോധിക്കാതെ സെർവർ നൽകുന്നത് ഓടിക്കും.',
    remediationEn: 'Download the script, verify a published checksum or signature, read it, then run it.',
    remediationMl: 'സ്ക്രിപ്റ്റ് ഡൗൺലോഡ് ചെയ്ത് ചെക്ക്സം/സിഗ്നേച്ചർ പരിശോധിച്ച് വായിച്ചതിന് ശേഷം ഓടിക്കുക.',
    fixEn: 'curl -fsSLO https://example.com/install.sh && sha256sum -c install.sh.sha256 && bash install.sh',
    fixMl: 'curl -fsSLO https://example.com/install.sh && sha256sum -c install.sh.sha256 && bash install.sh',
  },
  {
    id: 'bash-chmod-777',
    languages: ['bash', 'python'],
    severity: 'medium',
    confidence: 'high',
    category: 'Permissions',
    cwe: 'CWE-732',
    pattern: /chmod\s+(-R\s+)?777|os\.chmod\s*\([^)]*0o?777/,
    titleEn: 'World-writable permissions',
    titleMl: 'എല്ലാവർക്കും എഴുതാവുന്ന അനുമതികൾ',
    explanationEn: 'chmod 777 lets any local user modify or replace the file or directory contents.',
    explanationMl: 'chmod 777 ഏത് ലോക്കൽ ഉപയോക്താവിനും ഫയൽ മാറ്റാനും മാറ്റിസ്ഥാപിക്കാനും അനുവദിക്കുന്നു.',
    remediationEn: 'Use 600 for secrets, 644 for files, 755 for executables and directories, and set an owner.',
    remediationMl: 'രഹസ്യങ്ങൾക്ക് 600, ഫയലുകൾക്ക് 644, എക്സിക്യൂട്ടബിളുകൾക്ക് 755 ഉപയോഗിക്കുക.',
    fixEn: 'chmod 600 ~/.ssh/id_ed25519',
    fixMl: 'chmod 600 ~/.ssh/id_ed25519',
  },
];

const LIMITATIONS_EN =
  'Static pattern analysis only: no data-flow tracking, no dependency or configuration review, and no code execution. Findings are leads for a human reviewer, not proof of exploitability. Uploaded code is never executed on the server.';
const LIMITATIONS_ML =
  'സ്റ്റാറ്റിക് പാറ്റേൺ വിശകലനം മാത്രം: ഡാറ്റാ ഫ്ലോ ട്രാക്കിംഗ്, ഡിപ്പൻഡൻസി/കോൺഫിഗറേഷൻ പരിശോധന, കോഡ് എക്സിക്യൂഷൻ എന്നിവയില്ല. കണ്ടെത്തലുകൾ മനുഷ്യ പരിശോധനയ്ക്കുള്ള സൂചനകളാണ്, ദുർബലതയുടെ തെളിവല്ല. അപ്‌ലോഡ് ചെയ്ത കോഡ് സെർവറിൽ ഓടിക്കുന്നില്ല.';

export function detectLanguage(code: string, filename?: string): AnalysisLanguage {
  const name = (filename ?? '').toLowerCase();
  if (name.endsWith('.py')) return 'python';
  if (name.endsWith('.js') || name.endsWith('.jsx') || name.endsWith('.ts') || name.endsWith('.tsx') || name.endsWith('.mjs')) return 'javascript';
  if (name.endsWith('.html') || name.endsWith('.htm')) return 'html';
  if (name.endsWith('.sql')) return 'sql';
  if (name.endsWith('.php')) return 'php';
  if (name.endsWith('.sh') || name.endsWith('.bash')) return 'bash';
  if (/^\s*(def |import |from .+ import |class )/m.test(code) && /:\s*$/m.test(code)) return 'python';
  if (/\b(SELECT|INSERT INTO|UPDATE|DELETE FROM)\b/i.test(code)) return 'sql';
  if (/<\s*(html|div|body|form|script)\b/i.test(code)) return 'html';
  if (/\$_(GET|POST|REQUEST)\b|<\?php/i.test(code)) return 'php';
  if (/^\s*#!.*\b(bash|sh)\b/m.test(code)) return 'bash';
  if (/\b(const|let|function|=>|require\(|import .+ from)\b/.test(code)) return 'javascript';
  return 'unknown';
}

export function analyzeCode(code: string, language?: AnalysisLanguage, filename?: string): AnalysisResult {
  const source = typeof code === 'string' ? code : '';
  const resolved = language && language !== 'unknown' ? language : detectLanguage(source, filename);
  const lines = source.split(/\r?\n/);
  const findings: Finding[] = [];

  if (source.trim().length === 0) {
    return {
      language: resolved,
      findings: [],
      counts: { info: 0, low: 0, medium: 0, high: 0, critical: 0 },
      highestSeverity: 'info',
      summaryEn: 'No code supplied. Paste or upload a file to review.',
      summaryMl: 'കോഡ് നൽകിയിട്ടില്ല. പരിശോധിക്കാൻ ഒരു ഫയൽ പേസ്റ്റ് ചെയ്യുകയോ അപ്‌ലോഡ് ചെയ്യുകയോ ചെയ്യുക.',
      limitationsEn: LIMITATIONS_EN,
      limitationsMl: LIMITATIONS_ML,
    };
  }

  for (const rule of RULES) {
    if (!rule.languages.includes(resolved) && resolved !== 'unknown') continue;
    if (!rule.languages.includes(resolved) && resolved === 'unknown' && !['python', 'javascript'].includes(rule.languages[0])) continue;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (line.trim().startsWith('//') && rule.id !== 'js-http-url') continue;
      const match = rule.pattern.exec(line);
      if (!match) continue;
      findings.push({
        ruleId: rule.id,
        severity: rule.severity,
        confidence: rule.confidence,
        category: rule.category,
        line: i + 1,
        column: match.index + 1,
        snippet: line.trim().slice(0, 220),
        titleEn: rule.titleEn,
        titleMl: rule.titleMl,
        explanationEn: rule.explanationEn,
        explanationMl: rule.explanationMl,
        remediationEn: rule.remediationEn,
        remediationMl: rule.remediationMl,
        fixEn: rule.fixEn,
        fixMl: rule.fixMl,
        cwe: rule.cwe,
      });
    }
  }

  findings.sort((a, b) => b.line - a.line || severityRank(b.severity) - severityRank(a.severity));

  const counts: Record<Severity, number> = { info: 0, low: 0, medium: 0, high: 0, critical: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  const worst = highestSeverity(findings);

  const summaryEn =
    findings.length === 0
      ? `No matches for the ${RULES.length} built-in insecure-pattern rules in this ${resolved} snippet. This is not a clean bill of health.`
      : `${findings.length} finding${findings.length === 1 ? '' : 's'} in ${lines.length} lines of ${resolved}: ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium, ${counts.low} low. Highest severity: ${worst}.`;
  const summaryMl =
    findings.length === 0
      ? `${RULES.length} അന്തർനിർമ്മിത അസുരക്ഷിത പാറ്റേൺ നിയമങ്ങളിൽ ഈ ${resolved} കോഡിൽ ഒന്നും കണ്ടെത്തിയില്ല. ഇത് പൂർണ്ണ സുരക്ഷയുടെ സർട്ടിഫിക്കറ്റല്ല.`
      : `${lines.length} വരികളിൽ ${findings.length} കണ്ടെത്തൽ: ${counts.critical} ക്രിട്ടിക്കൽ, ${counts.high} ഉയർന്നത്, ${counts.medium} ഇടത്തരം, ${counts.low} താഴ്ന്നത്. ഏറ്റവും ഗുരുതരം: ${worst}.`;

  return {
    language: resolved,
    findings,
    counts,
    highestSeverity: worst,
    summaryEn,
    summaryMl,
    limitationsEn: LIMITATIONS_EN,
    limitationsMl: LIMITATIONS_ML,
  };
}

export const RULE_COUNT = RULES.length;
