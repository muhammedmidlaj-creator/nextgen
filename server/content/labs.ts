export interface LabStep {
  titleEn: string;
  titleMl: string;
  detailEn: string;
  detailMl: string;
}

export interface LabCheck {
  promptEn: string;
  promptMl: string;
  optionsEn: string[];
  optionsMl: string[];
  correctIndex: number;
  explanationEn: string;
  explanationMl: string;
}

export interface LabDefinition {
  key: string;
  titleEn: string;
  titleMl: string;
  summaryEn: string;
  summaryMl: string;
  icon: string;
  steps: LabStep[];
  checks: LabCheck[];
}

export const LABS: LabDefinition[] = [
  {
    key: 'tcp-handshake',
    titleEn: 'TCP three-way handshake',
    titleMl: 'TCP ത്രീ-വേ ഹാൻഡ്ഷേക്ക്',
    summaryEn: 'Step through SYN, SYN-ACK and ACK, and see what a blocked port looks like.',
    summaryMl: 'SYN, SYN-ACK, ACK ഘട്ടങ്ങളിലൂടെ കടന്നുപോകുക, തടഞ്ഞ പോർട്ട് എങ്ങനെ കാണാമെന്ന് മനസ്സിലാക്കുക.',
    icon: 'network',
    steps: [
      {
        titleEn: 'Client sends SYN',
        titleMl: 'ക്ലയന്റ് SYN അയക്കുന്നു',
        detailEn:
          'The client picks a random source port and sends a SYN with its initial sequence number (ISN). Nothing is connected yet — this is only a request to open a conversation.',
        detailMl:
          'ക്ലയന്റ് റാൻഡം സോഴ്സ് പോർട്ട് തിരഞ്ഞെടുത്ത് അതിന്റെ പ്രാരംഭ സീക്വൻസ് നമ്പർ (ISN) സഹിതം SYN അയക്കുന്നു. ഇപ്പോൾ ബന്ധം ഇല്ല — സംഭാഷണം തുടങ്ങാനുള്ള അഭ്യർത്ഥന മാത്രം.',
      },
      {
        titleEn: 'Server replies SYN-ACK',
        titleMl: 'സെർവർ SYN-ACK മറുപടി നൽകുന്നു',
        detailEn:
          'If the port is open and the server accepts connections, it acknowledges the client ISN and sends its own. A closed port answers with RST instead.',
        detailMl:
          'പോർട്ട് തുറന്നിരിക്കുകയും സെർവർ കണക്ഷൻ സ്വീകരിക്കുകയും ചെയ്താൽ ക്ലയന്റ് ISN സ്ഥിരീകരിച്ച് സ്വന്തം ISN അയക്കുന്നു. അടച്ച പോർട്ട് പകരം RST നൽകുന്നു.',
      },
      {
        titleEn: 'Client sends ACK',
        titleMl: 'ക്ലയന്റ് ACK അയക്കുന്നു',
        detailEn:
          'The connection is established and data can flow. A firewall that silently drops the SYN produces a timeout instead of an RST — useful to know when troubleshooting.',
        detailMl:
          'കണക്ഷൻ സ്ഥാപിതമായി ഡാറ്റ കൈമാറാം. SYN നിശ്ശബ്ദമായി ഡ്രോപ്പ് ചെയ്യുന്ന ഫയർവാൾ RST-ന് പകരം ടൈംഔട്ട് നൽകുന്നു — ട്രബിൾഷൂട്ടിംഗിൽ ഇത് അറിയേണ്ടതാണ്.',
      },
    ],
    checks: [
      {
        promptEn: 'A scan reports "filtered" for port 443. What did the firewall most likely do?',
        promptMl: 'പോർട്ട് 443 "filtered" എന്ന് സ്കാൻ റിപ്പോർട്ട് ചെയ്യുന്നു. ഫയർവാൾ എന്താണ് ചെയ്തത്?',
        optionsEn: ['Sent RST', 'Silently dropped the SYN', 'Sent SYN-ACK', 'Closed the application'],
        optionsMl: ['RST അയച്ചു', 'SYN നിശ്ശബ്ദമായി ഡ്രോപ്പ് ചെയ്തു', 'SYN-ACK അയച്ചു', 'ആപ്പ് അടച്ചു'],
        correctIndex: 1,
        explanationEn: '"Filtered" usually means no response arrived, so the packet was dropped.',
        explanationMl: '"Filtered" എന്നാൽ മറുപടി ലഭിച്ചില്ല, പാക്കറ്റ് ഡ്രോപ്പ് ചെയ്തു.',
      },
      {
        promptEn: 'Which handshake step proves the server is listening on that port?',
        promptMl: 'സെർവർ ആ പോർട്ടിൽ കേൾക്കുന്നു എന്ന് തെളിയിക്കുന്ന ഘട്ടം?',
        optionsEn: ['SYN', 'SYN-ACK', 'ACK', 'FIN'],
        optionsMl: ['SYN', 'SYN-ACK', 'ACK', 'FIN'],
        correctIndex: 1,
        explanationEn: 'Only an open, listening service returns SYN-ACK.',
        explanationMl: 'തുറന്ന് കേൾക്കുന്ന സർവീസ് മാത്രമാണ് SYN-ACK നൽകുന്നത്.',
      },
    ],
  },
  {
    key: 'dns-resolution',
    titleEn: 'DNS resolution path',
    titleMl: 'DNS റെസല്യൂഷൻ പാത',
    summaryEn: 'Follow a name from the stub resolver to the authoritative server, and see caching effects.',
    summaryMl: 'ഒരു ഡൊമെയ്ൻ നാമം സ്റ്റബ് റിസോൾവർ മുതൽ അഥോറിറ്റേറ്റീവ് സെർവർ വരെ പിന്തുടരുക.',
    icon: 'dns',
    steps: [
      {
        titleEn: 'Check the local cache',
        titleMl: 'ലോക്കൽ കാഷെ പരിശോധിക്കുക',
        detailEn: 'The OS resolver checks its cache first. A TTL that has not expired answers instantly and the query never leaves your machine.',
        detailMl: 'OS റിസോൾവർ ആദ്യം കാഷെ നോക്കുന്നു. TTL കാലഹരണപ്പെട്ടിട്ടില്ലെങ്കിൽ ഉത്തരം ഉടൻ ലഭിക്കും, ക്വറി മെഷീൻ വിട്ടുപോകില്ല.',
      },
      {
        titleEn: 'Ask the recursive resolver',
        titleMl: 'റിക്കേഴ്സീവ് റിസോൾവറിനോട് ചോദിക്കുക',
        detailEn:
          'Your ISP or configured resolver (for example 1.1.1.1) walks the hierarchy: root, then the TLD, then the authoritative nameserver for the domain.',
        detailMl:
          'നിങ്ങളുടെ ISP അല്ലെങ്കിൽ കോൺഫിഗർ ചെയ്ത റിസോൾവർ (ഉദാ: 1.1.1.1) ഹൈരാർക്കി പിന്തുടരുന്നു: റൂട്ട്, പിന്നെ TLD, പിന്നെ ഡൊമെയ്നിന്റെ അഥോറിറ്റേറ്റീവ് നെയിംസർവർ.',
      },
      {
        titleEn: 'Cache and answer',
        titleMl: 'കാഷെ ചെയ്ത് ഉത്തരം നൽകുക',
        detailEn:
          'The answer is cached for the record TTL. This is why a DNS change can appear to "not work" for minutes or hours.',
        detailMl:
          'ഉത്തരം റെക്കോർഡ് TTL വരെ കാഷെ ചെയ്യും. അതുകൊണ്ടാണ് DNS മാറ്റം മിനിറ്റുകളോ മണിക്കൂറുകളോ "പ്രവർത്തിക്കുന്നില്ല" എന്ന് തോന്നുന്നത്.',
      },
    ],
    checks: [
      {
        promptEn: 'You changed an A record but users still see the old IP. Why?',
        promptMl: 'A റെക്കോർഡ് മാറ്റിയിട്ടും ഉപയോക്താക്കൾ പഴയ IP കാണുന്നു. എന്തുകൊണ്ട്?',
        optionsEn: ['The browser caches HTML', 'Recursive resolvers still hold the old record until TTL expiry', 'DNS only works over UDP', 'The server is down'],
        optionsMl: ['ബ്രൗസർ HTML കാഷെ ചെയ്യുന്നു', 'TTL കാലഹരണപ്പെടുന്നതുവരെ റിസോൾവറുകളിൽ പഴയ റെക്കോർഡ്', 'DNS UDP-യിൽ മാത്രം', 'സെർവർ ഡൗൺ'],
        correctIndex: 1,
        explanationEn: 'Cached records live until their TTL expires.',
        explanationMl: 'കാഷെ ചെയ്ത റെക്കോർഡുകൾ TTL തീരുന്നതുവരെ നിലനിൽക്കും.',
      },
      {
        promptEn: 'Which record type maps a name to an IPv6 address?',
        promptMl: 'ഏത് റെക്കോർഡ് തരം നാമത്തെ IPv6 വിലാസത്തിലേക്ക് മാപ്പ് ചെയ്യുന്നു?',
        optionsEn: ['A', 'AAAA', 'CNAME', 'MX'],
        optionsMl: ['A', 'AAAA', 'CNAME', 'MX'],
        correctIndex: 1,
        explanationEn: 'AAAA holds IPv6 addresses; A holds IPv4.',
        explanationMl: 'AAAA IPv6 വിലാസങ്ങൾ; A IPv4 വിലാസങ്ങൾ.',
      },
    ],
  },
  {
    key: 'subnetting',
    titleEn: 'Subnetting workshop',
    titleMl: 'സബ്നെറ്റിംഗ് വർക്ക്ഷോപ്പ്',
    summaryEn: 'Split a network into /26 blocks and check your answers live.',
    summaryMl: 'ഒരു നെറ്റ്‌വർക്ക് /26 ബ്ലോക്കുകളായി വിഭജിച്ച് ഉത്തരങ്ങൾ ഉടൻ പരിശോധിക്കുക.',
    icon: 'subnet',
    steps: [
      {
        titleEn: 'Count the bits',
        titleMl: 'ബിറ്റുകൾ എണ്ണുക',
        detailEn: 'A /26 borrows 2 host bits, so each subnet has 2^6 = 64 addresses: 62 usable hosts plus network and broadcast.',
        detailMl: '/26 രണ്ട് ഹോസ്റ്റ് ബിറ്റുകൾ കടമെടുക്കുന്നു, അതിനാൽ ഓരോ സബ്നെറ്റിലും 2^6 = 64 വിലാസങ്ങൾ: 62 ഉപയോഗയോഗ്യ ഹോസ്റ്റുകൾ, നെറ്റ്‌വർക്കും ബ്രോഡ്കാസ്റ്റും കൂടി.',
      },
      {
        titleEn: 'Find the boundaries',
        titleMl: 'അതിരുകൾ കണ്ടെത്തുക',
        detailEn: 'Blocks start at multiples of 64 in the last octet: .0, .64, .128, .192. The broadcast is the last address of each block.',
        detailMl: 'ബ്ലോക്കുകൾ അവസാന ഒക്ടറ്റിൽ 64-ന്റെ ഗുണിതങ്ങളിൽ തുടങ്ങുന്നു: .0, .64, .128, .192. ബ്രോഡ്കാസ്റ്റ് ഓരോ ബ്ലോക്കിന്റെയും അവസാന വിലാസം.',
      },
      {
        titleEn: 'Verify with the calculator',
        titleMl: 'കാൽക്കുലേറ്റർ ഉപയോഗിച്ച് പരിശോധിക്കുക',
        detailEn: 'Use the toolkit subnet calculator with a host such as 192.168.10.150/26 and compare network, broadcast and host range with your own work.',
        detailMl: 'ടൂൾകിറ്റ് സബ്നെറ്റ് കാൽക്കുലേറ്ററിൽ 192.168.10.150/26 പോലുള്ള ഹോസ്റ്റ് നൽകി നെറ്റ്‌വർക്ക്, ബ്രോഡ്കാസ്റ്റ്, ഹോസ്റ്റ് ശ്രേണി നിങ്ങളുടെ കണക്കുമായി താരതമ്യം ചെയ്യുക.',
      },
    ],
    checks: [
      {
        promptEn: 'How many usable hosts does a /28 provide?',
        promptMl: '/28 എത്ര ഉപയോഗയോഗ്യ ഹോസ്റ്റുകൾ നൽകുന്നു?',
        optionsEn: ['14', '16', '30', '6'],
        optionsMl: ['14', '16', '30', '6'],
        correctIndex: 0,
        explanationEn: '16 addresses minus network and broadcast = 14 usable.',
        explanationMl: '16 വിലാസങ്ങളിൽ നെറ്റ്‌വർക്കും ബ്രോഡ്കാസ്റ്റും കഴിഞ്ഞ് 14 ഉപയോഗയോഗ്യം.',
      },
      {
        promptEn: 'What is the network address of 10.0.5.200/25?',
        promptMl: '10.0.5.200/25-ന്റെ നെറ്റ്‌വർക്ക് വിലാസം?',
        optionsEn: ['10.0.5.0', '10.0.5.128', '10.0.5.192', '10.0.5.255'],
        optionsMl: ['10.0.5.0', '10.0.5.128', '10.0.5.192', '10.0.5.255'],
        correctIndex: 1,
        explanationEn: '/25 blocks are 0-127 and 128-255, so .200 is in the second block.',
        explanationMl: '/25 ബ്ലോക്കുകൾ 0-127, 128-255; .200 രണ്ടാം ബ്ലോക്കിൽ.',
      },
    ],
  },
  {
    key: 'http-request',
    titleEn: 'HTTP request and response',
    titleMl: 'HTTP അഭ്യർത്ഥനയും പ്രതികരണവും',
    summaryEn: 'Build a request, watch status codes, and see how security headers change the response.',
    summaryMl: 'ഒരു അഭ്യർത്ഥന നിർമ്മിച്ച് സ്റ്റാറ്റസ് കോഡുകൾ കാണുക, സുരക്ഷാ ഹെഡറുകൾ എങ്ങനെ മാറ്റം വരുത്തുന്നു എന്ന് കാണുക.',
    icon: 'web',
    steps: [
      {
        titleEn: 'Request line and headers',
        titleMl: 'അഭ്യർത്ഥനാ വരിയും ഹെഡറുകളും',
        detailEn: 'GET /api/health HTTP/1.1 plus Host, Accept and Cookie headers. Cookies carry the session; never put secrets in a URL.',
        detailMl: 'GET /api/health HTTP/1.1, കൂടെ Host, Accept, Cookie ഹെഡറുകൾ. കുക്കി സെഷൻ വഹിക്കുന്നു; URL-ൽ രഹസ്യങ്ങൾ വയ്ക്കരുത്.',
      },
      {
        titleEn: 'Status codes',
        titleMl: 'സ്റ്റാറ്റസ് കോഡുകൾ',
        detailEn: '2xx success, 3xx redirect, 4xx client error, 5xx server error. A 401 means authentication is missing; 403 means it succeeded but authorisation failed.',
        detailMl: '2xx വിജയം, 3xx റീഡയറക്ട്, 4xx ക്ലയന്റ് പിശക്, 5xx സെർവർ പിശക്. 401 ഓതന്റിക്കേഷൻ ഇല്ല; 403 ഓതന്റിക്കേഷൻ ഉണ്ട് പക്ഷേ അനുമതി ഇല്ല.',
      },
      {
        titleEn: 'Security headers',
        titleMl: 'സുരക്ഷാ ഹെഡറുകൾ',
        detailEn: 'Content-Security-Policy limits script sources, HSTS forces HTTPS, X-Content-Type-Options stops MIME sniffing, Referrer-Policy limits leakage.',
        detailMl: 'Content-Security-Policy സ്ക്രിപ്റ്റ് ഉറവിടങ്ങൾ പരിമിതപ്പെടുത്തുന്നു, HSTS HTTPS നിർബന്ധിക്കുന്നു, X-Content-Type-Options MIME സ്നിഫിംഗ് തടയുന്നു.',
      },
    ],
    checks: [
      {
        promptEn: 'A logged-in user requests another user\'s record and receives 403. What is correct?',
        promptMl: 'ലോഗിൻ ചെയ്ത ഉപയോക്താവ് മറ്റൊരാളുടെ റെക്കോർഡ് ചോദിച്ച് 403 ലഭിക്കുന്നു. ശരിയായത്?',
        optionsEn: ['The session expired', 'Authentication worked, authorisation denied', 'The server crashed', 'The route does not exist'],
        optionsMl: ['സെഷൻ കാലഹരണപ്പെട്ടു', 'ഓതന്റിക്കേഷൻ വിജയിച്ചു, അനുമതി നിഷേധിച്ചു', 'സെർവർ ക്രാഷ്', 'റൂട്ട് ഇല്ല'],
        correctIndex: 1,
        explanationEn: '403 is an authorisation decision, not an authentication failure.',
        explanationMl: '403 അനുമതി തീരുമാനമാണ്, ഓതന്റിക്കേഷൻ പരാജയമല്ല.',
      },
      {
        promptEn: 'Which header most directly reduces XSS impact?',
        promptMl: 'XSS ആഘാതം ഏറ്റവും നേരിട്ട് കുറയ്ക്കുന്ന ഹെഡർ?',
        optionsEn: ['Content-Security-Policy', 'Cache-Control', 'Accept-Encoding', 'ETag'],
        optionsMl: ['Content-Security-Policy', 'Cache-Control', 'Accept-Encoding', 'ETag'],
        correctIndex: 0,
        explanationEn: 'A strict CSP blocks inline and third-party script execution.',
        explanationMl: 'കർശനമായ CSP ഇൻലൈൻ, മൂന്നാം കക്ഷി സ്ക്രിപ്റ്റ് എക്സിക്യൂഷൻ തടയുന്നു.',
      },
    ],
  },
  {
    key: 'firewall-rules',
    titleEn: 'Firewall rule builder',
    titleMl: 'ഫയർവാൾ റൂൾ ബിൽഡർ',
    summaryEn: 'Order rules and predict which packets pass. First match wins.',
    summaryMl: 'റൂളുകൾ ക്രമീകരിച്ച് ഏത് പാക്കറ്റുകൾ കടക്കുമെന്ന് പ്രവചിക്കുക. ആദ്യ മാച്ച് വിജയിക്കുന്നു.',
    icon: 'firewall',
    steps: [
      {
        titleEn: 'Default deny',
        titleMl: 'സ്വതേ നിഷേധിക്കുക',
        detailEn: 'Start with deny all, then allow only what the service needs. An allow-list fails safe; a deny-list fails open.',
        detailMl: 'എല്ലാം നിഷേധിച്ച് തുടങ്ങി സർവീസിന് ആവശ്യമുള്ളത് മാത്രം അനുവദിക്കുക. അലവൻസ് ലിസ്റ്റ് സുരക്ഷിതമായി പരാജയപ്പെടുന്നു.',
      },
      {
        titleEn: 'Be specific',
        titleMl: 'കൃത്യമായിരിക്കുക',
        detailEn: 'Allow 443 from any to the web server, allow 22 only from the admin VPN range. Never allow 22 from 0.0.0.0/0.',
        detailMl: 'ഏതിൽ നിന്നും വെബ് സെർവറിലേക്ക് 443 അനുവദിക്കുക, 22 അഡ്മിൻ VPN ശ്രേണിയിൽ നിന്ന് മാത്രം. 0.0.0.0/0-ൽ നിന്ന് 22 ഒരിക്കലും അനുവദിക്കരുത്.',
      },
      {
        titleEn: 'Order matters',
        titleMl: 'ക്രമം പ്രധാനം',
        detailEn: 'If "deny all" appears first, every later allow rule is dead. Place specific allows above broad denies and log the default deny.',
        detailMl: '"deny all" ആദ്യം വന്നാൽ പിന്നീടുള്ള allow റൂളുകൾ പ്രവർത്തിക്കില്ല. കൃത്യമായ allow-കൾ മുകളിൽ വയ്ക്കുക, ഡിഫോൾട്ട് ഡിനൈ ലോഗ് ചെയ്യുക.',
      },
    ],
    checks: [
      {
        promptEn: 'Rules: 1 deny tcp any 22, 2 allow tcp 10.8.0.0/24 22, 3 allow tcp any 443. A packet from 10.8.0.5 to 22 is…',
        promptMl: 'റൂളുകൾ: 1 deny tcp any 22, 2 allow tcp 10.8.0.0/24 22, 3 allow tcp any 443. 10.8.0.5-ൽ നിന്ന് 22-ലേക്കുള്ള പാക്കറ്റ്…',
        optionsEn: ['Allowed by rule 2', 'Denied by rule 1', 'Allowed by rule 3', 'Dropped for no match'],
        optionsMl: ['റൂൾ 2 അനുവദിക്കുന്നു', 'റൂൾ 1 നിഷേധിക്കുന്നു', 'റൂൾ 3 അനുവദിക്കുന്നു', 'മാച്ച് ഇല്ലാതെ ഡ്രോപ്പ്'],
        correctIndex: 1,
        explanationEn: 'First match wins, and rule 1 denies all SSH before rule 2 can allow the VPN.',
        explanationMl: 'ആദ്യ മാച്ച് വിജയിക്കുന്നു; റൂൾ 1 എല്ലാ SSH-ഉം നിഷേധിക്കുന്നു.',
      },
      {
        promptEn: 'Why log the default deny rule?',
        promptMl: 'ഡിഫോൾട്ട് ഡിനൈ റൂൾ എന്തിന് ലോഗ് ചെയ്യണം?',
        optionsEn: ['To slow the firewall', 'To detect scanning and misconfiguration', 'To satisfy DNS', 'To compress logs'],
        optionsMl: ['ഫയർവാൾ മന്ദഗതിയാക്കാൻ', 'സ്കാനിംഗും തെറ്റായ കോൺഫിഗും കണ്ടെത്താൻ', 'DNS തൃപ്തിപ്പെടുത്താൻ', 'ലോഗ് കംപ്രസ് ചെയ്യാൻ'],
        correctIndex: 1,
        explanationEn: 'Deny logs reveal probes and accidental blocks.',
        explanationMl: 'ഡിനൈ ലോഗുകൾ പ്രോബുകളും അബദ്ധ തടസ്സങ്ങളും വെളിപ്പെടുത്തുന്നു.',
      },
    ],
  },
  {
    key: 'auth-flow',
    titleEn: 'Authentication flow',
    titleMl: 'ഓതന്റിക്കേഷൻ ഫ്ലോ',
    summaryEn: 'Walk a login from hashing to session cookie, and spot the unsafe variants.',
    summaryMl: 'ഹാഷിംഗ് മുതൽ സെഷൻ കുക്കി വരെ ലോഗിൻ പിന്തുടരുക, അസുരക്ഷിത വകഭേദങ്ങൾ കണ്ടെത്തുക.',
    icon: 'lock',
    steps: [
      {
        titleEn: 'Verify the password',
        titleMl: 'പാസ്‌വേഡ് പരിശോധിക്കുക',
        detailEn: 'Look up the user by email, then compare the submitted password with a salted hash (scrypt, bcrypt or Argon2). Never store or log plaintext.',
        detailMl: 'ഇമെയിൽ ഉപയോഗിച്ച് ഉപയോക്താവിനെ കണ്ടെത്തി സമർപ്പിച്ച പാസ്‌വേഡ് സാൾട്ടഡ് ഹാഷുമായി താരതമ്യം ചെയ്യുക (scrypt, bcrypt, Argon2). പ്ലെയിൻടെക്സ്റ്റ് ഒരിക്കലും സൂക്ഷിക്കരുത്.',
      },
      {
        titleEn: 'Create a server-side session',
        titleMl: 'സെർവർ സൈഡ് സെഷൻ സൃഷ്ടിക്കുക',
        detailEn: 'Generate a random token, store only its hash in the database, and send the token in a HttpOnly, SameSite cookie over HTTPS.',
        detailMl: 'റാൻഡം ടോക്കൺ ഉണ്ടാക്കി അതിന്റെ ഹാഷ് മാത്രം ഡാറ്റാബേസിൽ സൂക്ഷിക്കുക, ടോക്കൺ HttpOnly, SameSite കുക്കിയിൽ HTTPS വഴി അയക്കുക.',
      },
      {
        titleEn: 'Authorise every request',
        titleMl: 'ഓരോ അഭ്യർത്ഥനയും അനുമതി പരിശോധിക്കുക',
        detailEn: 'Check the session on the server for each protected route, and scope queries by user_id. A hidden button is not access control.',
        detailMl: 'സംരക്ഷിത റൂട്ടുകളിൽ ഓരോ തവണയും സെർവറിൽ സെഷൻ പരിശോധിക്കുക, ക്വറികൾ user_id കൊണ്ട് പരിധി നിർത്തുക. മറഞ്ഞ ബട്ടൺ ആക്സസ് കൺട്രോൾ അല്ല.',
      },
    ],
    checks: [
      {
        promptEn: 'Where should the session token be stored so JavaScript cannot read it?',
        promptMl: 'JavaScript-ന് വായിക്കാനാവാത്ത വിധം സെഷൻ ടോക്കൺ എവിടെ സൂക്ഷിക്കണം?',
        optionsEn: ['localStorage', 'sessionStorage', 'HttpOnly cookie', 'A global variable'],
        optionsMl: ['localStorage', 'sessionStorage', 'HttpOnly കുക്കി', 'ഗ്ലോബൽ വേരിയബിൾ'],
        correctIndex: 2,
        explanationEn: 'HttpOnly cookies are invisible to JavaScript, which limits XSS token theft.',
        explanationMl: 'HttpOnly കുക്കികൾ JavaScript-ന് അദൃശ്യമാണ്, XSS ടോക്കൺ മോഷണം പരിമിതപ്പെടുത്തുന്നു.',
      },
      {
        promptEn: 'Which check stops user A from reading user B\'s conversation?',
        promptMl: 'ഉപയോക്താവ് A-യെ ഉപയോക്താവ് B-യുടെ സംഭാഷണം വായിക്കുന്നത് തടയുന്നത്?',
        optionsEn: ['Hiding the link in the UI', 'Filtering the query by the session user id', 'Using HTTPS', 'Minifying JavaScript'],
        optionsMl: ['UI-യിൽ ലിങ്ക് മറയ്ക്കുക', 'സെഷൻ ഉപയോക്താവിന്റെ id കൊണ്ട് ക്വറി ഫിൽട്ടർ ചെയ്യുക', 'HTTPS ഉപയോഗിക്കുക', 'JavaScript മിനിഫൈ'],
        correctIndex: 1,
        explanationEn: 'Server-side ownership checks are the only real control.',
        explanationMl: 'സെർവർ സൈഡ് ഉടമസ്ഥത പരിശോധന മാത്രമാണ് യഥാർത്ഥ നിയന്ത്രണം.',
      },
    ],
  },
  {
    key: 'log-investigation',
    titleEn: 'Log investigation',
    titleMl: 'ലോഗ് അന്വേഷണം',
    summaryEn: 'Triage a synthetic web log and decide whether to escalate.',
    summaryMl: 'സിന്തറ്റിക് വെബ് ലോഗ് പരിശോധിച്ച് എസ്കലേറ്റ് ചെയ്യണമോ എന്ന് തീരുമാനിക്കുക.',
    icon: 'logs',
    steps: [
      {
        titleEn: 'Baseline first',
        titleMl: 'ആദ്യം ബേസ്ലൈൻ',
        detailEn: 'Know what normal looks like: request rate per IP, common user agents, typical status codes. Anomalies only make sense against a baseline.',
        detailMl: 'സാധാരണ എന്താണെന്ന് അറിയുക: IP-യിലെ അഭ്യർത്ഥന നിരക്ക്, സാധാരണ യൂസർ ഏജന്റുകൾ, സ്റ്റാറ്റസ് കോഡുകൾ.',
      },
      {
        titleEn: 'Look for patterns',
        titleMl: 'പാറ്റേണുകൾ നോക്കുക',
        detailEn: 'Many 404s from one IP suggest scanning. A burst of 401s suggests password guessing. A single 200 after many 401s suggests success.',
        detailMl: 'ഒരു IP-യിൽ നിന്ന് നിരവധി 404 സ്കാനിംഗ് സൂചന. 401 കൂട്ടം പാസ്‌വേഡ് ഊഹിക്കൽ. 401-കൾക്ക് ശേഷമുള്ള 200 വിജയം.',
      },
      {
        titleEn: 'Decide and document',
        titleMl: 'തീരുമാനിക്കുക, രേഖപ്പെടുത്തുക',
        detailEn: 'Write the timeline, affected accounts, evidence and next action. Escalate on confirmed compromise; tune alerts on false positives.',
        detailMl: 'ടൈംലൈൻ, ബാധിത അക്കൗണ്ടുകൾ, തെളിവ്, അടുത്ത നടപടി എഴുതുക. സ്ഥിരീകരിച്ച കോംപ്രൊമൈസിൽ എസ്കലേറ്റ് ചെയ്യുക.',
      },
    ],
    checks: [
      {
        promptEn: 'One IP requests /admin, /backup.zip and /.env in 4 seconds. What is this?',
        promptMl: 'ഒരു IP 4 സെക്കൻഡിൽ /admin, /backup.zip, /.env ആവശ്യപ്പെടുന്നു. ഇതെന്ത്?',
        optionsEn: ['Normal browsing', 'Automated content discovery', 'A CDN prefetch', 'A DNS failure'],
        optionsMl: ['സാധാരണ ബ്രൗസിംഗ്', 'ഓട്ടോമേറ്റഡ് കണ്ടന്റ് ഡിസ്കവറി', 'CDN പ്രീഫെച്ച്', 'DNS പരാജയം'],
        correctIndex: 1,
        explanationEn: 'Rapid requests for sensitive paths are a classic scanner signature.',
        explanationMl: 'സെൻസിറ്റീവ് പാതകൾക്കുള്ള വേഗത്തിലുള്ള അഭ്യർത്ഥനകൾ സ്കാനർ ലക്ഷണമാണ്.',
      },
      {
        promptEn: 'What belongs in an incident note?',
        promptMl: 'ഇൻസിഡന്റ് കുറിപ്പിൽ എന്ത് വേണം?',
        optionsEn: ['Only the attacker IP', 'Timeline, evidence, affected assets and actions taken', 'The full log file pasted', 'Personal opinions'],
        optionsMl: ['ആക്രമണകാരിയുടെ IP മാത്രം', 'ടൈംലൈൻ, തെളിവ്, ബാധിത ആസ്തികൾ, സ്വീകരിച്ച നടപടികൾ', 'മുഴുവൻ ലോഗ് ഫയൽ', 'വ്യക്തിപരമായ അഭിപ്രായങ്ങൾ'],
        correctIndex: 1,
        explanationEn: 'Facts and actions let the next responder continue without guessing.',
        explanationMl: 'വസ്തുതകളും നടപടികളും അടുത്ത പ്രതികരണക്കാരന് സഹായിക്കുന്നു.',
      },
    ],
  },
  {
    key: 'owasp-demo',
    titleEn: 'OWASP injection demo (toy)',
    titleMl: 'OWASP ഇൻജക്ഷൻ ഡെമോ (ടോയ്)',
    summaryEn: 'A harmless in-memory query simulator showing why concatenation breaks and parameters do not.',
    summaryMl: 'കൺകാറ്റനേഷൻ എന്തുകൊണ്ട് തകരുന്നു, പാരാമീറ്ററുകൾ എന്തുകൊണ്ട് സുരക്ഷിതമാണ് എന്ന് കാണിക്കുന്ന ഹാനികരമല്ലാത്ത സിമുലേറ്റർ.',
    icon: 'bug',
    steps: [
      {
        titleEn: 'Normal input',
        titleMl: 'സാധാരണ ഇൻപുട്ട്',
        detailEn: 'Searching for "alice" builds SELECT * FROM notes WHERE owner = \'alice\'. One row is returned.',
        detailMl: '"alice" തിരയുമ്പോൾ SELECT * FROM notes WHERE owner = \'alice\' നിർമ്മിക്കുന്നു. ഒരു വരി ലഭിക്കുന്നു.',
      },
      {
        titleEn: 'Injected input',
        titleMl: 'ഇൻജക്ട് ചെയ്ത ഇൻപുട്ട്',
        detailEn: 'The string \' OR 1=1 -- turns the condition into a tautology, so every row matches. In a real app this leaks data; here it is simulated with local objects.',
        detailMl: '\' OR 1=1 -- എന്ന സ്ട്രിംഗ് വ്യവസ്ഥയെ എപ്പോഴും ശരിയാക്കുന്നു, എല്ലാ വരികളും മാച്ച് ചെയ്യുന്നു. യഥാർത്ഥ ആപ്പിൽ ഇത് ഡാറ്റ ചോറുന്നു; ഇവിടെ ലോക്കൽ ഒബ്ജക്ടുകൾ കൊണ്ട് സിമുലേറ്റ് ചെയ്യുന്നു.',
      },
      {
        titleEn: 'The parameterised fix',
        titleMl: 'പാരാമീറ്ററൈസ്ഡ് പരിഹാരം',
        detailEn: 'With a bound parameter the whole input is treated as data: SELECT * FROM notes WHERE owner = ?. The injection becomes a literal name that matches nothing.',
        detailMl: 'ബൗണ്ട് പാരാമീറ്റർ ഉപയോഗിച്ചാൽ മുഴുവൻ ഇൻപുട്ടും ഡാറ്റയായി കണക്കാക്കും: SELECT * FROM notes WHERE owner = ?. ഇൻജക്ഷൻ ഒന്നുമായി മാച്ച് ചെയ്യാത്ത പേരായി മാറുന്നു.',
      },
    ],
    checks: [
      {
        promptEn: 'Why does parameter binding stop SQL injection?',
        promptMl: 'പാരാമീറ്റർ ബൈൻഡിംഗ് SQL ഇൻജക്ഷൻ തടയുന്നത് എന്തുകൊണ്ട്?',
        optionsEn: ['It escapes quotes with a blacklist', 'The SQL structure is parsed before the value is supplied', 'It hides errors', 'It encrypts the value'],
        optionsMl: ['ബ്ലാക്ക്ലിസ്റ്റ് ഉപയോഗിച്ച് ക്വോട്ട് എസ്കേപ്പ് ചെയ്യുന്നു', 'മൂല്യം നൽകുന്നതിന് മുമ്പ് SQL ഘടന പാഴ്സ് ചെയ്യുന്നു', 'പിശകുകൾ മറയ്ക്കുന്നു', 'മൂല്യം എൻക്രിപ്റ്റ് ചെയ്യുന്നു'],
        correctIndex: 1,
        explanationEn: 'The value can never change the statement structure.',
        explanationMl: 'മൂല്യത്തിന് സ്റ്റേറ്റ്മെന്റ് ഘടന മാറ്റാനാവില്ല.',
      },
      {
        promptEn: 'Which additional control limits damage if injection still happens?',
        promptMl: 'ഇൻജക്ഷൻ നടന്നാലും ആഘാതം പരിമിതപ്പെടുത്തുന്ന അധിക നിയന്ത്രണം?',
        optionsEn: ['Least-privilege database accounts', 'Longer session timeouts', 'More CSS', 'Disabling logs'],
        optionsMl: ['കുറഞ്ഞ അനുമതിയുള്ള ഡാറ്റാബേസ് അക്കൗണ്ടുകൾ', 'നീണ്ട സെഷൻ ടൈംഔട്ട്', 'കൂടുതൽ CSS', 'ലോഗുകൾ ഓഫ്'],
        correctIndex: 0,
        explanationEn: 'A least-privilege account cannot read tables it does not need.',
        explanationMl: 'കുറഞ്ഞ അനുമതിയുള്ള അക്കൗണ്ടിന് ആവശ്യമില്ലാത്ത ടേബിളുകൾ വായിക്കാനാവില്ല.',
      },
    ],
  },
];

export function findLab(key: string): LabDefinition | undefined {
  return LABS.find((lab) => lab.key === key);
}
