import { sha256Hex } from '../util';

export type CtfCategory = 'networking' | 'linux' | 'web' | 'cryptography' | 'forensics' | 'programming';
export type CtfDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface SeedChallenge {
  slug: string;
  titleEn: string;
  titleMl: string;
  category: CtfCategory;
  difficulty: CtfDifficulty;
  points: number;
  promptEn: string;
  promptMl: string;
  artifact: string;
  flag: string;
  hints: { en: string; ml: string }[];
  solutionEn: string;
  solutionMl: string;
}

/** Case-insensitive flag comparison so learners are not punished for capitalisation. */
export function ctfFlagHash(flag: string): string {
  return sha256Hex(flag.trim().toLowerCase());
}

export const CTF_CHALLENGES: SeedChallenge[] = [
  {
    slug: 'subnet-scout',
    titleEn: 'Subnet Scout',
    titleMl: 'സബ്നെറ്റ് സ്കൗട്ട്',
    category: 'networking',
    difficulty: 'beginner',
    points: 100,
    promptEn:
      'A host is configured with 10.14.22.130/26. The flag is the network address of this subnet, formatted as MJ{network/bits} (for example MJ{10.0.0.0/24}).',
    promptMl:
      '10.14.22.130/26 എന്ന കോൺഫിഗറേഷനുള്ള ഹോസ്റ്റ്. ഈ സബ്നെറ്റിന്റെ നെറ്റ്‌വർക്ക് വിലാസമാണ് ഫ്ലാഗ്, MJ{network/bits} രൂപത്തിൽ (ഉദാ: MJ{10.0.0.0/24}).',
    artifact: 'host: 10.14.22.130\nmask: 255.255.255.192\nprefix: /26\nblock size: 64 addresses',
    flag: 'MJ{10.14.22.128/26}',
    hints: [
      { en: 'A /26 block size is 64 addresses. Find the multiple of 64 that contains 130.', ml: '/26 ബ്ലോക്ക് വലിപ്പം 64 വിലാസങ്ങൾ. 130 അടങ്ങുന്ന 64-ന്റെ ഗുണിതം കണ്ടെത്തുക.' },
      { en: '64 × 2 = 128, so the network starts at .128 and the usable range ends at .190.', ml: '64 × 2 = 128, അതിനാൽ നെറ്റ്‌വർക്ക് .128-ൽ തുടങ്ങി ഉപയോഗയോഗ്യ ശ്രേണി .190-ൽ അവസാനിക്കുന്നു.' },
    ],
    solutionEn:
      'The last octet 130 falls in the block 128-191. Network address 10.14.22.128, broadcast 10.14.22.191, usable hosts .129-.190. Flag: MJ{10.14.22.128/26}.',
    solutionMl:
      'അവസാന ഒക്ടറ്റ് 130, 128-191 ബ്ലോക്കിൽ. നെറ്റ്‌വർക്ക് 10.14.22.128, ബ്രോഡ്കാസ്റ്റ് 10.14.22.191, ഉപയോഗയോഗ്യ ഹോസ്റ്റുകൾ .129-.190.',
  },
  {
    slug: 'port-whisperer',
    titleEn: 'Port Whisperer',
    titleMl: 'പോർട്ട് വിസ്പറർ',
    category: 'networking',
    difficulty: 'beginner',
    points: 100,
    promptEn:
      'Below is a sanitised scan of an authorised lab host. The flag is the single service that should never be exposed to the internet: MJ{service}.',
    promptMl:
      'അനുമതിയുള്ള ലാബ് ഹോസ്റ്റിന്റെ സാനിറ്റൈസ് ചെയ്ത സ്കാൻ ചുവടെ. ഇന്റർനെറ്റിൽ ഒരിക്കലും തുറക്കരുതാത്ത ഒരു സർവീസാണ് ഫ്ലാഗ്: MJ{service}.',
    artifact:
      'PORT     STATE  SERVICE\n22/tcp   open   ssh\n80/tcp   open   http\n443/tcp  open   https\n3306/tcp open   mysql\n8080/tcp closed http-proxy',
    flag: 'MJ{mysql}',
    hints: [
      { en: 'Look for a database port among the open services.', ml: 'തുറന്ന സർവീസുകൾക്കിടയിൽ ഒരു ഡാറ്റാബേസ് പോർട്ട് നോക്കുക.' },
      { en: 'Port 3306 is MySQL. Databases belong on a private network, not the public internet.', ml: 'പോർട്ട് 3306 MySQL ആണ്. ഡാറ്റാബേസുകൾ പൊതു ഇന്റർനെറ്റിലല്ല, സ്വകാര്യ നെറ്റ്‌വർക്കിലാണ്.' },
    ],
    solutionEn:
      'Port 3306 (MySQL) is reachable. Even with a strong password, exposing a database multiplies the attack surface. Bind it to a private interface and use an SSH tunnel or VPN. Flag: MJ{mysql}.',
    solutionMl:
      'പോർട്ട് 3306 (MySQL) തുറന്നിരിക്കുന്നു. ശക്തമായ പാസ്‌വേഡ് ഉണ്ടായാലും ഡാറ്റാബേസ് തുറക്കുന്നത് ആക്രമണ ഉപരിതലം വർദ്ധിപ്പിക്കുന്നു. സ്വകാര്യ ഇന്റർഫേസിൽ ബൈൻഡ് ചെയ്യുക.',
  },
  {
    slug: 'permission-puzzle',
    titleEn: 'Permission Puzzle',
    titleMl: 'അനുമതി പസിൽ',
    category: 'linux',
    difficulty: 'beginner',
    points: 100,
    promptEn:
      'An audit of a home directory shows: -rw-r--r-- 1 alice alice 1675 id_ed25519. The flag is the octal mode that an SSH private key should have: MJ{0xxx}.',
    promptMl:
      'ഒരു ഹോം ഡയറക്ടറിയുടെ ഓഡിറ്റ്: -rw-r--r-- 1 alice alice 1675 id_ed25519. SSH സ്വകാര്യ കീയ്ക്ക് ഉണ്ടാകേണ്ട ഒക്ടൽ മോഡാണ് ഫ്ലാഗ്: MJ{0xxx}.',
    artifact: '$ ls -l ~/.ssh\n-rw-r--r-- 1 alice alice 1675 id_ed25519\n-rw-r--r-- 1 alice alice  412 id_ed25519.pub',
    flag: 'MJ{0600}',
    hints: [
      { en: 'The key is currently world-readable, which SSH may refuse to use.', ml: 'കീ ഇപ്പോൾ എല്ലാവർക്കും വായിക്കാം, SSH ഇത് ഉപയോഗിക്കാൻ വിസമ്മതിച്ചേക്കാം.' },
      { en: 'Owner needs read and write only: 4+2 = 6.', ml: 'ഉടമയ്ക്ക് വായനയും എഴുത്തും മാത്രം: 4+2 = 6.' },
    ],
    solutionEn:
      'chmod 600 ~/.ssh/id_ed25519 gives owner read/write and nothing to group or others. Flag: MJ{0600}.',
    solutionMl: 'chmod 600 ~/.ssh/id_ed25519 ഉടമയ്ക്ക് വായന/എഴുത്ത് മാത്രം നൽകുന്നു. ഫ്ലാഗ്: MJ{0600}.',
  },
  {
    slug: 'log-hunter',
    titleEn: 'Log Hunter',
    titleMl: 'ലോഗ് ഹണ്ടർ',
    category: 'linux',
    difficulty: 'intermediate',
    points: 150,
    promptEn:
      'From the synthetic auth log below, find the IPv4 address that successfully logged in after repeated failures. Flag format: MJ{ip}.',
    promptMl:
      'ചുവടെയുള്ള സിന്തറ്റിക് auth ലോഗിൽ നിന്ന്, ആവർത്തിച്ച പരാജയങ്ങൾക്ക് ശേഷം വിജയകരമായി ലോഗിൻ ചെയ്ത IPv4 വിലാസം കണ്ടെത്തുക. ഫ്ലാഗ്: MJ{ip}.',
    artifact:
      'Jan 10 10:02:11 web01 sshd[2211]: Failed password for invalid user admin from 203.0.113.9 port 51422 ssh2\nJan 10 10:02:14 web01 sshd[2213]: Failed password for invalid user admin from 203.0.113.9 port 51424 ssh2\nJan 10 10:02:17 web01 sshd[2215]: Failed password for invalid user admin from 203.0.113.9 port 51426 ssh2\nJan 10 10:02:21 web01 sshd[2217]: Accepted password for deploy from 203.0.113.9 port 51430 ssh2\nJan 10 10:02:23 web01 sshd[2217]: pam_unix(sshd:session): session opened for user deploy by (uid=0)\nJan 10 10:03:02 web01 sudo:   deploy : TTY=pts/0 ; PWD=/home/deploy ; USER=root ; COMMAND=/bin/systemctl stop auditd',
    flag: 'MJ{203.0.113.9}',
    hints: [
      { en: 'Read the "Accepted password" line — it names both the user and the source.', ml: '"Accepted password" വരി വായിക്കുക — ഉപയോക്താവിനെയും ഉറവിടത്തെയും പേരിടുന്നു.' },
      { en: 'The same IP then stops the audit service: a strong sign of an attacker covering tracks.', ml: 'അതേ IP പിന്നീട് ഓഡിറ്റ് സർവീസ് നിർത്തുന്നു: തെളിവ് മായ്ക്കാനുള്ള ശ്രമത്തിന്റെ സൂചന.' },
    ],
    solutionEn:
      '203.0.113.9 failed three times against "admin", then authenticated as "deploy" and immediately stopped auditd. Document the timeline, isolate the host and rotate the deploy credential.',
    solutionMl:
      '203.0.113.9 "admin"-നെതിരെ മൂന്ന് തവണ പരാജയപ്പെട്ടു, ശേഷം "deploy" ആയി ലോഗിൻ ചെയ്ത് ഉടൻ auditd നിർത്തി. ടൈംലൈൻ രേഖപ്പെടുത്തി ഹോസ്റ്റ് വേർതിരിക്കുക.',
  },
  {
    slug: 'reflected-signal',
    titleEn: 'Reflected Signal',
    titleMl: 'റിഫ്ലക്ടഡ് സിഗ്നൽ',
    category: 'web',
    difficulty: 'beginner',
    points: 100,
    promptEn:
      'A search page reflects the query without encoding: /search?q=<payload>. Which vulnerability class is this? Flag: MJ{three_letter_acronym}.',
    promptMl:
      'ഒരു സെർച്ച് പേജ് ക്വറി എൻകോഡ് ചെയ്യാതെ തിരികെ നൽകുന്നു: /search?q=<payload>. ഇത് ഏത് വിഭാഗം ദുർബലതയാണ്? ഫ്ലാഗ്: MJ{three_letter_acronym}.',
    artifact:
      'GET /search?q=network HTTP/1.1\nHost: lab.local\n\nHTTP/1.1 200 OK\nContent-Type: text/html\n\n<h1>Results for network</h1>',
    flag: 'MJ{xss}',
    hints: [
      { en: 'The payload executes in the victim\'s browser, not on the server.', ml: 'പേലോഡ് സെർവറിലല്ല, ഇരയുടെ ബ്രൗസറിലാണ് ഓടുന്നത്.' },
      { en: 'The class is cross-site scripting.', ml: 'ഇത് ക്രോസ്-സൈറ്റ് സ്ക്രിപ്റ്റിംഗ് ആണ്.' },
    ],
    solutionEn:
      'Reflected XSS. Fix by encoding output for HTML context, using React text children, and adding a CSP without unsafe-inline. Never build HTML by concatenating user input.',
    solutionMl:
      'റിഫ്ലക്ടഡ് XSS. HTML കോൺടെക്സ്റ്റിൽ ഔട്ട്പുട്ട് എൻകോഡ് ചെയ്യുക, React ടെക്സ്റ്റ് ചൈൽഡ് ഉപയോഗിക്കുക, unsafe-inline ഇല്ലാത്ത CSP ചേർക്കുക.',
  },
  {
    slug: 'hidden-in-plain-query',
    titleEn: 'Hidden in Plain Query',
    titleMl: 'ക്വറിയിൽ ഒളിഞ്ഞത്',
    category: 'web',
    difficulty: 'intermediate',
    points: 150,
    promptEn:
      'A login handler builds SQL by string concatenation. An attacker submits the email "\' OR 1=1 --". Which defence stops this completely? Flag: MJ{parameterised_queries}.',
    promptMl:
      'ഒരു ലോഗിൻ ഹാൻഡ്ലർ സ്ട്രിംഗ് കൺകാറ്റനേഷൻ ഉപയോഗിച്ച് SQL നിർമ്മിക്കുന്നു. ആക്രമണകാരൻ "\' OR 1=1 --" സമർപ്പിക്കുന്നു. ഇത് പൂർണ്ണമായി തടയുന്ന പ്രതിരോധം? ഫ്ലാഗ്: MJ{parameterised_queries}.',
    artifact:
      'const q = "SELECT * FROM users WHERE email = \'" + email + "\' AND password_hash = \'" + hash + "\'";\n// email = \' OR 1=1 --\n// result: SELECT * FROM users WHERE email = \'\' OR 1=1 --\' AND password_hash = \'...\'',
    flag: 'MJ{parameterised_queries}',
    hints: [
      { en: 'Escaping quotes is fragile; separating code from data is not.', ml: 'ക്വോട്ട് എസ്കേപ്പ് ചെയ്യുന്നത് ദുർബലമാണ്; കോഡും ഡാറ്റയും വേർതിരിക്കുന്നത് ശക്തമാണ്.' },
      { en: 'Prepared statements send the SQL structure separately from the values.', ml: 'പ്രിപെയേർഡ് സ്റ്റേറ്റ്മെന്റുകൾ SQL ഘടനയും മൂല്യങ്ങളും വേർതിരിച്ച് അയക്കുന്നു.' },
    ],
    solutionEn:
      'Parameterised queries (prepared statements). Combine with allow-list validation, least-privilege DB users and generic error messages. A WAF is only a safety net.',
    solutionMl:
      'പാരാമീറ്ററൈസ്ഡ് ക്വറികൾ. അലവൻസ് ലിസ്റ്റ് വാലിഡേഷൻ, കുറഞ്ഞ അനുമതിയുള്ള DB ഉപയോക്താവ്, പൊതുവായ പിശക് സന്ദേശങ്ങൾ എന്നിവയും ചേർക്കുക.',
  },
  {
    slug: 'weak-link',
    titleEn: 'Weak Link',
    titleMl: 'ദുർബല കണ്ണി',
    category: 'cryptography',
    difficulty: 'beginner',
    points: 100,
    promptEn:
      'The hash 5f4dcc3b5aa765d61d8327deb882cf99 appears in a leak. Identify the algorithm and the plaintext. Flag: MJ{plaintext}.',
    promptMl:
      'ഒരു ലീക്കിൽ 5f4dcc3b5aa765d61d8327deb882cf99 എന്ന ഹാഷ് കാണുന്നു. അൽഗോരിതവും പ്ലെയിൻടെക്സ്റ്റും കണ്ടെത്തുക. ഫ്ലാഗ്: MJ{plaintext}.',
    artifact: 'hash: 5f4dcc3b5aa765d61d8327deb882cf99\nlength: 32 hex chars (128 bits)\nnote: unsalted, from a 2010-era dump',
    flag: 'MJ{password}',
    hints: [
      { en: '32 hex characters usually means MD5.', ml: '32 ഹെക്സ് പ്രതീകങ്ങൾ സാധാരണയായി MD5 ആണ്.' },
      { en: 'It is the most common password in every leaked list.', ml: 'എല്ലാ ലീക്ക് ലിസ്റ്റുകളിലെയും ഏറ്റവും സാധാരണ പാസ്‌വേഡാണിത്.' },
    ],
    solutionEn:
      'MD5("password") = 5f4dcc3b5aa765d61d8327deb882cf99. MD5 is fast and unsalted, so it is trivial to crack. Store passwords with Argon2id, scrypt or bcrypt and a unique salt.',
    solutionMl:
      'MD5("password") = 5f4dcc3b5aa765d61d8327deb882cf99. MD5 വേഗതയേറിയതും അൺസാൾട്ടഡും ആണ്, ക്രാക്ക് ചെയ്യാൻ എളുപ്പം. Argon2id, scrypt അല്ലെങ്കിൽ bcrypt ഉപയോഗിക്കുക.',
  },
  {
    slug: 'base64-basics',
    titleEn: 'Encoded, Not Encrypted',
    titleMl: 'എൻകോഡ് ചെയ്തത്, എൻക്രിപ്റ്റ് ചെയ്തതല്ല',
    category: 'cryptography',
    difficulty: 'beginner',
    points: 100,
    promptEn: 'Decode this string and submit its content: MJ{QmFzZTY0IGlzIG5vdCBlbmNyeXB0aW9u}.',
    promptMl: 'ഈ സ്ട്രിംഗ് ഡീകോഡ് ചെയ്ത് ഉള്ളടക്കം സമർപ്പിക്കുക: MJ{QmFzZTY0IGlzIG5vdCBlbmNyeXB0aW9u}.',
    artifact: 'payload: QmFzZTY0IGlzIG5vdCBlbmNyeXB0aW9u\nalphabet: A-Z a-z 0-9 + / with = padding',
    flag: 'MJ{Base64 is not encryption}',
    hints: [
      { en: 'Use the Base64 decoder in the Security Toolkit — nothing leaves your browser.', ml: 'സുരക്ഷാ ടൂൾകിറ്റിലെ Base64 ഡീകോഡർ ഉപയോഗിക്കുക — ഒന്നും ബ്രൗസർ വിട്ടുപോകുന്നില്ല.' },
      { en: 'Decoding is reversible by anyone; it provides no confidentiality.', ml: 'ഡീകോഡിംഗ് ആർക്കും ചെയ്യാം; ഇത് രഹസ്യത നൽകുന്നില്ല.' },
    ],
    solutionEn:
      'Base64 decodes to "Base64 is not encryption". Encoding is for transport, not protection: use AES-GCM or TLS when confidentiality is required.',
    solutionMl:
      'Base64 "Base64 is not encryption" എന്ന് ഡീകോഡ് ചെയ്യുന്നു. എൻകോഡിംഗ് ഗതാഗതത്തിനാണ്, സംരക്ഷണത്തിനല്ല. രഹസ്യതയ്ക്ക് AES-GCM അല്ലെങ്കിൽ TLS ഉപയോഗിക്കുക.',
  },
  {
    slug: 'packet-detective',
    titleEn: 'Packet Detective',
    titleMl: 'പാക്കറ്റ് ഡിറ്റക്ടീവ്',
    category: 'forensics',
    difficulty: 'intermediate',
    points: 150,
    promptEn:
      'A capture excerpt shows one TCP stream. What credential was sent in clear text? Flag: MJ{username:password}.',
    promptMl:
      'ഒരു ക്യാപ്ചർ എക്സർപ്റ്റിൽ ഒരു TCP സ്ട്രീം. ക്ലിയർ ടെക്സ്റ്റിൽ അയച്ച ക്രെഡൻഷ്യൽ എന്ത്? ഫ്ലാഗ്: MJ{username:password}.',
    artifact:
      '10.0.0.5:52344 -> 10.0.0.9:21  [PSH, ACK]\nUSER analyst\n10.0.0.9:21 -> 10.0.0.5:52344 [ACK] 331 Please specify the password.\n10.0.0.5:52344 -> 10.0.0.9:21  [PSH, ACK]\nPASS LabOnly2026!\n10.0.0.9:21 -> 10.0.0.5:52344 [ACK] 230 Login successful.',
    flag: 'MJ{analyst:LabOnly2026!}',
    hints: [
      { en: 'Port 21 is FTP, which sends credentials unencrypted.', ml: 'പോർട്ട് 21 FTP ആണ്, ക്രെഡൻഷ്യലുകൾ എൻക്രിപ്റ്റ് ചെയ്യാതെ അയക്കുന്നു.' },
      { en: 'Read the USER and PASS command lines.', ml: 'USER, PASS കമാൻഡ് വരികൾ വായിക്കുക.' },
    ],
    solutionEn:
      'FTP transmits USER and PASS in clear text: analyst / LabOnly2026!. Replace FTP with SFTP or FTPS, and rotate any credential that ever crossed an unencrypted link.',
    solutionMl:
      'FTP USER, PASS എന്നിവ ക്ലിയർ ടെക്സ്റ്റിൽ അയക്കുന്നു: analyst / LabOnly2026!. FTP-യ്ക്ക് പകരം SFTP അല്ലെങ്കിൽ FTPS ഉപയോഗിക്കുക, ക്രെഡൻഷ്യൽ മാറ്റുക.',
  },
  {
    slug: 'header-clues',
    titleEn: 'Header Clues',
    titleMl: 'ഹെഡർ സൂചനകൾ',
    category: 'forensics',
    difficulty: 'advanced',
    points: 200,
    promptEn:
      'Which response header in the excerpt would have prevented the page from being framed by an attacker? Flag: MJ{header-name}.',
    promptMl:
      'എക്സർപ്റ്റിലെ ഏത് പ്രതികരണ ഹെഡർ ആക്രമണകാരൻ പേജ് ഫ്രെയിം ചെയ്യുന്നത് തടയുമായിരുന്നു? ഫ്ലാഗ്: MJ{header-name}.',
    artifact:
      'HTTP/1.1 200 OK\nServer: nginx\nContent-Type: text/html\nSet-Cookie: session=abc; Path=/\nCache-Control: no-store\n\n<!-- page contains an authenticated "delete account" button -->',
    flag: 'MJ{x-frame-options}',
    hints: [
      { en: 'The attack that overlays a page inside a frame is clickjacking.', ml: 'ഫ്രെയിമിനുള്ളിൽ പേജ് ഓവർലേ ചെയ്യുന്ന ആക്രമണം ക്ലിക്ക്‌ജാക്കിംഗ് ആണ്.' },
      { en: 'Either X-Frame-Options: DENY or a CSP frame-ancestors directive works.', ml: 'X-Frame-Options: DENY അല്ലെങ്കിൽ CSP frame-ancestors നിർദ്ദേശം ഫലപ്രദമാണ്.' },
    ],
    solutionEn:
      'X-Frame-Options: DENY (or CSP frame-ancestors \'none\'). The excerpt also lacks HttpOnly and Secure on the session cookie, and no HSTS or CSP at all.',
    solutionMl:
      'X-Frame-Options: DENY (അല്ലെങ്കിൽ CSP frame-ancestors \'none\'). എക്സർപ്റ്റിൽ സെഷൻ കുക്കിക്ക് HttpOnly, Secure ഇല്ല, HSTS-ഉം CSP-യും ഇല്ല.',
  },
  {
    slug: 'loop-challenge',
    titleEn: 'Loop Challenge',
    titleMl: 'ലൂപ്പ് ചലഞ്ച്',
    category: 'programming',
    difficulty: 'beginner',
    points: 100,
    promptEn:
      'What does this script print? Flag format: MJ{output} (digits only).\n\nlet total = 0;\nfor (let i = 1; i <= 5; i++) total += i * i;\nconsole.log(total);',
    promptMl:
      'ഈ സ്ക്രിപ്റ്റ് എന്ത് പ്രിന്റ് ചെയ്യും? ഫ്ലാഗ്: MJ{output} (അക്കങ്ങൾ മാത്രം).\n\nlet total = 0;\nfor (let i = 1; i <= 5; i++) total += i * i;\nconsole.log(total);',
    artifact: 'let total = 0;\nfor (let i = 1; i <= 5; i++) total += i * i;\nconsole.log(total);',
    flag: 'MJ{55}',
    hints: [
      { en: 'The loop adds the squares 1, 4, 9, 16 and 25.', ml: 'ലൂപ്പ് 1, 4, 9, 16, 25 എന്ന വർഗ്ഗങ്ങൾ കൂട്ടുന്നു.' },
      { en: '1+4+9+16+25 = 55.', ml: '1+4+9+16+25 = 55.' },
    ],
    solutionEn: 'Sum of squares from 1 to 5 is 1+4+9+16+25 = 55.',
    solutionMl: '1 മുതൽ 5 വരെയുള്ള വർഗ്ഗങ്ങളുടെ തുക 55 ആണ്.',
  },
  {
    slug: 'regex-hunt',
    titleEn: 'Regex Hunt',
    titleMl: 'റെജക്സ് ഹണ്ട്',
    category: 'programming',
    difficulty: 'intermediate',
    points: 150,
    promptEn:
      'In the text below, exactly one string is a valid IPv4 address. Submit it: MJ{ip}.',
    promptMl: 'ചുവടെയുള്ള ടെക്സ്റ്റിൽ ഒരു സ്ട്രിംഗ് മാത്രം സാധുവായ IPv4 വിലാസമാണ്. അത് സമർപ്പിക്കുക: MJ{ip}.',
    artifact:
      'hosts:\n- 192.168.1.300\n- 256.10.10.10\n- 10.0.0.255\n- 172.16.1.01\n- 999.999.999.999',
    flag: 'MJ{10.0.0.255}',
    hints: [
      { en: 'Each octet must be 0-255 and have no leading zero unless it is "0".', ml: 'ഓരോ ഒക്ടറ്റും 0-255 ആയിരിക്കണം, "0" അല്ലാതെ മുൻനിര പൂജ്യം പാടില്ല.' },
      { en: '192.168.1.300 and 256.x exceed 255; 172.16.1.01 has a leading zero.', ml: '192.168.1.300, 256.x 255 കവിയുന്നു; 172.16.1.01-ൽ മുൻനിര പൂജ്യം ഉണ്ട്.' },
    ],
    solutionEn:
      'Only 10.0.0.255 satisfies all octet rules. A strict regex: ^((25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$',
    solutionMl:
      '10.0.0.255 മാത്രം എല്ലാ നിയമങ്ങളും പാലിക്കുന്നു. കർശനമായ regex ഉപയോഗിച്ച് ഓക്ടറ്റ് പരിശോധിക്കുക.',
  },
];
