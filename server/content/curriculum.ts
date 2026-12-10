export interface SeedLesson {
  slug: string;
  titleEn: string;
  titleMl: string;
  objectivesEn: string;
  objectivesMl: string;
  contentEn: string;
  contentMl: string;
  exerciseEn: string;
  exerciseMl: string;
  revisionEn: string;
  revisionMl: string;
  minutes: number;
}

export interface SeedModule {
  titleEn: string;
  titleMl: string;
  summaryEn: string;
  summaryMl: string;
  lessons: SeedLesson[];
}

export interface SeedQuestion {
  promptEn: string;
  promptMl: string;
  optionsEn: string[];
  optionsMl: string[];
  correctIndex: number;
  explanationEn: string;
  explanationMl: string;
}

export interface SeedCourse {
  slug: string;
  level: 'absolute_beginner' | 'beginner' | 'intermediate' | 'advanced' | 'professional';
  titleEn: string;
  titleMl: string;
  summaryEn: string;
  summaryMl: string;
  icon: string;
  orderIndex: number;
  modules: SeedModule[];
  quiz: {
    titleEn: string;
    titleMl: string;
    passScore: number;
    questions: SeedQuestion[];
  };
}

export const CURRICULUM: SeedCourse[] = [
  {
    slug: 'cyber-foundations',
    level: 'absolute_beginner',
    titleEn: 'Cybersecurity Foundations',
    titleMl: 'സൈബർ സുരക്ഷയുടെ അടിസ്ഥാനങ്ങൾ',
    summaryEn: 'Start from zero: what security protects, how attacks actually work, and the habits that stop most of them.',
    summaryMl: 'പൂജ്യത്തിൽ നിന്ന് തുടങ്ങുക: സുരക്ഷ എന്തിനെ സംരക്ഷിക്കുന്നു, ആക്രമണങ്ങൾ എങ്ങനെ നടക്കുന്നു, അവയിൽ ഭൂരിഭാഗവും തടയുന്ന ശീലങ്ങൾ.',
    icon: 'shield',
    orderIndex: 1,
    modules: [
      {
        titleEn: 'Security thinking',
        titleMl: 'സുരക്ഷാ ചിന്താരീതി',
        summaryEn: 'The mental models professionals use before touching any tool.',
        summaryMl: 'ഏതെങ്കിലും ടൂൾ ഉപയോഗിക്കുന്നതിന് മുമ്പ് പ്രൊഫഷണലുകൾ ഉപയോഗിക്കുന്ന മാനസിക മാതൃകകൾ.',
        lessons: [
          {
            slug: 'cia-triad',
            titleEn: 'The CIA triad and risk',
            titleMl: 'CIA ത്രികോണവും റിസ്കും',
            objectivesEn: '- Define confidentiality, integrity and availability\n- Explain risk as threat × vulnerability × impact\n- Classify a real incident using the triad',
            objectivesMl: '- രഹസ്യത, സമഗ്രത, ലഭ്യത എന്നിവ വിശദീകരിക്കുക\n- റിസ്ക് = ഭീഷണി × ദുർബലത × ആഘാതം എന്ന് വിശദീകരിക്കുക\n- ഒരു യഥാർത്ഥ സംഭവം ത്രികോണം ഉപയോഗിച്ച് വർഗ്ഗീകരിക്കുക',
            contentEn: `## Why three properties?

Every security decision protects at least one of three properties:

- **Confidentiality** — only authorised people can read the data. Example: patient records in a hospital.
- **Integrity** — data is accurate and has not been altered. Example: a bank balance, or a signed software update.
- **Availability** — systems respond when legitimate users need them. Example: a hospital's appointment system during an emergency.

**Risk** is not the same as a threat. A threat is something that can cause harm (a phishing gang). A vulnerability is a weakness that lets the threat succeed (an unpatched server). Impact is the damage if it succeeds. Professionals write this as:

\`Risk = Threat × Vulnerability × Impact\`

If any factor is zero, the risk is close to zero — which is why removing a vulnerability is often cheaper than hunting attackers.

## Real defensive example

A retail company discovers that a database backup was readable by every employee. Nothing was stolen, so availability and integrity were fine — but confidentiality was broken. The fix is not "buy a firewall"; it is correcting file permissions, limiting who can read backups, and auditing access logs. This is why beginners should always ask *which property failed* before choosing a control.`,
            contentMl: `## എന്തുകൊണ്ട് മൂന്ന് ഗുണങ്ങൾ?

ഓരോ സുരക്ഷാ തീരുമാനവും കുറഞ്ഞത് ഒരു ഗുണത്തെയെങ്കിലും സംരക്ഷിക്കുന്നു:

- **രഹസ്യത (Confidentiality)** — അനുമതിയുള്ളവർക്ക് മാത്രം ഡാറ്റ വായിക്കാം. ഉദാ: ആശുപത്രിയിലെ രോഗി രേഖകൾ.
- **സമഗ്രത (Integrity)** — ഡാറ്റ കൃത്യവും മാറ്റപ്പെടാത്തതുമാണ്. ഉദാ: ബാങ്ക് ബാലൻസ്, സൈൻ ചെയ്ത സോഫ്റ്റ്വെയർ അപ്ഡേറ്റ്.
- **ലഭ്യത (Availability)** — ആവശ്യമുള്ളപ്പോൾ സിസ്റ്റം പ്രവർത്തിക്കുന്നു. ഉദാ: അടിയന്തര സാഹചര്യത്തിൽ ആശുപത്രിയുടെ അപ്പോയിന്റ്മെന്റ് സിസ്റ്റം.

**റിസ്ക്** എന്നത് ഭീഷണി അല്ല. ഭീഷണി ഹാനി ഉണ്ടാക്കാൻ കഴിയുന്നതാണ് (ഫിഷിംഗ് സംഘം). ദുർബലത ഭീഷണിയെ വിജയിപ്പിക്കുന്ന വീഴ്ചയാണ് (പാച്ച് ചെയ്യാത്ത സെർവർ). വിജയിച്ചാൽ ഉണ്ടാകുന്ന നഷ്ടമാണ് ആഘാതം.

\`റിസ്ക് = ഭീഷണി × ദുർബലത × ആഘാതം\`

ഏതെങ്കിലും ഒന്ന് പൂജ്യമായാൽ റിസ്ക് ഏകദേശം പൂജ്യമാണ് — അതുകൊണ്ട് ആക്രമണകാരികളെ തേടുന്നതിനേക്കാൾ ദുർബലത നീക്കുന്നത് പലപ്പോഴും വിലകുറഞ്ഞതാണ്.

## യഥാർത്ഥ പ്രതിരോധ ഉദാഹരണം

ഒരു കമ്പനിയുടെ ഡാറ്റാബേസ് ബാക്കപ്പ് എല്ലാ ജീവനക്കാർക്കും വായിക്കാമെന്ന് കണ്ടെത്തി. മോഷണം നടന്നിട്ടില്ല, ലഭ്യതയും സമഗ്രതയും കുഴപ്പമില്ല — പക്ഷേ രഹസ്യത ലംഘിക്കപ്പെട്ടു. പരിഹാരം "ഫയർവാൾ വാങ്ങുക" എന്നതല്ല; ഫയൽ അനുമതികൾ ശരിയാക്കുക, ബാക്കപ്പ് വായിക്കാനുള്ള അനുമതി പരിമിതപ്പെടുത്തുക, ആക്സസ് ലോഗുകൾ ഓഡിറ്റ് ചെയ്യുക എന്നിവയാണ്. ഏത് ഗുണമാണ് പരാജയപ്പെട്ടതെന്ന് ആദ്യം ചോദിക്കുക.`,
            exerciseEn: 'Pick a news story about a breach. Write three lines: which CIA property failed, what vulnerability allowed it, and one control that would have prevented it.',
            exerciseMl: 'ഒരു ഡാറ്റാ ലംഘന വാർത്ത തിരഞ്ഞെടുക്കുക. മൂന്ന് വരികൾ എഴുതുക: ഏത് CIA ഗുണം പരാജയപ്പെട്ടു, ഏത് ദുർബലത അനുവദിച്ചു, തടയാൻ ഏത് നിയന്ത്രണം സഹായിക്കുമായിരുന്നു.',
            revisionEn: '- CIA = confidentiality, integrity, availability\n- Risk needs a threat, a vulnerability and an impact\n- Fix the weakest factor, not the loudest one',
            revisionMl: '- CIA = രഹസ്യത, സമഗ്രത, ലഭ്യത\n- റിസ്കിന് ഭീഷണി, ദുർബലത, ആഘാതം എന്നിവ വേണം\n- ഏറ്റവും ദുർബലമായ ഘടകം ശരിയാക്കുക',
            minutes: 12,
          },
          {
            slug: 'attack-surface',
            titleEn: 'Attack surface and threat actors',
            titleMl: 'ആക്രമണ ഉപരിതലവും ഭീഷണി അഭിനേതാക്കളും',
            objectivesEn: '- List the parts of a system an attacker can reach\n- Distinguish opportunistic from targeted attacks\n- Reduce attack surface with concrete changes',
            objectivesMl: '- ആക്രമണകാരന് എത്താവുന്ന സിസ്റ്റം ഭാഗങ്ങൾ ലിസ്റ്റ് ചെയ്യുക\n- അവസരവാദ ആക്രമണങ്ങളും ലക്ഷ്യബദ്ധവും തമ്മിൽ വേർതിരിക്കുക\n- കൃത്യമായ മാറ്റങ്ങളിലൂടെ ആക്രമണ ഉപരിതലം കുറയ്ക്കുക',
            contentEn: `## What is the attack surface?

The attack surface is every place an attacker can interact with your system: open ports, web forms, APIs, file uploads, employee email, third-party libraries, DNS records, and even your Wi-Fi.

Two habits reduce it dramatically:

1. **Remove what you do not use.** A disabled service cannot be exploited. Close unused ports, delete dormant accounts, uninstall plugins.
2. **Assume the exposed part will be probed.** Anything reachable from the internet needs patching, logging and authentication.

## Who attacks, and why?

- **Opportunistic criminals** run automated scanners looking for any unpatched host. They do not choose you personally.
- **Ransomware crews** buy access from initial-access brokers and encrypt data for payment.
- **Insiders** misuse legitimate access — often accidentally.
- **Nation-state and hacktivist groups** target specific sectors with patience and custom tools.

Defensive consequence: against opportunistic attacks, basics (patching, MFA, backups) win most of the time. Against targeted attacks, you also need detection, segmentation and an incident response plan.`,
            contentMl: `## ആക്രമണ ഉപരിതലം എന്നാൽ എന്ത്?

ആക്രമണകാരന് നിങ്ങളുടെ സിസ്റ്റവുമായി ഇടപഴകാനാകുന്ന എല്ലാ സ്ഥലങ്ങളുമാണ് ആക്രമണ ഉപരിതലം: തുറന്ന പോർട്ടുകൾ, വെബ് ഫോമുകൾ, API-കൾ, ഫയൽ അപ്‌ലോഡുകൾ, ജീവനക്കാരുടെ ഇമെയിൽ, മൂന്നാം കക്ഷി ലൈബ്രറികൾ, DNS റെക്കോർഡുകൾ, Wi-Fi.

ഉപരിതലം കുറയ്ക്കാൻ രണ്ട് ശീലങ്ങൾ:

1. **ഉപയോഗിക്കാത്തത് നീക്കുക.** നിർജ്ജീവമാക്കിയ സർവീസിനെ ചൂഷണം ചെയ്യാനാവില്ല. ഉപയോഗിക്കാത്ത പോർട്ടുകൾ അടയ്ക്കുക, നിർജ്ജീവ അക്കൗണ്ടുകൾ ഒഴിവാക്കുക.
2. **തുറന്ന ഭാഗം പരിശോധിക്കപ്പെടും എന്ന് കരുതുക.** ഇന്റർനെറ്റിൽ നിന്ന് എത്താവുന്ന എല്ലാത്തിനും പാച്ചിംഗ്, ലോഗിംഗ്, ഓതന്റിക്കേഷൻ വേണം.

## ആരാണ് ആക്രമിക്കുന്നത്?

- **അവസരവാദ കുറ്റവാളികൾ** പാച്ച് ചെയ്യാത്ത ഹോസ്റ്റുകൾ തേടി ഓട്ടോമേറ്റഡ് സ്കാനറുകൾ ഓടിക്കുന്നു.
- **റാൻസംവെയർ സംഘങ്ങൾ** ആക്സസ് വാങ്ങി ഡാറ്റ എൻക്രിപ്റ്റ് ചെയ്യുന്നു.
- **ഇൻസൈഡർമാർ** നിയമപരമായ ആക്സസ് ദുരുപയോഗം ചെയ്യുന്നു — പലപ്പോഴും അബദ്ധത്തിൽ.
- **രാഷ്ട്ര സംഘങ്ങൾ** പ്രത്യേക മേഖലകളെ ക്ഷമയോടെ ലക്ഷ്യമിടുന്നു.

പ്രതിരോധ തീരുമാനം: അവസരവാദ ആക്രമണങ്ങൾക്കെതിരെ പാച്ചിംഗ്, MFA, ബാക്കപ്പ് എന്നിവ മതി. ലക്ഷ്യബദ്ധ ആക്രമണങ്ങൾക്ക് ഡിറ്റക്ഷൻ, സെഗ്മെന്റേഷൻ, ഇൻസിഡന്റ് റെസ്പോൺസ് പ്ലാൻ കൂടി വേണം.`,
            exerciseEn: 'List every exposed surface of a small app you own: domain, subdomains, open ports, upload forms, API keys. Mark each as patched, monitored, or unknown.',
            exerciseMl: 'നിങ്ങളുടെ ചെറിയ ആപ്പിന്റെ എല്ലാ തുറന്ന ഉപരിതലങ്ങളും ലിസ്റ്റ് ചെയ്യുക: ഡൊമെയിൻ, സബ്ഡൊമെയിനുകൾ, പോർട്ടുകൾ, അപ്‌ലോഡ് ഫോമുകൾ, API കീകൾ. ഓരോന്നും പാച്ച് ചെയ്തത്, നിരീക്ഷിക്കുന്നത്, അജ്ഞാതം എന്ന് അടയാളപ്പെടുത്തുക.',
            revisionEn: '- Attack surface = everything reachable\n- Opportunistic vs targeted attacks need different controls\n- Disable unused services before adding new tools',
            revisionMl: '- ആക്രമണ ഉപരിതലം = എത്താവുന്ന എല്ലാം\n- അവസരവാദ/ലക്ഷ്യബദ്ധ ആക്രമണങ്ങൾക്ക് വ്യത്യസ്ത നിയന്ത്രണങ്ങൾ\n- പുതിയ ടൂളുകൾക്ക് മുമ്പ് ഉപയോഗിക്കാത്ത സർവീസുകൾ ഓഫ് ചെയ്യുക',
            minutes: 14,
          },
        ],
      },
      {
        titleEn: 'Everyday defense',
        titleMl: 'ദൈനംദിന പ്രതിരോധം',
        summaryEn: 'Controls that stop the majority of real-world attacks.',
        summaryMl: 'യഥാർത്ഥ ലോക ആക്രമണങ്ങളിൽ ഭൂരിഭാഗവും തടയുന്ന നിയന്ത്രണങ്ങൾ.',
        lessons: [
          {
            slug: 'passwords-mfa',
            titleEn: 'Passwords, MFA and password managers',
            titleMl: 'പാസ്‌വേഡുകൾ, MFA, പാസ്‌വേഡ് മാനേജർ',
            objectivesEn: '- Explain why length beats complexity\n- Configure phishing-resistant MFA\n- Use a password manager safely',
            objectivesMl: '- നീളം സങ്കീർണ്ണതയേക്കാൾ നല്ലതെന്ന് വിശദീകരിക്കുക\n- ഫിഷിംഗ് പ്രതിരോധ MFA ക്രമീകരിക്കുക\n- പാസ്‌വേഡ് മാനേജർ സുരക്ഷിതമായി ഉപയോഗിക്കുക',
            contentEn: `## Length beats symbols

Attackers do not guess; they try billions of candidates per second against leaked hashes. A 16-character passphrase such as \`rainy-lantern-market-42\` has far more entropy than \`P@ssw0rd!\` and is easier to remember. Reusing one password is the real danger: one breached forum exposes every account that shares it.

## Multi-factor authentication

MFA adds a second proof. Ranked by strength:

1. **Passkeys / FIDO2 hardware keys** — bound to the real domain, resistant to phishing.
2. **Authenticator app codes (TOTP)** — good, but a user can be tricked into typing a code on a fake site.
3. **SMS codes** — better than nothing; vulnerable to SIM swap.

## Use a manager

A password manager generates unique random passwords per site, stores them encrypted, and autofills only on the matching domain. Protect it with a long master passphrase plus MFA. Never paste passwords into chat tools, AI assistants or shell history — this app never asks for them.

## Real defensive example

After a credential-stuffing wave, a company enforces passkeys for administrators and TOTP for everyone else. Reused passwords from an old breach stop working because each account now requires a second factor that the attacker does not have.`,
            contentMl: `## നീളം ചിഹ്നങ്ങളെക്കാൾ പ്രധാനം

ആക്രമണകാരികൾ ഊഹിക്കുന്നില്ല; ലീക്ക് ചെയ്ത ഹാഷുകൾക്കെതിരെ സെക്കൻഡിൽ കോടിക്കണക്കിന് ശ്രമങ്ങൾ നടത്തുന്നു. \`rainy-lantern-market-42\` പോലുള്ള 16 അക്ഷര പാസ്ഫ്രേസിന് \`P@ssw0rd!\`-നേക്കാൾ എൻട്രോപി ഉണ്ട്, ഓർക്കാനും എളുപ്പമാണ്. ഒരേ പാസ്‌വേഡ് ആവർത്തിക്കുന്നതാണ് യഥാർത്ഥ അപകടം: ഒരു ഫോറം ലീക്കായാൽ അത് പങ്കിടുന്ന എല്ലാ അക്കൗണ്ടുകളും തുറന്നുപോകും.

## മൾട്ടി-ഫാക്ടർ ഓതന്റിക്കേഷൻ

MFA രണ്ടാമത് തെളിവ് ചേർക്കുന്നു. ശക്തി ക്രമത്തിൽ:

1. **പാസ്കീകൾ / FIDO2 ഹാർഡ്‌വെയർ കീകൾ** — യഥാർത്ഥ ഡൊമെയ്നുമായി ബന്ധിതം, ഫിഷിംഗ് പ്രതിരോധം.
2. **ഓതന്റിക്കേറ്റർ ആപ്പ് കോഡുകൾ (TOTP)** — നല്ലത്, പക്ഷേ വ്യാജ സൈറ്റിൽ കോഡ് നൽകാൻ പ്രേരിപ്പിക്കാം.
3. **SMS കോഡുകൾ** — ഒന്നുമില്ലാത്തതിനേക്കാൾ നല്ലത്; SIM സ്വാപ്പ് അപകടം.

## മാനേജർ ഉപയോഗിക്കുക

പാസ്‌വേഡ് മാനേജർ ഓരോ സൈറ്റിനും വ്യത്യസ്ത റാൻഡം പാസ്‌വേഡ് ഉണ്ടാക്കി എൻക്രിപ്റ്റ് ചെയ്ത് സൂക്ഷിക്കുന്നു, ശരിയായ ഡൊമെയ്നിൽ മാത്രം ഓട്ടോഫിൽ ചെയ്യുന്നു. നീണ്ട മാസ്റ്റർ പാസ്ഫ്രേസും MFA-യും ഉപയോഗിക്കുക. പാസ്‌വേഡുകൾ ചാറ്റ് ടൂളുകളിലോ AI അസിസ്റ്റന്റുകളിലോ ഷെൽ ഹിസ്റ്ററിയിലോ ഒരിക്കലും പേസ്റ്റ് ചെയ്യരുത് — ഈ ആപ്പ് അവ ഒരിക്കലും ചോദിക്കുന്നില്ല.`,
            exerciseEn: 'Move three accounts to a password manager, replace reused passwords with generated ones, and enable TOTP or passkeys on your email account first.',
            exerciseMl: 'മൂന്ന് അക്കൗണ്ടുകൾ പാസ്‌വേഡ് മാനേജറിലേക്ക് മാറ്റുക, ആവർത്തിച്ച പാസ്‌വേഡുകൾ പുതിയതാക്കുക, ആദ്യം ഇമെയിൽ അക്കൗണ്ടിൽ TOTP അല്ലെങ്കിൽ പാസ്കീ ഓണാക്കുക.',
            revisionEn: '- Unique password per account, long passphrase\n- Prefer passkeys/TOTP over SMS\n- Never share passwords with tools or people',
            revisionMl: '- ഓരോ അക്കൗണ്ടിനും വ്യത്യസ്ത, നീണ്ട പാസ്ഫ്രേസ്\n- SMS-നേക്കാൾ പാസ്കീ/TOTP\n- പാസ്‌വേഡുകൾ ടൂളുകളുമായി പങ്കിടരുത്',
            minutes: 13,
          },
          {
            slug: 'patching-backups',
            titleEn: 'Patching and backups that survive ransomware',
            titleMl: 'റാൻസംവെയറിനെ അതിജീവിക്കുന്ന പാച്ചിംഗും ബാക്കപ്പും',
            objectivesEn: '- Build a simple patch routine\n- Apply the 3-2-1 backup rule\n- Test a restore instead of assuming it works',
            objectivesMl: '- ലളിതമായ പാച്ച് ദിനചര്യ നിർമ്മിക്കുക\n- 3-2-1 ബാക്കപ്പ് നിയമം പ്രയോഗിക്കുക\n- റിസ്റ്റോർ പ്രവർത്തിക്കുമെന്ന് കരുതാതെ പരിശോധിക്കുക',
            contentEn: `## Patching

Most successful intrusions use a vulnerability that already had a vendor fix. A workable routine for one person or a small team:

1. Enable automatic security updates for the OS, browser and runtime.
2. Subscribe to the security advisories of your main dependencies.
3. Patch internet-facing systems within days; patch internal systems monthly.
4. Keep a short inventory so you know what to patch. You cannot patch what you forgot.

## The 3-2-1 backup rule

Keep **3** copies of data, on **2** different media, with **1** off-site or offline. Ransomware encrypts what it can reach, so at least one copy must be offline or immutable.

## Test the restore

A backup that has never been restored is a hope, not a control. Every quarter, restore one file and one database into a scratch environment and record how long it took. That number is your real recovery time.

## Real defensive example

A design studio keeps nightly backups on the same NAS as their working files. Ransomware encrypts both. Because they also keep a monthly encrypted copy offline, they restore in a day instead of paying. The difference was one offline copy and a documented restore test.`,
            contentMl: `## പാച്ചിംഗ്

വിജയകരമായ മിക്ക കടന്നുകയറ്റങ്ങളും വെണ്ടർ പരിഹാരം ഇറങ്ങിയ ഒരു ദുർബലത ഉപയോഗിക്കുന്നു. ഒരാൾക്കോ ചെറിയ ടീമിനോ ഉള്ള ദിനചര്യ:

1. OS, ബ്രൗസർ, റൺടൈം എന്നിവയ്ക്ക് ഓട്ടോമാറ്റിക് സുരക്ഷാ അപ്ഡേറ്റ് ഓണാക്കുക.
2. പ്രധാന ഡിപ്പൻഡൻസികളുടെ സുരക്ഷാ അഡ്വൈസറികൾ സബ്സ്ക്രൈബ് ചെയ്യുക.
3. ഇന്റർനെറ്റിൽ തുറന്ന സിസ്റ്റങ്ങൾ ദിവസങ്ങൾക്കുള്ളിൽ പാച്ച് ചെയ്യുക; ആന്തരിക സിസ്റ്റങ്ങൾ മാസംതോറും.
4. ചെറിയ ഇൻവെന്ററി സൂക്ഷിക്കുക. മറന്നത് പാച്ച് ചെയ്യാനാവില്ല.

## 3-2-1 ബാക്കപ്പ് നിയമം

**3** പകർപ്പുകൾ, **2** വ്യത്യസ്ത മീഡിയകളിൽ, **1** ഓഫ്‌സൈറ്റ് അല്ലെങ്കിൽ ഓഫ്‌ലൈൻ. റാൻസംവെയർ എത്താവുന്നതെല്ലാം എൻക്രിപ്റ്റ് ചെയ്യും, അതിനാൽ ഒരു പകർപ്പ് ഓഫ്‌ലൈൻ/ഇമ്മ്യൂട്ടബിൾ ആയിരിക്കണം.

## റിസ്റ്റോർ പരിശോധിക്കുക

ഒരിക്കലും റിസ്റ്റോർ ചെയ്യാത്ത ബാക്കപ്പ് പ്രതീക്ഷയാണ്, നിയന്ത്രണമല്ല. ഓരോ മൂന്ന് മാസത്തിലും ഒരു ഫയലും ഒരു ഡാറ്റാബേസും ടെസ്റ്റ് എൻവയോൺമെന്റിലേക്ക് റിസ്റ്റോർ ചെയ്ത് സമയം രേഖപ്പെടുത്തുക. അതാണ് നിങ്ങളുടെ യഥാർത്ഥ റിക്കവറി സമയം.`,
            exerciseEn: 'Write your own patch schedule and backup plan in five lines. Then restore one file from a backup and time it.',
            exerciseMl: 'നിങ്ങളുടെ പാച്ച് ഷെഡ്യൂളും ബാക്കപ്പ് പ്ലാനും അഞ്ച് വരികളിൽ എഴുതുക. ഒരു ഫയൽ ബാക്കപ്പിൽ നിന്ന് റിസ്റ്റോർ ചെയ്ത് സമയം കുറിക്കുക.',
            revisionEn: '- Patch what is reachable first\n- 3-2-1 with one offline/immutable copy\n- Restore tests turn backups into real controls',
            revisionMl: '- ആദ്യം എത്താവുന്നത് പാച്ച് ചെയ്യുക\n- 3-2-1, ഒരു ഓഫ്‌ലൈൻ പകർപ്പ് നിർബന്ധം\n- റിസ്റ്റോർ ടെസ്റ്റ് ബാക്കപ്പിനെ യഥാർത്ഥ നിയന്ത്രണമാക്കുന്നു',
            minutes: 12,
          },
        ],
      },
      {
        titleEn: 'Legal and ethical foundations',
        titleMl: 'നിയമപരവും ധാർമ്മികവുമായ അടിസ്ഥാനം',
        summaryEn: 'The line between learning and breaking the law.',
        summaryMl: 'പഠനവും നിയമലംഘനവും തമ്മിലുള്ള വേർതിരിവ്.',
        lessons: [
          {
            slug: 'authorization-scope',
            titleEn: 'Authorisation, scope and the law',
            titleMl: 'അനുമതി, സ്കോപ്പ്, നിയമം',
            objectivesEn: '- Explain why written authorisation is required\n- Define in-scope and out-of-scope targets\n- Recognise the legal risk of scanning without permission',
            objectivesMl: '- രേഖാമൂലമുള്ള അനുമതി എന്തുകൊണ്ട് വേണമെന്ന് വിശദീകരിക്കുക\n- സ്കോപ്പിൽ ഉള്ളതും പുറത്തുള്ളതുമായ ലക്ഷ്യങ്ങൾ നിർവചിക്കുക\n- അനുമതിയില്ലാതെ സ്കാൻ ചെയ്യുന്നതിന്റെ നിയമസാധ്യത തിരിച്ചറിയുക',
            contentEn: `## Permission comes first

Security testing without permission is not "research"; in most jurisdictions it is unauthorised access, even if you only read a banner. India's IT Act 2000 (sections 43 and 66), the US CFAA, and the UK Computer Misuse Act all criminalise access to systems without authorisation. Penalties can include prison and heavy fines.

A valid engagement has:

- A **written agreement** (contract, rules of engagement, or a bug bounty policy that explicitly covers your target).
- A **scope list**: exact domains, IP ranges, accounts and test types allowed.
- **Out-of-scope** items: third-party services, production data, denial-of-service, social engineering.
- **Contacts and escalation** if you find something critical.
- **Data handling rules**: what you may store, and when you must delete it.

## Safer learning path

Practise on systems built for it: this app's labs and CTF, OWASP Juice Shop, DVWA, PortSwigger Web Security Academy, TryHackMe, Hack The Box. These give you realistic mistakes without legal risk.

## If you find a real vulnerability

Stop testing. Do not download data. Report through the vendor's security contact or a coordinated disclosure programme. Give a clear reproduction, impact and suggested fix — and agree a disclosure date.`,
            contentMl: `## ആദ്യം അനുമതി

അനുമതിയില്ലാതെ സുരക്ഷാ പരിശോധന "ഗവേഷണം" അല്ല; മിക്ക രാജ്യങ്ങളിലും അത് അനധികൃത പ്രവേശനമാണ്, ബാനർ വായിച്ചാൽ പോലും. ഇന്ത്യയുടെ IT Act 2000 (വകുപ്പുകൾ 43, 66), US CFAA, UK Computer Misuse Act എന്നിവ അനുമതിയില്ലാത്ത ആക്സസിനെ കുറ്റകരമാക്കുന്നു. തടവും വലിയ പിഴയും ലഭിക്കാം.

സാധുവായ എൻഗേജ്മെന്റിൽ ഉണ്ടാകേണ്ടത്:

- **രേഖാമൂലമുള്ള കരാർ** (കരാർ, rules of engagement, അല്ലെങ്കിൽ ലക്ഷ്യത്തെ വ്യക്തമായി ഉൾക്കൊള്ളുന്ന ബഗ് ബൗണ്ടി പോളിസി).
- **സ്കോപ്പ് ലിസ്റ്റ്**: കൃത്യമായ ഡൊമെയ്നുകൾ, IP ശ്രേണികൾ, അക്കൗണ്ടുകൾ, അനുവദിച്ച ടെസ്റ്റ് തരങ്ങൾ.
- **സ്കോപ്പിന് പുറത്ത്**: മൂന്നാം കക്ഷി സർവീസുകൾ, പ്രൊഡക്ഷൻ ഡാറ്റ, DoS, സോഷ്യൽ എൻജിനീയറിംഗ്.
- **ബന്ധപ്പെടാനുള്ള വഴി**, ഗുരുതരമായത് കണ്ടെത്തിയാൽ.
- **ഡാറ്റ കൈകാര്യം ചെയ്യാനുള്ള നിയമങ്ങൾ**: എന്ത് സൂക്ഷിക്കാം, എപ്പോൾ ഇല്ലാതാക്കണം.

## സുരക്ഷിത പഠന വഴി

ഇതിനായി നിർമ്മിച്ച സിസ്റ്റങ്ങളിൽ പരിശീലിക്കുക: ഈ ആപ്പിന്റെ ലാബുകളും CTF-ഉം, OWASP Juice Shop, DVWA, PortSwigger Web Security Academy, TryHackMe, Hack The Box.

## യഥാർത്ഥ ദുർബലത കണ്ടെത്തിയാൽ

പരിശോധന നിർത്തുക. ഡാറ്റ ഡൗൺലോഡ് ചെയ്യരുത്. വെണ്ടറുടെ സുരക്ഷാ കോൺടാക്റ്റ് വഴി റിപ്പോർട്ട് ചെയ്യുക. പുനർനിർമ്മാണ ഘട്ടങ്ങൾ, ആഘാതം, നിർദ്ദേശിച്ച പരിഹാരം എന്നിവ നൽകുക.`,
            exerciseEn: 'Write a one-page rules-of-engagement template for testing your own home lab: scope, allowed tests, prohibited actions, contacts and data deletion date.',
            exerciseMl: 'നിങ്ങളുടെ ഹോം ലാബ് പരിശോധിക്കാനുള്ള ഒരു പേജ് rules-of-engagement ടെംപ്ലേറ്റ് എഴുതുക: സ്കോപ്പ്, അനുവദിച്ച ടെസ്റ്റുകൾ, വിലക്കുള്ള പ്രവർത്തനങ്ങൾ, കോൺടാക്റ്റുകൾ, ഡാറ്റ ഇല്ലാതാക്കുന്ന തീയതി.',
            revisionEn: '- No written permission = no testing\n- Scope defines targets, methods and data handling\n- Practice only on legal lab environments',
            revisionMl: '- രേഖാമൂലമുള്ള അനുമതി ഇല്ലെങ്കിൽ പരിശോധനയില്ല\n- സ്കോപ്പ് ലക്ഷ്യങ്ങളും രീതികളും ഡാറ്റ കൈകാര്യവും നിർവചിക്കുന്നു\n- നിയമപരമായ ലാബുകളിൽ മാത്രം പരിശീലിക്കുക',
            minutes: 15,
          },
        ],
      },
    ],
    quiz: {
      titleEn: 'Foundations assessment',
      titleMl: 'അടിസ്ഥാന മൂല്യനിർണ്ണയം',
      passScore: 70,
      questions: [
        {
          promptEn: 'A backup becomes unreadable because of a disk failure. Which CIA property is affected?',
          promptMl: 'ഡിസ്ക് തകരാർ മൂലം ബാക്കപ്പ് വായിക്കാനാവുന്നില്ല. ഏത് CIA ഗുണത്തെയാണ് ബാധിക്കുന്നത്?',
          optionsEn: ['Confidentiality', 'Availability', 'Integrity', 'None of them'],
          optionsMl: ['രഹസ്യത', 'ലഭ്യത', 'സമഗ്രത', 'ഒന്നുമല്ല'],
          correctIndex: 1,
          explanationEn: 'Legitimate users cannot reach the data, so availability is affected.',
          explanationMl: 'അനുമതിയുള്ള ഉപയോക്താക്കൾക്ക് ഡാറ്റ ലഭ്യമല്ല, അതിനാൽ ലഭ്യത ബാധിക്കുന്നു.',
        },
        {
          promptEn: 'Which factor most reduces risk without new tools?',
          promptMl: 'പുതിയ ടൂളുകളില്ലാതെ റിസ്ക് ഏറ്റവും കുറയ്ക്കുന്നത് എന്ത്?',
          optionsEn: ['Buying a bigger firewall', 'Removing an unused internet-facing service', 'Hiring an auditor', 'Changing the logo'],
          optionsMl: ['വലിയ ഫയർവാൾ വാങ്ങുക', 'ഉപയോഗിക്കാത്ത ഇന്റർനെറ്റ് സർവീസ് നീക്കുക', 'ഓഡിറ്റർ നിയമിക്കുക', 'ലോഗോ മാറ്റുക'],
          correctIndex: 1,
          explanationEn: 'A service that does not exist cannot be exploited.',
          explanationMl: 'നിലവിലില്ലാത്ത സർവീസിനെ ചൂഷണം ചെയ്യാനാവില്ല.',
        },
        {
          promptEn: 'Which MFA method is most resistant to phishing?',
          promptMl: 'ഏത് MFA രീതിയാണ് ഫിഷിംഗിനെ ഏറ്റവും പ്രതിരോധിക്കുന്നത്?',
          optionsEn: ['SMS code', 'Email code', 'FIDO2 passkey', 'Security question'],
          optionsMl: ['SMS കോഡ്', 'ഇമെയിൽ കോഡ്', 'FIDO2 പാസ്കീ', 'സുരക്ഷാ ചോദ്യം'],
          correctIndex: 2,
          explanationEn: 'Passkeys are bound to the real domain and cannot be replayed on a fake site.',
          explanationMl: 'പാസ്കീകൾ യഥാർത്ഥ ഡൊമെയ്നുമായി ബന്ധിതമാണ്, വ്യാജ സൈറ്റിൽ പുനരുപയോഗിക്കാനാവില്ല.',
        },
        {
          promptEn: 'What does the "1" in the 3-2-1 backup rule mean?',
          promptMl: '3-2-1 ബാക്കപ്പ് നിയമത്തിലെ "1" എന്താണ് അർത്ഥമാക്കുന്നത്?',
          optionsEn: ['One backup per day', 'One off-site or offline copy', 'One administrator', 'One encryption key'],
          optionsMl: ['ദിവസം ഒരു ബാക്കപ്പ്', 'ഒരു ഓഫ്‌സൈറ്റ്/ഓഫ്‌ലൈൻ പകർപ്പ്', 'ഒരു അഡ്മിൻ', 'ഒരു എൻക്രിപ്ഷൻ കീ'],
          correctIndex: 1,
          explanationEn: 'At least one copy must be separated so ransomware cannot reach it.',
          explanationMl: 'റാൻസംവെയർ എത്താത്ത വിധം ഒരു പകർപ്പ് വേർതിരിച്ചിരിക്കണം.',
        },
        {
          promptEn: 'You find a vulnerability in a public website. What is the correct first action?',
          promptMl: 'ഒരു പൊതു വെബ്സൈറ്റിൽ ദുർബലത കണ്ടെത്തി. ശരിയായ ആദ്യ നടപടി എന്ത്?',
          optionsEn: ['Exploit it to confirm impact', 'Stop testing and report through the vendor contact', 'Post it publicly', 'Share the data with friends'],
          optionsMl: ['ആഘാതം ഉറപ്പാക്കാൻ ചൂഷണം ചെയ്യുക', 'പരിശോധന നിർത്തി വെണ്ടർ കോൺടാക്റ്റിൽ റിപ്പോർട്ട് ചെയ്യുക', 'പൊതുവായി പോസ്റ്റ് ചെയ്യുക', 'ഡാറ്റ സുഹൃത്തുക്കളുമായി പങ്കിടുക'],
          correctIndex: 1,
          explanationEn: 'Stop, avoid accessing data, and use coordinated disclosure.',
          explanationMl: 'നിർത്തുക, ഡാറ്റ ആക്സസ് ചെയ്യരുത്, കോർഡിനേറ്റഡ് ഡിസ്ക്ലോഷർ ഉപയോഗിക്കുക.',
        },
      ],
    },
  },
  {
    slug: 'linux-termux',
    level: 'beginner',
    titleEn: 'Linux & Termux Essentials',
    titleMl: 'Linux & Termux അടിസ്ഥാനങ്ങൾ',
    summaryEn: 'Work confidently in a Linux shell on a laptop or an Android phone.',
    summaryMl: 'ലാപ്‌ടോപ്പിലോ Android ഫോണിലോ Linux ഷെല്ലിൽ ആത്മവിശ്വാസത്തോടെ പ്രവർത്തിക്കുക.',
    icon: 'terminal',
    orderIndex: 2,
    modules: [
      {
        titleEn: 'Shell fundamentals',
        titleMl: 'ഷെൽ അടിസ്ഥാനങ്ങൾ',
        summaryEn: 'Files, permissions and processes.',
        summaryMl: 'ഫയലുകൾ, അനുമതികൾ, പ്രോസസുകൾ.',
        lessons: [
          {
            slug: 'filesystem',
            titleEn: 'Filesystem and navigation',
            titleMl: 'ഫയൽ സിസ്റ്റവും നാവിഗേഷനും',
            objectivesEn: '- Move around the filesystem with confidence\n- Read absolute and relative paths\n- Use ls, cd, pwd, mkdir, cp, mv and rm safely',
            objectivesMl: '- ഫയൽ സിസ്റ്റത്തിൽ ആത്മവിശ്വാസത്തോടെ നീങ്ങുക\n- അബ്സല്യൂട്ട്, റിലേറ്റീവ് പാതകൾ വായിക്കുക\n- ls, cd, pwd, mkdir, cp, mv, rm സുരക്ഷിതമായി ഉപയോഗിക്കുക',
            contentEn: `## Everything is a path

Linux organises files in one tree starting at \`/\`. Your home directory is \`/home/USER\` on desktop Linux and \`/data/data/com.termux/files/home\` in Termux, abbreviated as \`~\`.

\`\`\`bash
pwd                 # where am I?
ls -la              # what is here, including hidden files?
cd ~/projects       # change directory
mkdir -p lab/notes  # create nested folders
\`\`\`

Absolute paths start with \`/\`; relative paths depend on your current directory. \`..\` means parent, \`.\` means here.

## Copy, move, delete

\`\`\`bash
cp report.txt backup-report.txt
mv draft.md docs/draft.md
rm -i old-file.txt      # ask before deleting
\`\`\`

\`rm\` has no trash can. Prefer \`rm -i\` while learning, and never run \`rm -rf\` on a path you have not printed with \`pwd\` and \`ls\` first. Tab completion is your friend: it prevents typos that delete the wrong thing.`,
            contentMl: `## എല്ലാം ഒരു പാതയാണ്

Linux എല്ലാ ഫയലുകളും \`/\`-ൽ തുടങ്ങുന്ന ഒരു വൃക്ഷത്തിൽ ക്രമീകരിക്കുന്നു. ഡെസ്ക്ടോപ്പ് Linux-ൽ ഹോം \`/home/USER\`, Termux-ൽ \`/data/data/com.termux/files/home\` — ചുരുക്കത്തിൽ \`~\`.

\`\`\`bash
pwd                 # ഞാൻ എവിടെ?
ls -la              # മറഞ്ഞ ഫയലുകൾ ഉൾപ്പെടെ എന്തെല്ലാം?
cd ~/projects       # ഡയറക്ടറി മാറ്റുക
mkdir -p lab/notes  # നെസ്റ്റഡ് ഫോൾഡറുകൾ
\`\`\`

അബ്സല്യൂട്ട് പാത \`/\`-ൽ തുടങ്ങുന്നു; റിലേറ്റീവ് പാത നിലവിലെ ഡയറക്ടറിയെ ആശ്രയിക്കുന്നു. \`..\` മാതാവ്, \`.\` ഇവിടെ.

## പകർത്തുക, നീക്കുക, ഇല്ലാതാക്കുക

\`\`\`bash
cp report.txt backup-report.txt
mv draft.md docs/draft.md
rm -i old-file.txt      # ഇല്ലാതാക്കുന്നതിന് മുമ്പ് ചോദിക്കും
\`\`\`

\`rm\`-ന് ട്രാഷ് കാനില്ല. പഠിക്കുമ്പോൾ \`rm -i\` ഉപയോഗിക്കുക, \`pwd\`യും \`ls\`ഉം കൊണ്ട് പരിശോധിക്കാത്ത പാതയിൽ \`rm -rf\` ഒരിക്കലും ഓടിക്കരുത്. Tab കമ്പ്ലീഷൻ ടൈപ്പോ തടയുന്നു.`,
            exerciseEn: 'Create ~/lab, add two files, rename one, copy the other into a subfolder, then delete only one of them using rm -i.',
            exerciseMl: '~/lab സൃഷ്ടിക്കുക, രണ്ട് ഫയലുകൾ ചേർക്കുക, ഒന്ന് പേരുമാറ്റുക, മറ്റൊന്ന് സബ്ഫോൾഡറിലേക്ക് പകർത്തുക, rm -i ഉപയോഗിച്ച് ഒന്ന് മാത്രം ഇല്ലാതാക്കുക.',
            revisionEn: '- One tree rooted at /\n- ~ is your home directory\n- rm has no undo; verify paths first',
            revisionMl: '- /-ൽ തുടങ്ങുന്ന ഒരു വൃക്ഷം\n- ~ നിങ്ങളുടെ ഹോം ഡയറക്ടറി\n- rm-ന് അൺഡു ഇല്ല; പാത ആദ്യം പരിശോധിക്കുക',
            minutes: 14,
          },
          {
            slug: 'permissions',
            titleEn: 'Permissions and ownership',
            titleMl: 'അനുമതികളും ഉടമസ്ഥതയും',
            objectivesEn: '- Read rwx permissions\n- Convert between symbolic and numeric modes\n- Fix a "permission denied" safely',
            objectivesMl: '- rwx അനുമതികൾ വായിക്കുക\n- സിംബോളിക്, സംഖ്യാ മോഡുകൾ പരസ്പരം മാറ്റുക\n- "permission denied" സുരക്ഷിതമായി പരിഹരിക്കുക',
            contentEn: `## Reading permissions

\`ls -l\` shows something like \`-rw-r-----\`. The first character is the type (\`-\` file, \`d\` directory). Then three groups of three: owner, group, others. \`r\` = read (4), \`w\` = write (2), \`x\` = execute (1).

\`640\` means owner read+write (4+2), group read (4), others nothing.

\`\`\`bash
chmod 600 ~/.ssh/id_ed25519   # private key: owner only
chmod 755 deploy.sh           # script everyone can run
chmod +x health-check.sh      # add execute for all
\`\`\`

## Directories

For a directory, \`x\` means "can enter/traverse" and \`r\` means "can list". A directory with \`r\` but no \`x\` is nearly useless.

## Fixing permission denied

Check three things in order:

1. **Who owns it?** \`ls -l\` — if root owns your project files, fix ownership with \`sudo chown -R $USER:$USER folder\`.
2. **Do you need to write?** Add only the permission you need.
3. **Never use 777.** It lets every local process modify the file. Prefer group ownership plus 640/750.

For scripts and services, run them as a dedicated low-privilege user instead of root.`,
            contentMl: `## അനുമതികൾ വായിക്കുക

\`ls -l\` \`-rw-r-----\` പോലെ കാണിക്കുന്നു. ആദ്യ അക്ഷരം തരം (\`-\` ഫയൽ, \`d\` ഡയറക്ടറി). പിന്നെ മൂന്ന് ഗ്രൂപ്പുകൾ: ഉടമ, ഗ്രൂപ്പ്, മറ്റുള്ളവർ. \`r\` = വായന (4), \`w\` = എഴുത്ത് (2), \`x\` = എക്സിക്യൂട്ട് (1).

\`640\` എന്നാൽ ഉടമയ്ക്ക് വായന+എഴുത്ത്, ഗ്രൂപ്പിന് വായന, മറ്റുള്ളവർക്ക് ഒന്നുമില്ല.

\`\`\`bash
chmod 600 ~/.ssh/id_ed25519   # സ്വകാര്യ കീ: ഉടമയ്ക്ക് മാത്രം
chmod 755 deploy.sh           # എല്ലാവർക്കും ഓടിക്കാവുന്ന സ്ക്രിപ്റ്റ്
chmod +x health-check.sh      # എക്സിക്യൂട്ട് ചേർക്കുക
\`\`\`

## ഡയറക്ടറികൾ

ഡയറക്ടറിയിൽ \`x\` എന്നാൽ "അകത്തേക്ക് പോകാം", \`r\` എന്നാൽ "ലിസ്റ്റ് ചെയ്യാം". \`r\` ഉണ്ട് \`x\` ഇല്ലാത്ത ഡയറക്ടറി ഉപയോഗശൂന്യമാണ്.

## permission denied പരിഹരിക്കുക

ക്രമത്തിൽ മൂന്ന് കാര്യങ്ങൾ:

1. **ഉടമ ആര്?** \`ls -l\` — പ്രോജക്ട് ഫയലുകൾ root-ന്റെതാണെങ്കിൽ \`sudo chown -R $USER:$USER folder\`.
2. **എഴുത്ത് വേണോ?** ആവശ്യമുള്ള അനുമതി മാത്രം നൽകുക.
3. **777 ഒരിക്കലും ഉപയോഗിക്കരുത്.** എല്ലാ ലോക്കൽ പ്രോസസിനും ഫയൽ മാറ്റാനാകും. ഗ്രൂപ്പ് ഉടമസ്ഥതയും 640/750-ഉം തിരഞ്ഞെടുക്കുക.`,
            exerciseEn: 'Create a script file, run it (it fails), then make it executable with chmod +x and run it again. Note the exact error message before the fix.',
            exerciseMl: 'ഒരു സ്ക്രിപ്റ്റ് ഫയൽ സൃഷ്ടിച്ച് ഓടിക്കുക (പരാജയപ്പെടും), \`chmod +x\` ഉപയോഗിച്ച് എക്സിക്യൂട്ടബിൾ ആക്കി വീണ്ടും ഓടിക്കുക. പരിഹാരത്തിന് മുമ്പുള്ള പിശക് രേഖപ്പെടുത്തുക.',
            revisionEn: '- r=4, w=2, x=1; groups are owner/group/other\n- 600 for secrets, 750 for shared folders\n- chown fixes ownership, chmod fixes mode',
            revisionMl: '- r=4, w=2, x=1; ഗ്രൂപ്പുകൾ ഉടമ/ഗ്രൂപ്പ്/മറ്റുള്ളവർ\n- രഹസ്യങ്ങൾക്ക് 600, പങ്കിട്ട ഫോൾഡറുകൾക്ക് 750\n- ഉടമസ്ഥത chown, മോഡ് chmod',
            minutes: 15,
          },
        ],
      },
      {
        titleEn: 'Termux on Android',
        titleMl: 'Android-ൽ Termux',
        summaryEn: 'A real Linux environment in your pocket, set up correctly.',
        summaryMl: 'നിങ്ങളുടെ കൈയിൽ യഥാർത്ഥ Linux പരിസ്ഥിതി, ശരിയായി ക്രമീകരിക്കാം.',
        lessons: [
          {
            slug: 'termux-setup',
            titleEn: 'Termux installation and setup',
            titleMl: 'Termux ഇൻസ്റ്റാളേഷനും ക്രമീകരണവും',
            objectivesEn: '- Install Termux from the correct source\n- Update packages and grant storage access\n- Explain Android sandbox limits',
            objectivesMl: '- ശരിയായ ഉറവിടത്തിൽ നിന്ന് Termux ഇൻസ്റ്റാൾ ചെയ്യുക\n- പാക്കേജുകൾ അപ്ഡേറ്റ് ചെയ്ത് സ്റ്റോറേജ് ആക്സസ് നൽകുക\n- Android സാൻഡ്ബോക്സ് പരിധികൾ വിശദീകരിക്കുക',
            contentEn: `## Install from F-Droid or GitHub

The Play Store build is deprecated and broken. Install the F-Droid build, or the GitHub release APK. After installing:

\`\`\`bash
pkg update && pkg upgrade -y
termux-setup-storage
pkg install python git nano -y
python --version
\`\`\`

\`termux-setup-storage\` creates \`~/storage/shared\`, which maps to Android shared storage. Without it, writes to \`/storage/emulated/0\` fail with permission denied.

## What Android will not allow

Termux is a normal Android app. It cannot:

- bind to ports below 1024 without root,
- modify system partitions,
- run a kernel module,
- capture other apps' traffic.

That is a security feature, not a bug. Use Termux for learning Python, Git, SSH and shell scripting; use a rooted test device or a virtual machine only for legitimate lab work you own.

## Keep it healthy

Run \`pkg update\` weekly, install only packages you need, and never pipe a random install script from the internet into \`bash\`. Read what a script does first.`,
            contentMl: `## F-Droid അല്ലെങ്കിൽ GitHub-ൽ നിന്ന് ഇൻസ്റ്റാൾ ചെയ്യുക

Play Store പതിപ്പ് ഉപേക്ഷിക്കപ്പെട്ടതും തകർന്നതുമാണ്. F-Droid ബിൽഡോ GitHub റിലീസ് APK-യോ ഇൻസ്റ്റാൾ ചെയ്യുക. ശേഷം:

\`\`\`bash
pkg update && pkg upgrade -y
termux-setup-storage
pkg install python git nano -y
python --version
\`\`\`

\`termux-setup-storage\` \`~/storage/shared\` സൃഷ്ടിക്കുന്നു, അതാണ് Android പങ്കിട്ട സ്റ്റോറേജ്. ഇല്ലാതെ \`/storage/emulated/0\`-ലേക്ക് എഴുതുന്നത് permission denied ആകും.

## Android അനുവദിക്കാത്തത്

Termux ഒരു സാധാരണ Android ആപ്പാണ്. ഇവ സാധ്യമല്ല:

- റൂട്ട് ഇല്ലാതെ 1024-ൽ താഴെയുള്ള പോർട്ടുകളിൽ ബൈൻഡ് ചെയ്യുക,
- സിസ്റ്റം പാർട്ടീഷനുകൾ മാറ്റുക,
- കേർണൽ മൊഡ്യൂൾ ഓടിക്കുക,
- മറ്റ് ആപ്പുകളുടെ ട്രാഫിക് ക്യാപ്ചർ ചെയ്യുക.

ഇത് സുരക്ഷാ സവിശേഷതയാണ്, ന്യൂനതയല്ല. Python, Git, SSH, ഷെൽ സ്ക്രിപ്റ്റിംഗ് പഠിക്കാൻ Termux ഉപയോഗിക്കുക.`,
            exerciseEn: 'Install Termux from F-Droid, update packages, create a Python file that prints your name, and run it. Then explain in one sentence why port 80 binding fails.',
            exerciseMl: 'F-Droid-ൽ നിന്ന് Termux ഇൻസ്റ്റാൾ ചെയ്യുക, പാക്കേജുകൾ അപ്ഡേറ്റ് ചെയ്യുക, നിങ്ങളുടെ പേര് പ്രിന്റ് ചെയ്യുന്ന Python ഫയൽ സൃഷ്ടിച്ച് ഓടിക്കുക. പോർട്ട് 80 ബൈൻഡ് എന്തുകൊണ്ട് പരാജയപ്പെടുന്നു എന്ന് ഒരു വാക്യത്തിൽ എഴുതുക.',
            revisionEn: '- Use F-Droid, not Play Store\n- termux-setup-storage for shared files\n- Unprivileged by design: no low ports, no system writes',
            revisionMl: '- Play Store അല്ല, F-Droid\n- പങ്കിട്ട ഫയലുകൾക്ക് termux-setup-storage\n- സ്വതേ അൺപ്രിവിലേജ്ഡ്: കുറഞ്ഞ പോർട്ടുകളില്ല, സിസ്റ്റം റൈറ്റുകളില്ല',
            minutes: 14,
          },
          {
            slug: 'shell-scripting',
            titleEn: 'Shell scripting that does not break things',
            titleMl: 'കാര്യങ്ങൾ തകർക്കാത്ത ഷെൽ സ്ക്രിപ്റ്റിംഗ്',
            objectivesEn: '- Write a safe bash script with variables and arguments\n- Validate input before acting\n- Use set -euo pipefail',
            objectivesMl: '- വേരിയബിളുകളും ആർഗ്യുമെന്റുകളും ഉപയോഗിച്ച് സുരക്ഷിത bash സ്ക്രിപ്റ്റ് എഴുതുക\n- പ്രവർത്തിക്കുന്നതിന് മുമ്പ് ഇൻപുട്ട് പരിശോധിക്കുക\n- set -euo pipefail ഉപയോഗിക്കുക',
            contentEn: `## A safe template

\`\`\`bash
#!/usr/bin/env bash
set -euo pipefail   # stop on error, undefined variable, failed pipe

TARGET_DIR="\${1:-}"
if [[ -z "$TARGET_DIR" || ! -d "$TARGET_DIR" ]]; then
  echo "Usage: $0 <existing-directory>" >&2
  exit 1
fi

echo "Counting files in $TARGET_DIR"
find "$TARGET_DIR" -maxdepth 1 -type f | wc -l
\`\`\`

\`set -e\` stops at the first failing command; \`-u\` catches typos in variable names; \`-o pipefail\` prevents a failing command from hiding behind a successful \`tail\`.

## Quote everything

Unquoted variables break on spaces and allow argument injection. \`"\$file"\` is almost always correct. Never build a shell command from untrusted input — pass data as arguments instead.

## Review before running

Read any script before executing it, especially ones from the internet. Look for \`curl ... | bash\`, \`rm -rf /\`, \`chmod 777\`, and writes to \`~/.ssh\` or \`~/.bashrc\`. Run unknown scripts in a container or VM, not on your main device.`,
            contentMl: `## സുരക്ഷിത ടെംപ്ലേറ്റ്

\`\`\`bash
#!/usr/bin/env bash
set -euo pipefail   # പിശക്, അനിർവചിത വേരിയബിൾ, പരാജയപ്പെട്ട പൈപ്പ് എന്നിവയിൽ നിർത്തുക

TARGET_DIR="\${1:-}"
if [[ -z "$TARGET_DIR" || ! -d "$TARGET_DIR" ]]; then
  echo "Usage: $0 <existing-directory>" >&2
  exit 1
fi
\`\`\`

\`set -e\` ആദ്യ പരാജയത്തിൽ നിർത്തുന്നു; \`-u\` വേരിയബിൾ പേരിലെ ടൈപ്പോ പിടിക്കുന്നു; \`-o pipefail\` പരാജയപ്പെട്ട കമാൻഡ് \`tail\`-ന് പിന്നിൽ ഒളിക്കുന്നത് തടയുന്നു.

## എല്ലാം ക്വോട്ട് ചെയ്യുക

ക്വോട്ട് ചെയ്യാത്ത വേരിയബിളുകൾ സ്പേസിൽ തകരും, ആർഗ്യുമെന്റ് ഇൻജക്ഷൻ അനുവദിക്കും. \`"\$file"\` ഏകദേശം എപ്പോഴും ശരിയാണ്. വിശ്വസനീയമല്ലാത്ത ഇൻപുട്ടിൽ നിന്ന് ഷെൽ കമാൻഡ് നിർമ്മിക്കരുത്.

## ഓടിക്കുന്നതിന് മുമ്പ് പരിശോധിക്കുക

ഇന്റർനെറ്റിൽ നിന്നുള്ള സ്ക്രിപ്റ്റുകൾ പ്രത്യേകിച്ച് വായിക്കുക. \`curl ... | bash\`, \`rm -rf /\`, \`chmod 777\`, \`~/.ssh\`, \`~/.bashrc\` എന്നിവ നോക്കുക. അപരിചിത സ്ക്രിപ്റ്റുകൾ കണ്ടെയ്നറിലോ VM-ലോ ഓടിക്കുക.`,
            exerciseEn: 'Write a script that accepts a directory, counts .log files, and refuses to run if the path is missing. Test both the success and failure path.',
            exerciseMl: 'ഒരു ഡയറക്ടറി സ്വീകരിച്ച് .log ഫയലുകൾ എണ്ണുന്ന സ്ക്രിപ്റ്റ് എഴുതുക, പാത ഇല്ലെങ്കിൽ ഓടിക്കില്ല. വിജയവും പരാജയവും രണ്ടും പരീക്ഷിക്കുക.',
            revisionEn: '- set -euo pipefail in every script\n- Quote variables; validate arguments first\n- Read scripts before running them',
            revisionMl: '- എല്ലാ സ്ക്രിപ്റ്റിലും set -euo pipefail\n- വേരിയബിളുകൾ ക്വോട്ട് ചെയ്യുക; ആർഗ്യുമെന്റുകൾ ആദ്യം പരിശോധിക്കുക\n- ഓടിക്കുന്നതിന് മുമ്പ് സ്ക്രിപ്റ്റ് വായിക്കുക',
            minutes: 16,
          },
        ],
      },
    ],
    quiz: {
      titleEn: 'Linux & Termux assessment',
      titleMl: 'Linux & Termux മൂല്യനിർണ്ണയം',
      passScore: 70,
      questions: [
        {
          promptEn: 'What does chmod 640 allow?',
          promptMl: 'chmod 640 എന്ത് അനുവദിക്കുന്നു?',
          optionsEn: ['Everyone can read and write', 'Owner read/write, group read, others none', 'Owner execute only', 'Group write only'],
          optionsMl: ['എല്ലാവർക്കും വായന/എഴുത്ത്', 'ഉടമ വായന/എഴുത്ത്, ഗ്രൂപ്പ് വായന, മറ്റുള്ളവർ ഒന്നുമില്ല', 'ഉടമയ്ക്ക് എക്സിക്യൂട്ട് മാത്രം', 'ഗ്രൂപ്പിന് എഴുത്ത് മാത്രം'],
          correctIndex: 1,
          explanationEn: '6=rw for owner, 4=r for group, 0=none for others.',
          explanationMl: '6=ഉടമയ്ക്ക് rw, 4=ഗ്രൂപ്പിന് r, 0=മറ്റുള്ളവർക്ക് ഒന്നുമില്ല.',
        },
        {
          promptEn: 'Which command grants Termux access to shared Android storage?',
          promptMl: 'Termux-ന് Android പങ്കിട്ട സ്റ്റോറേജ് ആക്സസ് നൽകുന്ന കമാൻഡ്?',
          optionsEn: ['pkg install storage', 'termux-setup-storage', 'chmod 777 /storage', 'sudo mount storage'],
          optionsMl: ['pkg install storage', 'termux-setup-storage', 'chmod 777 /storage', 'sudo mount storage'],
          correctIndex: 1,
          explanationEn: 'termux-setup-storage creates the ~/storage symlinks after the Android permission dialog.',
          explanationMl: 'Android അനുമതി ഡയലോഗിന് ശേഷം termux-setup-storage ~/storage സിംലിങ്കുകൾ സൃഷ്ടിക്കുന്നു.',
        },
        {
          promptEn: 'What does set -u do in a bash script?',
          promptMl: 'bash സ്ക്രിപ്റ്റിൽ set -u എന്ത് ചെയ്യുന്നു?',
          optionsEn: ['Upgrades packages', 'Exits on undefined variables', 'Enables sudo', 'Prints the user'],
          optionsMl: ['പാക്കേജുകൾ അപ്ഗ്രേഡ് ചെയ്യുന്നു', 'അനിർവചിത വേരിയബിളിൽ പുറത്തുകടക്കുന്നു', 'sudo ഓണാക്കുന്നു', 'ഉപയോക്താവിനെ പ്രിന്റ് ചെയ്യുന്നു'],
          correctIndex: 1,
          explanationEn: 'It prevents silent empty-variable bugs.',
          explanationMl: 'ശൂന്യ വേരിയബിൾ മൂലമുള്ള നിശ്ശബ്ദ പിശകുകൾ തടയുന്നു.',
        },
        {
          promptEn: 'Why should you avoid chmod 777?',
          promptMl: 'chmod 777 എന്തുകൊണ്ട് ഒഴിവാക്കണം?',
          optionsEn: ['It is slow', 'Every local user and process can modify the file', 'It deletes the file', 'It breaks Git'],
          optionsMl: ['മന്ദഗതിയാണ്', 'എല്ലാ ലോക്കൽ ഉപയോക്താക്കൾക്കും പ്രോസസുകൾക്കും ഫയൽ മാറ്റാം', 'ഫയൽ ഇല്ലാതാക്കുന്നു', 'Git തകരുന്നു'],
          correctIndex: 1,
          explanationEn: '777 removes the protection permissions provide.',
          explanationMl: '777 അനുമതികൾ നൽകുന്ന സംരക്ഷണം നീക്കുന്നു.',
        },
        {
          promptEn: 'A downloaded install script starts with curl http://x | bash. What should you do?',
          promptMl: 'ഡൗൺലോഡ് ചെയ്ത ഇൻസ്റ്റാൾ സ്ക്രിപ്റ്റ് curl http://x | bash എന്ന് തുടങ്ങുന്നു. എന്ത് ചെയ്യണം?',
          optionsEn: ['Run it as root', 'Read it first or run it in a container', 'Ignore it', 'Run it twice'],
          optionsMl: ['root ആയി ഓടിക്കുക', 'ആദ്യം വായിക്കുക അല്ലെങ്കിൽ കണ്ടെയ്നറിൽ ഓടിക്കുക', 'അവഗണിക്കുക', 'രണ്ടുതവണ ഓടിക്കുക'],
          correctIndex: 1,
          explanationEn: 'Piping remote content into a shell executes unreviewed code with your privileges.',
          explanationMl: 'റിമോട്ട് ഉള്ളടക്കം ഷെല്ലിലേക്ക് പൈപ്പ് ചെയ്യുന്നത് പരിശോധിക്കാത്ത കോഡ് നിങ്ങളുടെ അനുമതിയിൽ ഓടിക്കുന്നു.',
        },
      ],
    },
  },
  {
    slug: 'networking',
    level: 'beginner',
    titleEn: 'Networking for Security',
    titleMl: 'സുരക്ഷയ്ക്കായുള്ള നെറ്റ്‌വർക്കിംഗ്',
    summaryEn: 'Addresses, ports, protocols and how packets really travel.',
    summaryMl: 'വിലാസങ്ങൾ, പോർട്ടുകൾ, പ്രോട്ടോക്കോളുകൾ, പാക്കറ്റുകൾ എങ്ങനെ സഞ്ചരിക്കുന്നു.',
    icon: 'network',
    orderIndex: 3,
    modules: [
      {
        titleEn: 'Addressing',
        titleMl: 'അഡ്രസ്സിംഗ്',
        summaryEn: 'IPv4, IPv6, private ranges and subnetting.',
        summaryMl: 'IPv4, IPv6, സ്വകാര്യ ശ്രേണികൾ, സബ്നെറ്റിംഗ്.',
        lessons: [
          {
            slug: 'ipv4-basics',
            titleEn: 'IPv4, private and public addresses',
            titleMl: 'IPv4, സ്വകാര്യ-പൊതു വിലാസങ്ങൾ',
            objectivesEn: '- Convert between binary and dotted-decimal\n- Identify private and public ranges\n- Explain NAT in one paragraph',
            objectivesMl: '- ബൈനറിയും ഡോട്ടഡ് ഡെസിമലും തമ്മിൽ മാറ്റുക\n- സ്വകാര്യ, പൊതു ശ്രേണികൾ തിരിച്ചറിയുക\n- NAT ഒരു ഖണ്ഡികയിൽ വിശദീകരിക്കുക',
            contentEn: `## 32 bits, four octets

An IPv4 address is 32 bits written as four numbers 0-255: \`192.168.1.24\`. Each octet is 8 bits, so \`192\` = \`11000000\`.

Private ranges (RFC 1918) are not routable on the internet:

- \`10.0.0.0/8\`
- \`172.16.0.0/12\`
- \`192.168.0.0/16\`
- \`127.0.0.0/8\` is loopback, \`169.254.0.0/16\` is link-local.

## NAT

Your router holds one public address and many private ones. When your phone sends a packet, NAT rewrites the source to the public address and remembers the mapping in a table, so replies find their way back. NAT conserves IPv4 space but is not a security control by itself — it only makes unsolicited inbound connections harder.

## IPv6 in one line

IPv6 uses 128-bit addresses written in hex with colons, e.g. \`2001:db8::1\`. There is no NAT requirement, so firewalls matter more, not less.

## Why this matters

If you cannot tell whether an address is private, you cannot judge whether a scan stayed inside your own network — a common cause of accidental illegal testing.`,
            contentMl: `## 32 ബിറ്റ്, നാല് ഒക്ടറ്റുകൾ

IPv4 വിലാസം 32 ബിറ്റാണ്, 0-255 വരെയുള്ള നാല് സംഖ്യകളായി എഴുതുന്നു: \`192.168.1.24\`. ഓരോ ഒക്ടറ്റും 8 ബിറ്റ്, \`192\` = \`11000000\`.

സ്വകാര്യ ശ്രേണികൾ (RFC 1918) ഇന്റർനെറ്റിൽ റൂട്ട് ചെയ്യില്ല:

- \`10.0.0.0/8\`
- \`172.16.0.0/12\`
- \`192.168.0.0/16\`
- \`127.0.0.0/8\` ലൂപ്പ്ബാക്ക്, \`169.254.0.0/16\` ലിങ്ക്-ലോക്കൽ.

## NAT

റൗട്ടറിന് ഒരു പൊതു വിലാസവും നിരവധി സ്വകാര്യ വിലാസങ്ങളും ഉണ്ട്. ഫോൺ പാക്കറ്റ് അയക്കുമ്പോൾ NAT ഉറവിടം പൊതു വിലാസമാക്കി മാറ്റി മാപ്പിംഗ് ടേബിളിൽ സൂക്ഷിക്കുന്നു, മറുപടി തിരികെ എത്തുന്നു. NAT IPv4 സ്ഥലം സംരക്ഷിക്കുന്നു, പക്ഷേ അത് സുരക്ഷാ നിയന്ത്രണമല്ല.

## IPv6 ഒരു വരിയിൽ

IPv6 128-ബിറ്റ് വിലാസങ്ങൾ ഹെക്സിൽ കോളണുകളോടെ എഴുതുന്നു, ഉദാ: \`2001:db8::1\`. NAT നിർബന്ധമല്ല, അതിനാൽ ഫയർവാളുകൾ കൂടുതൽ പ്രധാനമാണ്.

## ഇത് എന്തുകൊണ്ട് പ്രധാനം

ഒരു വിലാസം സ്വകാര്യമാണോ എന്ന് തിരിച്ചറിയാനാകില്ലെങ്കിൽ, സ്കാൻ നിങ്ങളുടെ നെറ്റ്‌വർക്കിനുള്ളിൽ നിന്നോ എന്ന് വിലയിരുത്താനാവില്ല — അബദ്ധത്തിൽ നിയമലംഘനം ഉണ്ടാകുന്നതിന്റെ സാധാരണ കാരണം.`,
            exerciseEn: 'Classify these as private or public: 10.4.5.6, 8.8.8.8, 172.20.1.1, 192.169.1.1, 172.32.0.1. Explain each answer.',
            exerciseMl: 'ഇവ സ്വകാര്യമോ പൊതുവോ എന്ന് തരംതിരിക്കുക: 10.4.5.6, 8.8.8.8, 172.20.1.1, 192.169.1.1, 172.32.0.1. ഓരോന്നിനും കാരണം എഴുതുക.',
            revisionEn: '- Private: 10/8, 172.16/12, 192.168/16\n- NAT translates addresses, not a firewall\n- IPv6 is 128-bit; firewalling matters more',
            revisionMl: '- സ്വകാര്യം: 10/8, 172.16/12, 192.168/16\n- NAT വിലാസം മാറ്റുന്നു, ഫയർവാൾ അല്ല\n- IPv6 128-ബിറ്റ്; ഫയർവാൾ കൂടുതൽ പ്രധാനം',
            minutes: 14,
          },
          {
            slug: 'subnetting',
            titleEn: 'Subnetting and CIDR',
            titleMl: 'സബ്നെറ്റിംഗും CIDR-ഉം',
            objectivesEn: '- Read /24, /25 and /30 notation\n- Calculate network, broadcast and usable hosts\n- Split a /24 into smaller subnets',
            objectivesMl: '- /24, /25, /30 നൊട്ടേഷൻ വായിക്കുക\n- നെറ്റ്‌വർക്ക്, ബ്രോഡ്കാസ്റ്റ്, ഉപയോഗയോഗ്യ ഹോസ്റ്റുകൾ കണക്കാക്കുക\n- ഒരു /24 ചെറിയ സബ്നെറ്റുകളായി വിഭജിക്കുക',
            contentEn: `## CIDR in practice

The number after the slash is how many bits identify the network. \`192.168.1.0/24\` means 24 network bits and 8 host bits: 2^8 = 256 addresses, minus network and broadcast = **254 usable hosts**.

| Prefix | Mask | Usable hosts |
|---|---|---|
| /24 | 255.255.255.0 | 254 |
| /25 | 255.255.255.128 | 126 |
| /26 | 255.255.255.192 | 62 |
| /30 | 255.255.255.252 | 2 |

## Worked example

Split \`192.168.1.0/24\` into four /26 subnets:

1. \`192.168.1.0/26\` — hosts .1-.62, broadcast .63
2. \`192.168.1.64/26\` — hosts .65-.126, broadcast .127
3. \`192.168.1.128/26\` — hosts .129-.190, broadcast .191
4. \`192.168.1.192/26\` — hosts .193-.254, broadcast .255

## Why it matters for security

Segmenting a network limits lateral movement: a compromised laptop in the guest VLAN should not reach the database VLAN. Subnetting is the foundation of that segmentation, and /30 links are common on router-to-router connections where only two addresses are needed.

Use the Toolkit's subnet calculator to check your arithmetic, then verify with the lab simulator.`,
            contentMl: `## CIDR പ്രായോഗികമായി

സ്ലാഷിന് ശേഷമുള്ള സംഖ്യ എത്ര ബിറ്റ് നെറ്റ്‌വർക്കിനെ സൂചിപ്പിക്കുന്നു എന്നാണ്. \`192.168.1.0/24\` എന്നാൽ 24 നെറ്റ്‌വർക്ക് ബിറ്റുകൾ, 8 ഹോസ്റ്റ് ബിറ്റുകൾ: 2^8 = 256 വിലാസങ്ങൾ, നെറ്റ്‌വർക്കും ബ്രോഡ്കാസ്റ്റും കഴിഞ്ഞ് **254 ഉപയോഗയോഗ്യ ഹോസ്റ്റുകൾ**.

| പ്രിഫിക്സ് | മാസ്ക് | ഹോസ്റ്റുകൾ |
|---|---|---|
| /24 | 255.255.255.0 | 254 |
| /25 | 255.255.255.128 | 126 |
| /26 | 255.255.255.192 | 62 |
| /30 | 255.255.255.252 | 2 |

## ഉദാഹരണം

\`192.168.1.0/24\` നാല് /26 ആയി വിഭജിക്കുക:

1. \`192.168.1.0/26\` — ഹോസ്റ്റുകൾ .1-.62, ബ്രോഡ്കാസ്റ്റ് .63
2. \`192.168.1.64/26\` — .65-.126, ബ്രോഡ്കാസ്റ്റ് .127
3. \`192.168.1.128/26\` — .129-.190, ബ്രോഡ്കാസ്റ്റ് .191
4. \`192.168.1.192/26\` — .193-.254, ബ്രോഡ്കാസ്റ്റ് .255

## സുരക്ഷയിൽ എന്തുകൊണ്ട്

നെറ്റ്‌വർക്ക് സെഗ്മെന്റേഷൻ ലാറ്ററൽ മൂവ്‌മെന്റ് പരിമിതപ്പെടുത്തുന്നു: ഗസ്റ്റ് VLAN-ലെ ബാധിത ലാപ്‌ടോപ്പ് ഡാറ്റാബേസ് VLAN-ൽ എത്തരുത്. സബ്നെറ്റിംഗ് അതിന്റെ അടിസ്ഥാനമാണ്.`,
            exerciseEn: 'Split 10.0.0.0/24 into two /25 subnets and list network, first host, last host and broadcast for each. Verify with the Toolkit calculator.',
            exerciseMl: '10.0.0.0/24 രണ്ട് /25 ആയി വിഭജിച്ച് ഓരോന്നിന്റെയും നെറ്റ്‌വർക്ക്, ആദ്യ ഹോസ്റ്റ്, അവസാന ഹോസ്റ്റ്, ബ്രോഡ്കാസ്റ്റ് എന്നിവ എഴുതുക. ടൂൾകിറ്റ് കാൽക്കുലേറ്റർ ഉപയോഗിച്ച് പരിശോധിക്കുക.',
            revisionEn: '- Usable hosts = 2^(32-prefix) - 2\n- Each subnet has its own network and broadcast\n- Segment to limit lateral movement',
            revisionMl: '- ഉപയോഗയോഗ്യ ഹോസ്റ്റുകൾ = 2^(32-prefix) - 2\n- ഓരോ സബ്നെറ്റിനും നെറ്റ്‌വർക്കും ബ്രോഡ്കാസ്റ്റും\n- ലാറ്ററൽ മൂവ്‌മെന്റ് പരിമിതപ്പെടുത്താൻ സെഗ്മെന്റേഷൻ',
            minutes: 18,
          },
        ],
      },
      {
        titleEn: 'Protocols and services',
        titleMl: 'പ്രോട്ടോക്കോളുകളും സർവീസുകളും',
        summaryEn: 'TCP, UDP, DNS, DHCP and ARP in practice.',
        summaryMl: 'TCP, UDP, DNS, DHCP, ARP എന്നിവ പ്രായോഗികമായി.',
        lessons: [
          {
            slug: 'tcp-udp-ports',
            titleEn: 'TCP, UDP and ports',
            titleMl: 'TCP, UDP, പോർട്ടുകൾ',
            objectivesEn: '- Compare TCP and UDP\n- Explain the three-way handshake\n- Map common ports to services',
            objectivesMl: '- TCP, UDP താരതമ്യം ചെയ്യുക\n- ത്രീ-വേ ഹാൻഡ്ഷേക്ക് വിശദീകരിക്കുക\n- സാധാരണ പോർട്ടുകൾ സർവീസുകളുമായി ബന്ധിപ്പിക്കുക',
            contentEn: `## Reliable vs fast

**TCP** guarantees ordered, reliable delivery using sequence numbers and acknowledgements. It starts with a three-way handshake: \`SYN\` → \`SYN-ACK\` → \`ACK\`. If a segment is lost, it is retransmitted. Used by HTTP(S), SSH, SMTP.

**UDP** sends datagrams with no handshake or retransmission. It is faster and is used by DNS, DHCP, VoIP, QUIC and online games. Losing a packet is acceptable; waiting is not.

## Ports you should recognise

| Port | Service | Security note |
|---|---|---|
| 22 | SSH | Key auth only, no root login |
| 25/587 | SMTP | Authenticate, avoid open relay |
| 53 | DNS | Use DoH/DoT where possible |
| 80 | HTTP | Redirect to 443 |
| 443 | HTTPS | TLS 1.2+, HSTS |
| 3306 | MySQL | Never expose to the internet |
| 3389 | RDP | VPN + MFA only |
| 5432 | PostgreSQL | Bind to private network |

## Reading a connection

\`ss -tnp\` shows local/remote address, state and process. \`ESTABLISHED\` means an active session; many \`SYN-SENT\` entries to one host can indicate scanning or a down service.

## Defensive use

Expose only the ports you need, bind databases to localhost or a private network, and log new listening ports. A service you did not know was listening is a common breach entry point.`,
            contentMl: `## വിശ്വസനീയത vs വേഗത

**TCP** സീക്വൻസ് നമ്പറുകളും അക്നോളജ്മെന്റുകളും ഉപയോഗിച്ച് ക്രമവും വിശ്വസനീയതയും ഉറപ്പാക്കുന്നു. ത്രീ-വേ ഹാൻഡ്ഷേക്കിൽ തുടങ്ങുന്നു: \`SYN\` → \`SYN-ACK\` → \`ACK\`. സെഗ്മെന്റ് നഷ്ടമായാൽ വീണ്ടും അയക്കും. HTTP(S), SSH, SMTP ഉപയോഗിക്കുന്നു.

**UDP** ഹാൻഡ്ഷേക്കോ റീട്രാൻസ്മിഷനോ ഇല്ലാതെ ഡാറ്റാഗ്രാമുകൾ അയക്കുന്നു. വേഗത കൂടുതൽ; DNS, DHCP, VoIP, QUIC, ഗെയിമുകൾ ഉപയോഗിക്കുന്നു.

## അറിയേണ്ട പോർട്ടുകൾ

| പോർട്ട് | സർവീസ് | സുരക്ഷാ കുറിപ്പ് |
|---|---|---|
| 22 | SSH | കീ ഓതന്റിക്കേഷൻ മാത്രം, റൂട്ട് ലോഗിൻ വേണ്ട |
| 25/587 | SMTP | ഓതന്റിക്കേഷൻ, ഓപ്പൺ റിലേ ഒഴിവാക്കുക |
| 53 | DNS | കഴിയുമെങ്കിൽ DoH/DoT |
| 80 | HTTP | 443-ലേക്ക് റീഡയറക്ട് |
| 443 | HTTPS | TLS 1.2+, HSTS |
| 3306 | MySQL | ഇന്റർനെറ്റിൽ തുറക്കരുത് |
| 3389 | RDP | VPN + MFA മാത്രം |
| 5432 | PostgreSQL | സ്വകാര്യ നെറ്റ്‌വർക്കിൽ മാത്രം |

## കണക്ഷൻ വായിക്കുക

\`ss -tnp\` ലോക്കൽ/റിമോട്ട് വിലാസം, അവസ്ഥ, പ്രോസസ് കാണിക്കുന്നു. \`ESTABLISHED\` സജീവ സെഷൻ; ഒരു ഹോസ്റ്റിലേക്ക് ധാരാളം \`SYN-SENT\` സ്കാനിംഗിനെ സൂചിപ്പിക്കാം.`,
            exerciseEn: 'Run ss -tlnp on your machine, list every listening port, and write down which service owns each one. Close or explain any you cannot justify.',
            exerciseMl: 'നിങ്ങളുടെ മെഷീനിൽ ss -tlnp ഓടിച്ച് എല്ലാ ലിസണിംഗ് പോർട്ടുകളും ലിസ്റ്റ് ചെയ്യുക, ഓരോന്നിനും ഉടമയായ സർവീസ് എഴുതുക. ന്യായീകരിക്കാനാവാത്തത് അടയ്ക്കുക അല്ലെങ്കിൽ വിശദീകരിക്കുക.',
            revisionEn: '- TCP: ordered, reliable, handshake; UDP: fast, no guarantee\n- Expose only required ports\n- Databases belong on private networks',
            revisionMl: '- TCP: ക്രമം, വിശ്വസനീയത, ഹാൻഡ്ഷേക്ക്; UDP: വേഗത, ഉറപ്പില്ല\n- ആവശ്യമുള്ള പോർട്ടുകൾ മാത്രം തുറക്കുക\n- ഡാറ്റാബേസുകൾ സ്വകാര്യ നെറ്റ്‌വർക്കിൽ',
            minutes: 16,
          },
          {
            slug: 'dns-dhcp-arp',
            titleEn: 'DNS, DHCP, ARP and NAT',
            titleMl: 'DNS, DHCP, ARP, NAT',
            objectivesEn: '- Trace a DNS resolution step by step\n- Explain DHCP lease steps\n- Describe how ARP maps IP to MAC',
            objectivesMl: '- DNS റിസോൾവിംഗ് ഘട്ടം ഘട്ടമായി ട്രേസ് ചെയ്യുക\n- DHCP ലീസ് ഘട്ടങ്ങൾ വിശദീകരിക്കുക\n- ARP IP-യെ MAC-ലേക്ക് മാപ്പ് ചെയ്യുന്നത് വിശദീകരിക്കുക',
            contentEn: `## DNS: the internet's phone book

You type \`example.com\`. The resolver checks its cache, then asks a root server, which points to the \`.com\` TLD, which points to the authoritative nameserver, which returns the A record. The result is cached for the record's TTL.

Security concerns:

- **Spoofing / cache poisoning** — use DNSSEC where available.
- **Privacy** — plain DNS exposes every domain you visit; DoH/DoT encrypts it.
- **Typosquatting** — \`micros0ft.com\` is not Microsoft. Check the domain, not the logo.

## DHCP: getting an address

The four-step **DORA** exchange: Discover (client broadcasts), Offer (server proposes), Request (client accepts), Acknowledge (server confirms). Leases expire, so devices renew periodically. A rogue DHCP server can hand out a malicious gateway — a classic LAN attack, which is why switch port security and DHCP snooping exist.

## ARP: IP to MAC on the local link

ARP asks "who has 192.168.1.1?" and the owner replies with its MAC address. ARP has no authentication, so ARP spoofing can redirect local traffic. Dynamic ARP Inspection on managed switches mitigates it.

## Putting it together

Open a browser: DHCP gave you an address, ARP found the gateway's MAC, DNS resolved the name, TCP connected to port 443, and NAT translated your private address. Each step is a place to defend.`,
            contentMl: `## DNS: ഇന്റർനെറ്റിന്റെ ഫോൺ ബുക്ക്

\`example.com\` ടൈപ്പ് ചെയ്യുമ്പോൾ റിസോൾവർ കാഷെ പരിശോധിച്ച് റൂട്ട് സെർവറിനോട് ചോദിക്കുന്നു, അത് \`.com\` TLD-ലേക്ക്, അത് അധികാരമുള്ള നെയിംസർവറിലേക്ക്, അത് A റെക്കോർഡ് തിരികെ നൽകുന്നു. ഫലം TTL വരെ കാഷെ ചെയ്യും.

സുരക്ഷാ ആശങ്കകൾ:

- **സ്പൂഫിംഗ് / കാഷെ പോയിസണിംഗ്** — സാധ്യമെങ്കിൽ DNSSEC.
- **സ്വകാര്യത** — സാധാരണ DNS സന്ദർശിക്കുന്ന എല്ലാ ഡൊമെയ്നുകളും വെളിപ്പെടുത്തുന്നു; DoH/DoT എൻക്രിപ്റ്റ് ചെയ്യുന്നു.
- **ടൈപോസ്ക്വാട്ടിംഗ്** — \`micros0ft.com\` Microsoft അല്ല. ലോഗോയല്ല, ഡൊമെയ്ൻ പരിശോധിക്കുക.

## DHCP: വിലാസം ലഭിക്കുന്നത്

**DORA**: Discover, Offer, Request, Acknowledge. ലീസ് കാലഹരണപ്പെടും, ഉപകരണങ്ങൾ പുതുക്കും. വ്യാജ DHCP സെർവറിന് ദോഷകരമായ ഗേറ്റ്‌വേ നൽകാം — അതിനാലാണ് DHCP സ്നൂപിംഗ് ഉള്ളത്.

## ARP: ലോക്കൽ ലിങ്കിൽ IP-യിൽ നിന്ന് MAC

ARP "192.168.1.1 ആർക്കുണ്ട്?" എന്ന് ചോദിക്കുന്നു, ഉടമ MAC വിലാസം നൽകുന്നു. ARP-യ്ക്ക് ഓതന്റിക്കേഷൻ ഇല്ല, അതിനാൽ ARP സ്പൂഫിംഗ് ലോക്കൽ ട്രാഫിക് തിരിച്ചുവിടാം. മാനേജ്ഡ് സ്വിച്ചുകളിലെ Dynamic ARP Inspection ഇത് കുറയ്ക്കുന്നു.

## ഒരുമിച്ച്

ബ്രൗസർ തുറക്കുമ്പോൾ: DHCP വിലാസം നൽകി, ARP ഗേറ്റ്‌വേ MAC കണ്ടെത്തി, DNS നാമം റിസോൾവ് ചെയ്തു, TCP പോർട്ട് 443-ലേക്ക് കണക്ട് ചെയ്തു, NAT വിലാസം മാറ്റി. ഓരോ ഘട്ടവും പ്രതിരോധിക്കാവുന്ന ഇടമാണ്.`,
            exerciseEn: 'Use the DNS resolution lab in this app, then run dig +trace example.com (if available) and compare the hops with the simulator.',
            exerciseMl: 'ഈ ആപ്പിലെ DNS റിസോൾഷൻ ലാബ് ഉപയോഗിക്കുക, ശേഷം dig +trace example.com (ലഭ്യമെങ്കിൽ) ഓടിച്ച് സിമുലേറ്ററുമായി താരതമ്യം ചെയ്യുക.',
            revisionEn: '- DNS: resolver → root → TLD → authoritative\n- DHCP: DORA, leases expire\n- ARP has no auth; segment and inspect',
            revisionMl: '- DNS: റിസോൾവർ → റൂട്ട് → TLD → അധികാരമുള്ളത്\n- DHCP: DORA, ലീസ് കാലഹരണം\n- ARP-യ്ക്ക് ഓതന്റിക്കേഷൻ ഇല്ല; സെഗ്മെന്റ് ചെയ്യുക',
            minutes: 17,
          },
        ],
      },
      {
        titleEn: 'Wi-Fi and troubleshooting',
        titleMl: 'Wi-Fi-ഉം ട്രബിൾഷൂട്ടിംഗും',
        summaryEn: 'Harden a home network and diagnose real faults.',
        summaryMl: 'ഹോം നെറ്റ്‌വർക്ക് സുരക്ഷിതമാക്കുക, യഥാർത്ഥ തകരാറുകൾ കണ്ടെത്തുക.',
        lessons: [
          {
            slug: 'wifi-hardening',
            titleEn: 'Home Wi-Fi security checklist',
            titleMl: 'ഹോം Wi-Fi സുരക്ഷാ ചെക്ക്ലിസ്റ്റ്',
            objectivesEn: '- Apply a practical Wi-Fi hardening checklist\n- Separate guest and trusted devices\n- Recognise weak configurations',
            objectivesMl: '- പ്രായോഗിക Wi-Fi ഹാർഡനിംഗ് ചെക്ക്ലിസ്റ്റ് പ്രയോഗിക്കുക\n- ഗസ്റ്റ്, വിശ്വസ്ത ഉപകരണങ്ങൾ വേർതിരിക്കുക\n- ദുർബല ക്രമീകരണങ്ങൾ തിരിച്ചറിയുക',
            contentEn: `## Checklist

1. **Router admin password** — change the default, use a long unique passphrase, disable remote/WAN administration.
2. **Firmware** — enable auto-update or check monthly. Router botnets spread through old firmware.
3. **Wi-Fi encryption** — WPA2-AES or WPA3 only. Disable WPS and WEP.
4. **SSID** — any name is fine; hiding it adds no real security.
5. **Guest network** — put IoT devices (cameras, plugs, TVs) on a separate SSID with client isolation.
6. **UPnP** — disable unless a specific app needs it; it lets devices open firewall ports automatically.
7. **DNS** — use a reputable resolver, optionally encrypted.
8. **Inventory** — check the connected-devices list monthly for unknown hardware.

## Recognising problems

- An open network with no password is never acceptable, even in a café.
- WPS PINs can be brute-forced; turn WPS off.
- A router still on firmware from years ago is the most common home compromise.

## Real defensive example

A family adds smart plugs and a camera. They create a guest SSID with client isolation for all IoT devices, keep laptops on the main network, and disable UPnP. When a plug vendor discloses a vulnerability, the blast radius is limited to the isolated guest network.`,
            contentMl: `## ചെക്ക്ലിസ്റ്റ്

1. **റൗട്ടർ അഡ്മിൻ പാസ്‌വേഡ്** — ഡിഫോൾട്ട് മാറ്റുക, നീണ്ട പാസ്ഫ്രേസ്, റിമോട്ട് അഡ്മിൻ ഓഫ് ചെയ്യുക.
2. **ഫേംവെയർ** — ഓട്ടോ അപ്ഡേറ്റ് ഓണാക്കുക അല്ലെങ്കിൽ മാസംതോറും പരിശോധിക്കുക.
3. **Wi-Fi എൻക്രിപ്ഷൻ** — WPA2-AES അല്ലെങ്കിൽ WPA3 മാത്രം. WPS, WEP ഓഫ് ചെയ്യുക.
4. **SSID** — പേര് പ്രധാനമല്ല; മറയ്ക്കുന്നത് യഥാർത്ഥ സുരക്ഷ നൽകുന്നില്ല.
5. **ഗസ്റ്റ് നെറ്റ്‌വർക്ക്** — IoT ഉപകരണങ്ങൾ (ക്യാമറ, പ്ലഗ്, ടിവി) വേർതിരിച്ച SSID-ൽ client isolation-നൊപ്പം.
6. **UPnP** — ആവശ്യമില്ലെങ്കിൽ ഓഫ് ചെയ്യുക.
7. **DNS** — വിശ്വസനീയ റിസോൾവർ, സാധ്യമെങ്കിൽ എൻക്രിപ്റ്റ് ചെയ്തത്.
8. **ഇൻവെന്ററി** — മാസംതോറും കണക്ട് ചെയ്ത ഉപകരണങ്ങൾ പരിശോധിക്കുക.

## പ്രശ്നങ്ങൾ തിരിച്ചറിയുക

- പാസ്‌വേഡ് ഇല്ലാത്ത ഓപ്പൺ നെറ്റ്‌വർക്ക് ഒരിക്കലും അസ്വീകാര്യം.
- WPS PIN ബ്രൂട്ട് ഫോഴ്സ് ചെയ്യാം; WPS ഓഫ് ചെയ്യുക.
- വർഷങ്ങൾ പഴയ ഫേംവെയർ ഉള്ള റൗട്ടറാണ് ഏറ്റവും സാധാരണ ഹോം വീഴ്ച.`,
            exerciseEn: 'Audit your router: firmware date, encryption mode, WPS state, UPnP state, admin password strength and connected device count. Fix one item today.',
            exerciseMl: 'നിങ്ങളുടെ റൗട്ടർ ഓഡിറ്റ് ചെയ്യുക: ഫേംവെയർ തീയതി, എൻക്രിപ്ഷൻ, WPS, UPnP, അഡ്മിൻ പാസ്‌വേഡ് ശക്തി, കണക്ട് ചെയ്ത ഉപകരണങ്ങൾ. ഇന്ന് ഒരു കാര്യം ശരിയാക്കുക.',
            revisionEn: '- WPA2/WPA3, WPS off, UPnP off\n- Separate IoT on an isolated guest network\n- Patch the router like any other computer',
            revisionMl: '- WPA2/WPA3, WPS ഓഫ്, UPnP ഓഫ്\n- IoT ഉപകരണങ്ങൾ വേർതിരിച്ച ഗസ്റ്റ് നെറ്റ്‌വർക്കിൽ\n- റൗട്ടറും മറ്റൊരു കമ്പ്യൂട്ടർ പോലെ പാച്ച് ചെയ്യുക',
            minutes: 13,
          },
          {
            slug: 'troubleshooting-method',
            titleEn: 'A repeatable troubleshooting method',
            titleMl: 'ആവർത്തിക്കാവുന്ന ട്രബിൾഷൂട്ടിംഗ് രീതി',
            objectivesEn: '- Work from layer 1 upward\n- Separate DNS, routing and application faults\n- Document evidence before changing anything',
            objectivesMl: '- ലെയർ 1 മുതൽ മുകളിലേക്ക് പ്രവർത്തിക്കുക\n- DNS, റൂട്ടിംഗ്, ആപ്ലിക്കേഷൻ തകരാറുകൾ വേർതിരിക്കുക\n- മാറ്റങ്ങൾക്ക് മുമ്പ് തെളിവുകൾ രേഖപ്പെടുത്തുക',
            contentEn: `## Change one thing at a time

Troubleshooting fails when you change five settings and cannot tell which one helped. Use this order:

1. **Physical / link** — cable, Wi-Fi association, interface up? \`ip link\`, \`iw dev wlan0 link\`.
2. **Addressing** — do you have a valid IP, mask and gateway? \`ip addr\`, \`ip route\`.
3. **Local reachability** — can you ping the gateway? If not, the problem is local.
4. **Name resolution** — can you resolve a name? \`dig example.com\`. If IP works but names fail, it is DNS.
5. **Remote reachability** — ping a public IP, then \`curl -sI https://example.com\`.
6. **Application** — correct port, TLS, credentials, server logs.

## Evidence first

Record the exact command and output before and after each change. "It works now" is not a diagnosis; "DNS server 192.168.1.1 was unreachable, switching to 1.1.1.1 restored resolution" is.

## Common traps

- \`ping\` failing does not prove the host is down: ICMP is often filtered.
- \`curl\` failing with a certificate error is not a network outage.
- A VPN can override DNS and routes — check \`ip route\` when things break after connecting.`,
            contentMl: `## ഒരു സമയം ഒരു മാറ്റം

അഞ്ച് ക്രമീകരണങ്ങൾ മാറ്റിയാൽ ഏതാണ് സഹായിച്ചതെന്ന് അറിയാനാവില്ല. ഈ ക്രമം ഉപയോഗിക്കുക:

1. **ഫിസിക്കൽ / ലിങ്ക്** — കേബിൾ, Wi-Fi അസോസിയേഷൻ, ഇന്റർഫേസ് അപ്പ്? \`ip link\`, \`iw dev wlan0 link\`.
2. **അഡ്രസ്സിംഗ്** — സാധുവായ IP, മാസ്ക്, ഗേറ്റ്‌വേ? \`ip addr\`, \`ip route\`.
3. **ലോക്കൽ എത്തിച്ചേരൽ** — ഗേറ്റ്‌വേയിലേക്ക് പിംഗ്? ഇല്ലെങ്കിൽ പ്രശ്നം ലോക്കൽ.
4. **നാമ റിസോൾവിംഗ്** — \`dig example.com\`. IP പ്രവർത്തിക്കുന്നു പേര് അല്ലെങ്കിൽ DNS.
5. **റിമോട്ട് എത്തിച്ചേരൽ** — പൊതു IP പിംഗ്, ശേഷം \`curl -sI https://example.com\`.
6. **ആപ്ലിക്കേഷൻ** — പോർട്ട്, TLS, ക്രെഡൻഷ്യലുകൾ, സെർവർ ലോഗുകൾ.

## ആദ്യം തെളിവ്

ഓരോ മാറ്റത്തിനും മുമ്പും ശേഷവും കൃത്യമായ കമാൻഡും ഔട്ട്പുട്ടും രേഖപ്പെടുത്തുക. "ഇപ്പോൾ പ്രവർത്തിക്കുന്നു" രോഗനിർണ്ണയമല്ല.

## സാധാരണ കെണികൾ

- \`ping\` പരാജയം ഹോസ്റ്റ് ഡൗൺ എന്ന് തെളിയിക്കുന്നില്ല: ICMP ഫിൽട്ടർ ചെയ്യപ്പെടാം.
- സർട്ടിഫിക്കറ്റ് പിശക് നെറ്റ്‌വർക്ക് തകരാറല്ല.
- VPN DNS-ഉം റൂട്ടുകളും മാറ്റാം — \`ip route\` പരിശോധിക്കുക.`,
            exerciseEn: 'Break your own lab network on purpose (wrong gateway or wrong DNS), then diagnose it using the six steps and write a five-line incident note.',
            exerciseMl: 'നിങ്ങളുടെ ലാബ് നെറ്റ്‌വർക്ക് ബോധപൂർവം തകർക്കുക (തെറ്റായ ഗേറ്റ്‌വേ അല്ലെങ്കിൽ DNS), ആറ് ഘട്ടങ്ങൾ ഉപയോഗിച്ച് രോഗനിർണ്ണയം ചെയ്ത് അഞ്ച് വരി കുറിപ്പ് എഴുതുക.',
            revisionEn: '- Layer by layer, one change at a time\n- Distinguish DNS from connectivity\n- Record evidence; never guess silently',
            revisionMl: '- ലെയർ തോറും, ഒരു മാറ്റം വീതം\n- DNS-ഉം കണക്ടിവിറ്റിയും വേർതിരിക്കുക\n- തെളിവ് രേഖപ്പെടുത്തുക',
            minutes: 15,
          },
        ],
      },
    ],
    quiz: {
      titleEn: 'Networking assessment',
      titleMl: 'നെറ്റ്‌വർക്കിംഗ് മൂല്യനിർണ്ണയം',
      passScore: 70,
      questions: [
        {
          promptEn: 'How many usable hosts does 192.168.10.0/26 provide?',
          promptMl: '192.168.10.0/26 എത്ര ഉപയോഗയോഗ്യ ഹോസ്റ്റുകൾ നൽകുന്നു?',
          optionsEn: ['62', '64', '30', '126'],
          optionsMl: ['62', '64', '30', '126'],
          correctIndex: 0,
          explanationEn: '2^(32-26) = 64 addresses minus network and broadcast = 62.',
          explanationMl: '2^(32-26) = 64 വിലാസങ്ങൾ, നെറ്റ്‌വർക്കും ബ്രോഡ്കാസ്റ്റും കഴിഞ്ഞ് 62.',
        },
        {
          promptEn: 'Which address is private?',
          promptMl: 'ഏത് വിലാസമാണ് സ്വകാര്യം?',
          optionsEn: ['172.32.5.5', '172.20.5.5', '11.0.0.1', '192.169.1.1'],
          optionsMl: ['172.32.5.5', '172.20.5.5', '11.0.0.1', '192.169.1.1'],
          correctIndex: 1,
          explanationEn: '172.16.0.0/12 covers 172.16-172.31 only.',
          explanationMl: '172.16.0.0/12 172.16-172.31 വരെ മാത്രം.',
        },
        {
          promptEn: 'Which protocol guarantees ordered delivery?',
          promptMl: 'ഏത് പ്രോട്ടോക്കോളാണ് ക്രമം ഉറപ്പാക്കുന്നത്?',
          optionsEn: ['UDP', 'TCP', 'ICMP', 'ARP'],
          optionsMl: ['UDP', 'TCP', 'ICMP', 'ARP'],
          correctIndex: 1,
          explanationEn: 'TCP uses sequence numbers and acknowledgements.',
          explanationMl: 'TCP സീക്വൻസ് നമ്പറുകളും അക്നോളജ്മെന്റുകളും ഉപയോഗിക്കുന്നു.',
        },
        {
          promptEn: 'Names fail but pinging 1.1.1.1 works. What is the most likely fault?',
          promptMl: 'പേരുകൾ പരാജയപ്പെടുന്നു, പക്ഷേ 1.1.1.1 പിംഗ് പ്രവർത്തിക്കുന്നു. ഏറ്റവും സാധ്യതയുള്ള തകരാർ?',
          optionsEn: ['Cable unplugged', 'DNS resolution problem', 'Router powered off', 'Wrong MAC address'],
          optionsMl: ['കേബിൾ വേർപെട്ടു', 'DNS റിസോൾവിംഗ് പ്രശ്നം', 'റൗട്ടർ ഓഫ്', 'തെറ്റായ MAC'],
          correctIndex: 1,
          explanationEn: 'IP connectivity works, so the failure is in name resolution.',
          explanationMl: 'IP കണക്ടിവിറ്റി പ്രവർത്തിക്കുന്നു, അതിനാൽ നാമ റിസോൾവിംഗിലാണ് പ്രശ്നം.',
        },
        {
          promptEn: 'Which Wi-Fi setting should be disabled for security?',
          promptMl: 'സുരക്ഷയ്ക്കായി ഏത് Wi-Fi ക്രമീകരണം ഓഫ് ചെയ്യണം?',
          optionsEn: ['WPA3', 'WPS', 'Client isolation', 'MAC filtering'],
          optionsMl: ['WPA3', 'WPS', 'Client isolation', 'MAC filtering'],
          correctIndex: 1,
          explanationEn: 'WPS PINs can be brute-forced.',
          explanationMl: 'WPS PIN ബ്രൂട്ട് ഫോഴ്സ് ചെയ്യാം.',
        },
      ],
    },
  },
  {
    slug: 'web-security',
    level: 'intermediate',
    titleEn: 'Web Application Security',
    titleMl: 'വെബ് ആപ്ലിക്കേഷൻ സുരക്ഷ',
    summaryEn: 'HTTP, sessions and the OWASP Top 10 with defensive fixes.',
    summaryMl: 'HTTP, സെഷനുകൾ, OWASP Top 10, പ്രതിരോധ പരിഹാരങ്ങൾ.',
    icon: 'globe',
    orderIndex: 4,
    modules: [
      {
        titleEn: 'HTTP and the browser',
        titleMl: 'HTTP-ഉം ബ്രൗസറും',
        summaryEn: 'How requests, cookies and browser protections work.',
        summaryMl: 'അഭ്യർത്ഥനകൾ, കുക്കികൾ, ബ്രൗസർ സംരക്ഷണങ്ങൾ.',
        lessons: [
          {
            slug: 'http-headers',
            titleEn: 'HTTP, TLS and security headers',
            titleMl: 'HTTP, TLS, സുരക്ഷാ ഹെഡറുകൾ',
            objectivesEn: '- Read a request and response\n- Explain HSTS and CSP\n- Verify headers on your own site',
            objectivesMl: '- അഭ്യർത്ഥനയും ഉത്തരവും വായിക്കുക\n- HSTS, CSP വിശദീകരിക്കുക\n- നിങ്ങളുടെ സൈറ്റിൽ ഹെഡറുകൾ പരിശോധിക്കുക',
            contentEn: `## A request is text

\`\`\`http
GET /login HTTP/1.1
Host: example.com
Cookie: session=abc123
\`\`\`

The response carries a status code and headers:

\`\`\`http
HTTP/1.1 200 OK
Content-Type: text/html
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'
\`\`\`

## Headers that matter

- **Strict-Transport-Security** — the browser refuses plain HTTP for this domain, preventing downgrade and cookie theft.
- **Content-Security-Policy** — restricts where scripts, styles and frames can load from. \`default-src 'self'\` blocks inline injected scripts.
- **X-Content-Type-Options: nosniff** — stops MIME confusion attacks.
- **X-Frame-Options / frame-ancestors** — prevents clickjacking.
- **Referrer-Policy** — limits URL leakage to third parties.

## TLS

HTTPS encrypts in transit and authenticates the server. Without it, anyone on the path can read cookies and inject content. TLS 1.2+ with modern ciphers; renew certificates automatically.

## Defensive habit

Add headers at the server or reverse proxy, then verify with \`curl -sI\`. A header you believe is set but is not is worse than one you know is missing.`,
            contentMl: `## അഭ്യർത്ഥന ടെക്സ്റ്റാണ്

\`\`\`http
GET /login HTTP/1.1
Host: example.com
Cookie: session=abc123
\`\`\`

ഉത്തരത്തിൽ സ്റ്റാറ്റസ് കോഡും ഹെഡറുകളും ഉണ്ട്.

## പ്രധാന ഹെഡറുകൾ

- **Strict-Transport-Security** — ഈ ഡൊമെയ്നിൽ സാധാരണ HTTP ബ്രൗസർ നിരസിക്കും.
- **Content-Security-Policy** — സ്ക്രിപ്റ്റുകൾ എവിടെ നിന്ന് ലോഡ് ചെയ്യാം എന്ന് നിയന്ത്രിക്കുന്നു. \`default-src 'self'\` ഇൻലൈൻ ഇൻജക്ട് സ്ക്രിപ്റ്റ് തടയുന്നു.
- **X-Content-Type-Options: nosniff** — MIME കൺഫ്യൂഷൻ ആക്രമണങ്ങൾ തടയുന്നു.
- **X-Frame-Options / frame-ancestors** — ക്ലിക്ക്‌ജാക്കിംഗ് തടയുന്നു.
- **Referrer-Policy** — മൂന്നാം കക്ഷികളിലേക്കുള്ള URL ചോർച്ച പരിമിതപ്പെടുത്തുന്നു.

## TLS

HTTPS ട്രാൻസിറ്റിൽ എൻക്രിപ്റ്റ് ചെയ്യുന്നു, സെർവറിനെ സ്ഥിരീകരിക്കുന്നു. ഇല്ലെങ്കിൽ പാതയിലുള്ളവർക്ക് കുക്കികൾ വായിക്കാം, ഉള്ളടക്കം ഇൻജക്ട് ചെയ്യാം.`,
            exerciseEn: 'Run the header explainer in the Security Toolkit with your own site\'s headers and fix one missing header in your server configuration.',
            exerciseMl: 'നിങ്ങളുടെ സൈറ്റിന്റെ ഹെഡറുകൾ സുരക്ഷാ ടൂൾകിറ്റിലെ ഹെഡർ എക്സ്പ്ലെയ്നറിൽ പരിശോധിച്ച് സെർവർ ക്രമീകരണത്തിൽ ഒരു കാണാത്ത ഹെഡർ ചേർക്കുക.',
            revisionEn: '- HSTS forces HTTPS\n- CSP limits script sources\n- Verify headers with curl -sI',
            revisionMl: '- HSTS HTTPS നിർബന്ധമാക്കുന്നു\n- CSP സ്ക്രിപ്റ്റ് ഉറവിടങ്ങൾ പരിമിതപ്പെടുത്തുന്നു\n- curl -sI ഉപയോഗിച്ച് ഹെഡറുകൾ പരിശോധിക്കുക',
            minutes: 14,
          },
          {
            slug: 'cookies-sessions',
            titleEn: 'Cookies, sessions and CSRF',
            titleMl: 'കുക്കികൾ, സെഷനുകൾ, CSRF',
            objectivesEn: '- Configure secure cookie flags\n- Explain session fixation and hijacking\n- Implement CSRF defence',
            objectivesMl: '- സുരക്ഷിത കുക്കി ഫ്ലാഗുകൾ ക്രമീകരിക്കുക\n- സെഷൻ ഫിക്സേഷൻ, ഹൈജാക്കിംഗ് വിശദീകരിക്കുക\n- CSRF പ്രതിരോധം നടപ്പാക്കുക',
            contentEn: `## Cookie flags

\`\`\`http
Set-Cookie: session=...; HttpOnly; Secure; SameSite=Lax; Path=/
\`\`\`

- **HttpOnly** — JavaScript cannot read it, so XSS cannot steal the session.
- **Secure** — sent over HTTPS only.
- **SameSite=Lax** — blocks most cross-site POSTs while keeping normal navigation working.

## Server-side sessions

Store an opaque random token in the cookie and the session record on the server. Never put user roles or email in a readable cookie: the client can change it. Rotate the session ID on login and logout, and expire idle sessions.

## CSRF

CSRF tricks a logged-in browser into sending a state-changing request to your site. Defences:

1. \`SameSite=Lax/Strict\` cookies.
2. A per-session CSRF token that must match a request header (double submit).
3. Origin/Referer checks on state-changing requests.
4. Requiring re-authentication for sensitive actions.

This application uses all four: HttpOnly session cookie, SameSite=Lax, a per-session CSRF header token, and an origin check.

## Real defensive example

An admin panel accepts \`POST /users/delete\` with only a cookie. A malicious page auto-submits the form and deletes accounts. Adding a CSRF token plus SameSite=Lax breaks the attack because the attacker's page cannot read the token.`,
            contentMl: `## കുക്കി ഫ്ലാഗുകൾ

\`\`\`http
Set-Cookie: session=...; HttpOnly; Secure; SameSite=Lax; Path=/
\`\`\`

- **HttpOnly** — JavaScript-ന് വായിക്കാനാവില്ല, അതിനാൽ XSS-ന് സെഷൻ മോഷ്ടിക്കാനാവില്ല.
- **Secure** — HTTPS-ൽ മാത്രം അയക്കും.
- **SameSite=Lax** — മിക്ക ക്രോസ്-സൈറ്റ് POST-കളും തടയുന്നു.

## സെർവർ സെഷനുകൾ

കുക്കിയിൽ അതാര്യ റാൻഡം ടോക്കൺ, സെഷൻ റെക്കോർഡ് സെർവറിൽ. റോളോ ഇമെയിലോ വായിക്കാവുന്ന കുക്കിയിൽ ഇടരുത്: ക്ലയന്റ് അത് മാറ്റാം. ലോഗിൻ/ലോഗൗട്ടിൽ സെഷൻ ID മാറ്റുക.

## CSRF

ലോഗിൻ ചെയ്ത ബ്രൗസറിനെ വഴിതിരിച്ച് മാറ്റം വരുത്തുന്ന അഭ്യർത്ഥന അയക്കാൻ പ്രേരിപ്പിക്കുന്നതാണ് CSRF. പ്രതിരോധം: SameSite കുക്കികൾ, പെർ-സെഷൻ CSRF ടോക്കൺ ഹെഡറിൽ, Origin പരിശോധന, സംവേദനക്ഷമ പ്രവർത്തനങ്ങൾക്ക് വീണ്ടും ഓതന്റിക്കേഷൻ.

ഈ ആപ്പ് നാലും ഉപയോഗിക്കുന്നു: HttpOnly സെഷൻ കുക്കി, SameSite=Lax, പെർ-സെഷൻ CSRF ടോക്കൺ, Origin പരിശോധന.`,
            exerciseEn: 'Inspect your browser dev tools: find a Set-Cookie header and check which flags are present. List what an attacker could do if HttpOnly were missing.',
            exerciseMl: 'ബ്രൗസർ ഡെവ് ടൂളിൽ Set-Cookie ഹെഡർ കണ്ടെത്തി ഏത് ഫ്ലാഗുകൾ ഉണ്ടെന്ന് പരിശോധിക്കുക. HttpOnly ഇല്ലെങ്കിൽ ആക്രമണകാരന് എന്ത് ചെയ്യാമെന്ന് ലിസ്റ്റ് ചെയ്യുക.',
            revisionEn: '- HttpOnly + Secure + SameSite\n- Session state stays on the server\n- CSRF: SameSite + token + origin check',
            revisionMl: '- HttpOnly + Secure + SameSite\n- സെഷൻ സ്റ്റേറ്റ് സെർവറിൽ\n- CSRF: SameSite + ടോക്കൺ + ഒറിജിൻ പരിശോധന',
            minutes: 15,
          },
        ],
      },
      {
        titleEn: 'OWASP Top 10 in practice',
        titleMl: 'OWASP Top 10 പ്രായോഗികമായി',
        summaryEn: 'The vulnerabilities that keep appearing in real audits.',
        summaryMl: 'യഥാർത്ഥ ഓഡിറ്റുകളിൽ ആവർത്തിക്കുന്ന ദുർബലതകൾ.',
        lessons: [
          {
            slug: 'injection',
            titleEn: 'Injection: SQL, command and template',
            titleMl: 'ഇൻജക്ഷൻ: SQL, കമാൻഡ്, ടെംപ്ലേറ്റ്',
            objectivesEn: '- Recognise unsafe string concatenation\n- Fix SQL injection with parameters\n- Avoid OS command injection',
            objectivesMl: '- സുരക്ഷിതമല്ലാത്ത സ്ട്രിംഗ് കൺകാറ്റനേഷൻ തിരിച്ചറിയുക\n- പാരാമീറ്ററുകൾ ഉപയോഗിച്ച് SQL ഇൻജക്ഷൻ പരിഹരിക്കുക\n- OS കമാൻഡ് ഇൻജക്ഷൻ ഒഴിവാക്കുക',
            contentEn: `## The pattern

Untrusted input becomes code or query syntax:

\`\`\`python
# vulnerable
query = "SELECT * FROM users WHERE email = '" + email + "'"

# safe: parameterised
cur.execute("SELECT * FROM users WHERE email = ?", (email,))
\`\`\`

Parameterised queries send the SQL structure separately from the data, so \`' OR 1=1 --\` is treated as a literal string, not logic.

## Other injection types

- **Command injection** — \`os.system("ping " + host)\`. Use argument arrays, never a shell string: \`subprocess.run(["ping","-c","1",host])\`, and validate the host.
- **Template injection** — rendering user input as a template. Pass it as data, not as template source.
- **NoSQL injection** — an object \`{"$ne": null}\` where a string was expected. Validate types.

## Defences that stack

1. Parameterised queries / prepared statements.
2. Input validation by allow-list (format, length, type).
3. Least-privilege database accounts — the app user should not be able to \`DROP\` tables.
4. Errors that do not leak SQL text to the browser.
5. WAF as a safety net, never the primary control.

## Real defensive example

A login form uses a parameterised query plus a generic error message. Even if an attacker submits SQL syntax, the query returns no rows and the response is identical to a wrong password — no data, no schema leakage.`,
            contentMl: `## മാതൃക

വിശ്വസനീയമല്ലാത്ത ഇൻപുട്ട് കോഡോ ക്വറി സിന്താക്സോ ആകുന്നു:

\`\`\`python
# ദുർബലം
query = "SELECT * FROM users WHERE email = '" + email + "'"

# സുരക്ഷിതം: പാരാമീറ്ററൈസ്ഡ്
cur.execute("SELECT * FROM users WHERE email = ?", (email,))
\`\`\`

പാരാമീറ്ററൈസ്ഡ് ക്വറികൾ SQL ഘടനയും ഡാറ്റയും വേർതിരിച്ച് അയക്കുന്നു, അതിനാൽ \`' OR 1=1 --\` അക്ഷരാർത്ഥത്തിൽ സ്ട്രിംഗ് മാത്രമാണ്.

## മറ്റ് തരങ്ങൾ

- **കമാൻഡ് ഇൻജക്ഷൻ** — \`os.system("ping " + host)\`. ആർഗ്യുമെന്റ് അറേ ഉപയോഗിക്കുക: \`subprocess.run(["ping","-c","1",host])\`, ഹോസ്റ്റ് പരിശോധിക്കുക.
- **ടെംപ്ലേറ്റ് ഇൻജക്ഷൻ** — ഉപയോക്തൃ ഇൻപുട്ട് ടെംപ്ലേറ്റായി റെൻഡർ ചെയ്യരുത്.
- **NoSQL ഇൻജക്ഷൻ** — സ്ട്രിംഗ് പ്രതീക്ഷിക്കുന്നിടത്ത് ഒബ്ജക്ട്. തരം പരിശോധിക്കുക.

## പ്രതിരോധം

1. പാരാമീറ്ററൈസ്ഡ് ക്വറികൾ.
2. അലവൻസ് ലിസ്റ്റ് ഇൻപുട്ട് വാലിഡേഷൻ.
3. ഏറ്റവും കുറഞ്ഞ അനുമതിയുള്ള ഡാറ്റാബേസ് അക്കൗണ്ട്.
4. SQL വിവരം ചോർത്താത്ത പിശകുകൾ.
5. WAF സുരക്ഷാ വല മാത്രം, പ്രധാന നിയന്ത്രണമല്ല.`,
            exerciseEn: 'Open the Code Analyzer in this app, paste a query built with string concatenation, and apply the suggested parameterised fix.',
            exerciseMl: 'ഈ ആപ്പിലെ കോഡ് അനലൈസർ തുറന്ന് സ്ട്രിംഗ് കൺകാറ്റനേഷൻ ഉപയോഗിച്ച ക്വറി പേസ്റ്റ് ചെയ്ത് നിർദ്ദേശിച്ച പാരാമീറ്ററൈസ്ഡ് പരിഹാരം പ്രയോഗിക്കുക.',
            revisionEn: '- Data must never become syntax\n- Parameterise queries; use argument arrays for commands\n- Least-privilege DB accounts',
            revisionMl: '- ഡാറ്റ സിന്താക്സ് ആകരുത്\n- ക്വറികൾ പാരാമീറ്ററൈസ് ചെയ്യുക; കമാൻഡുകൾക്ക് ആർഗ്യുമെന്റ് അറേ\n- കുറഞ്ഞ അനുമതിയുള്ള DB അക്കൗണ്ട്',
            minutes: 17,
          },
          {
            slug: 'xss-csrf',
            titleEn: 'XSS, CSRF and output encoding',
            titleMl: 'XSS, CSRF, ഔട്ട്പുട്ട് എൻകോഡിംഗ്',
            objectivesEn: '- Distinguish reflected, stored and DOM XSS\n- Apply context-aware output encoding\n- Use CSP as defence in depth',
            objectivesMl: '- റിഫ്ലക്ടഡ്, സ്റ്റോർഡ്, DOM XSS വേർതിരിക്കുക\n- കോൺടെക്സ്റ്റ് അനുസരിച്ച് ഔട്ട്പുട്ട് എൻകോഡിംഗ്\n- CSP പ്രതിരോധ പാളിയായി ഉപയോഗിക്കുക',
            contentEn: `## Three flavours

- **Reflected** — the payload comes back in the same response (search results, error pages).
- **Stored** — the payload is saved (comments, profiles) and runs for every visitor. More dangerous.
- **DOM-based** — client-side JavaScript writes untrusted data into \`innerHTML\` or \`eval\`.

## The fix is encoding, not blocking

Encode for the exact context: HTML text, attribute, URL, JavaScript or CSS. React escapes by default when you use \`{value}\`; \`dangerouslySetInnerHTML\` opts out — sanitise with a maintained library such as DOMPurify if you truly need HTML.

\`\`\`jsx
// risky
<div dangerouslySetInnerHTML={{ __html: comment }} />

// safe
<div>{comment}</div>
\`\`\`

## Defence in depth

1. Output encoding at every sink.
2. Content-Security-Policy without \`unsafe-inline\`.
3. HttpOnly cookies so script cannot read sessions.
4. Input validation for format, not as the only XSS defence.

## Real defensive example

A comment feature escapes output and renders plain text. An attacker posts \`<img src=x onerror=alert(1)>\`; visitors see the literal text and nothing executes. CSP blocks inline handlers as a second layer.`,
            contentMl: `## മൂന്ന് തരങ്ങൾ

- **റിഫ്ലക്ടഡ്** — പേലോഡ് അതേ ഉത്തരത്തിൽ തിരികെ വരുന്നു (സെർച്ച് ഫലങ്ങൾ, പിശക് പേജുകൾ).
- **സ്റ്റോർഡ്** — പേലോഡ് സേവ് ചെയ്യപ്പെടുന്നു (കമന്റുകൾ, പ്രൊഫൈൽ), എല്ലാ സന്ദർശകർക്കും ഓടുന്നു. കൂടുതൽ അപകടകരം.
- **DOM അടിസ്ഥാനം** — ക്ലയന്റ് JavaScript \`innerHTML\` അല്ലെങ്കിൽ \`eval\`-ലേക്ക് വിശ്വസനീയമല്ലാത്ത ഡാറ്റ എഴുതുന്നു.

## പരിഹാരം എൻകോഡിംഗാണ്

കൃത്യമായ കോൺടെക്സ്റ്റിനായി എൻകോഡ് ചെയ്യുക: HTML ടെക്സ്റ്റ്, അറ്റ്രിബ്യൂട്ട്, URL, JavaScript, CSS. React \`{value}\` ഉപയോഗിക്കുമ്പോൾ സ്വയം എസ്കേപ്പ് ചെയ്യുന്നു; \`dangerouslySetInnerHTML\` അത് ഒഴിവാക്കുന്നു.

\`\`\`jsx
// അപകടം
<div dangerouslySetInnerHTML={{ __html: comment }} />

// സുരക്ഷിതം
<div>{comment}</div>
\`\`\`

## പ്രതിരോധ പാളികൾ

1. എല്ലാ സിങ്കുകളിലും ഔട്ട്പുട്ട് എൻകോഡിംഗ്.
2. \`unsafe-inline\` ഇല്ലാത്ത CSP.
3. HttpOnly കുക്കികൾ.
4. ഫോർമാറ്റിനായുള്ള ഇൻപുട്ട് വാലിഡേഷൻ.`,
            exerciseEn: 'Use the XSS lab in this app to try a harmless payload against the vulnerable toy field, then switch the safe mode on and confirm the payload renders as text.',
            exerciseMl: 'ഈ ആപ്പിലെ XSS ലാബിൽ ദോഷകരമല്ലാത്ത പേലോഡ് വള്ളിച്ച ടോയ് ഫീൽഡിൽ പരീക്ഷിക്കുക, ശേഷം സേഫ് മോഡ് ഓണാക്കി പേലോഡ് ടെക്സ്റ്റായി കാണുന്നത് ഉറപ്പാക്കുക.',
            revisionEn: '- Encode per context, not per input\n- Prefer textContent over innerHTML\n- CSP + HttpOnly as extra layers',
            revisionMl: '- കോൺടെക്സ്റ്റ് അനുസരിച്ച് എൻകോഡ് ചെയ്യുക\n- innerHTML-നേക്കാൾ textContent\n- CSP + HttpOnly അധിക പാളികൾ',
            minutes: 16,
          },
          {
            slug: 'access-control',
            titleEn: 'Broken access control and authentication failures',
            titleMl: 'തകർന്ന ആക്സസ് കൺട്രോളും ഓതന്റിക്കേഷൻ പരാജയങ്ങളും',
            objectivesEn: '- Test for IDOR\n- Enforce authorisation on the server\n- Avoid broken authentication patterns',
            objectivesMl: '- IDOR പരിശോധിക്കുക\n- സെർവറിൽ അധികാരം നിർബന്ധമാക്കുക\n- തകർന്ന ഓതന്റിക്കേഷൻ മാതൃകകൾ ഒഴിവാക്കുക',
            contentEn: `## Authorisation is not authentication

Authentication answers "who are you"; authorisation answers "may you do this". Many breaches are logged-in users reading other users' data — **IDOR** (Insecure Direct Object Reference): \`/api/invoices/1024\` works for invoice 1025 too.

Every request must verify ownership on the server:

\`\`\`ts
const invoice = await db.one('SELECT * FROM invoices WHERE id = ? AND user_id = ?', [id, req.user.id]);
if (!invoice) return res.status(404).json({ error: 'not_found' });
\`\`\`

Returning 404 instead of 403 avoids confirming that the record exists.

## Authentication mistakes to avoid

- Storing passwords with MD5/SHA1 — use scrypt, bcrypt or Argon2 with a salt.
- Different error messages for unknown email vs wrong password — enables enumeration.
- No rate limiting on login — enables credential stuffing.
- Sessions that never expire or do not rotate on login.
- Client-side role checks only; roles must be enforced server-side.
- Password reset tokens that never expire or are reused.

## Role checks

Centralise authorisation in middleware, not in each handler, so a forgotten route cannot silently allow admin actions. Audit privileged actions with actor, target, time and IP.`,
            contentMl: `## അധികാരം ഓതന്റിക്കേഷനല്ല

ഓതന്റിക്കേഷൻ "നിങ്ങൾ ആരാണ്" എന്ന് പറയുന്നു; അധികാരം "ഇത് ചെയ്യാമോ" എന്ന്. ലോഗിൻ ചെയ്ത ഉപയോക്താക്കൾ മറ്റുള്ളവരുടെ ഡാറ്റ വായിക്കുന്നതാണ് പല ലംഘനങ്ങളും — **IDOR**: \`/api/invoices/1024\` 1025-നും പ്രവർത്തിക്കുന്നു.

ഓരോ അഭ്യർത്ഥനയും സെർവറിൽ ഉടമസ്ഥത പരിശോധിക്കണം:

\`\`\`ts
const invoice = await db.one('SELECT * FROM invoices WHERE id = ? AND user_id = ?', [id, req.user.id]);
if (!invoice) return res.status(404).json({ error: 'not_found' });
\`\`\`

റെക്കോർഡ് ഉണ്ടെന്ന് സ്ഥിരീകരിക്കാതിരിക്കാൻ 403-ന് പകരം 404 നൽകുക.

## ഒഴിവാക്കേണ്ട ഓതന്റിക്കേഷൻ തെറ്റുകൾ

- MD5/SHA1 പാസ്‌വേഡ് ഹാഷിംഗ് — scrypt, bcrypt, Argon2 ഉപയോഗിക്കുക.
- അജ്ഞാത ഇമെയിലിനും തെറ്റായ പാസ്‌വേഡിനും വ്യത്യസ്ത പിശകുകൾ — എണ്ണൽ സാധ്യമാക്കുന്നു.
- ലോഗിനിൽ റേറ്റ് ലിമിറ്റ് ഇല്ലാത്തത്.
- കാലഹരണപ്പെടാത്ത സെഷനുകൾ.
- ക്ലയന്റ് സൈഡ് റോൾ പരിശോധന മാത്രം; റോളുകൾ സെർവറിൽ നിർബന്ധമാക്കണം.`,
            exerciseEn: 'In this app, create two accounts and try to open the other user\'s conversation by ID. Confirm the API returns not found, then read the route code that enforces it.',
            exerciseMl: 'ഈ ആപ്പിൽ രണ്ട് അക്കൗണ്ടുകൾ ഉണ്ടാക്കി മറ്റൊരു ഉപയോക്താവിന്റെ സംഭാഷണം ID ഉപയോഗിച്ച് തുറക്കാൻ ശ്രമിക്കുക. API not found നൽകുന്നത് ഉറപ്പാക്കി അത് നിർബന്ധമാക്കുന്ന റൂട്ട് കോഡ് വായിക്കുക.',
            revisionEn: '- Enforce ownership on every request\n- 404 for other users\' records\n- Centralise role checks; audit privileged actions',
            revisionMl: '- ഓരോ അഭ്യർത്ഥനയിലും ഉടമസ്ഥത പരിശോധിക്കുക\n- മറ്റുള്ളവരുടെ റെക്കോർഡുകൾക്ക് 404\n- റോൾ പരിശോധന കേന്ദ്രീകരിക്കുക; പ്രിവിലേജ്ഡ് പ്രവർത്തനങ്ങൾ ഓഡിറ്റ് ചെയ്യുക',
            minutes: 18,
          },
        ],
      },
    ],
    quiz: {
      titleEn: 'Web security assessment',
      titleMl: 'വെബ് സുരക്ഷാ മൂല്യനിർണ്ണയം',
      passScore: 70,
      questions: [
        {
          promptEn: 'Which change fixes SQL injection?',
          promptMl: 'SQL ഇൻജക്ഷൻ പരിഹരിക്കുന്ന മാറ്റം ഏത്?',
          optionsEn: ['Escaping quotes manually', 'Parameterised queries', 'Hiding error messages', 'Renaming the table'],
          optionsMl: ['ക്വോട്ടുകൾ സ്വയം എസ്കേപ്പ് ചെയ്യുക', 'പാരാമീറ്ററൈസ്ഡ് ക്വറികൾ', 'പിശക് സന്ദേശങ്ങൾ ഒളിപ്പിക്കുക', 'ടേബിൾ പേരുമാറ്റുക'],
          correctIndex: 1,
          explanationEn: 'Parameterisation separates code from data.',
          explanationMl: 'പാരാമീറ്ററൈസേഷൻ കോഡും ഡാറ്റയും വേർതിരിക്കുന്നു.',
        },
        {
          promptEn: 'What does SameSite=Lax prevent?',
          promptMl: 'SameSite=Lax എന്ത് തടയുന്നു?',
          optionsEn: ['SQL injection', 'Most cross-site POST requests', 'Weak passwords', 'Port scanning'],
          optionsMl: ['SQL ഇൻജക്ഷൻ', 'മിക്ക ക്രോസ്-സൈറ്റ് POST അഭ്യർത്ഥനകൾ', 'ദുർബല പാസ്‌വേഡുകൾ', 'പോർട്ട് സ്കാനിംഗ്'],
          correctIndex: 1,
          explanationEn: 'It limits cookies on cross-site requests, mitigating CSRF.',
          explanationMl: 'ക്രോസ്-സൈറ്റ് അഭ്യർത്ഥനകളിൽ കുക്കികൾ പരിമിതപ്പെടുത്തി CSRF കുറയ്ക്കുന്നു.',
        },
        {
          promptEn: 'An attacker can read another user\'s invoice by changing the ID. This is:',
          promptMl: 'ID മാറ്റി മറ്റൊരു ഉപയോക്താവിന്റെ ഇൻവോയ്സ് വായിക്കാം. ഇത്:',
          optionsEn: ['XSS', 'IDOR / broken access control', 'CSRF', 'Race condition'],
          optionsMl: ['XSS', 'IDOR / തകർന്ന ആക്സസ് കൺട്രോൾ', 'CSRF', 'റേസ് കണ്ടീഷൻ'],
          correctIndex: 1,
          explanationEn: 'Missing server-side ownership checks cause IDOR.',
          explanationMl: 'സെർവർ സൈഡ് ഉടമസ്ഥത പരിശോധന ഇല്ലാത്തത് IDOR ഉണ്ടാക്കുന്നു.',
        },
        {
          promptEn: 'Which header blocks inline injected scripts?',
          promptMl: 'ഇൻലൈൻ ഇൻജക്ട് സ്ക്രിപ്റ്റുകൾ തടയുന്ന ഹെഡർ?',
          optionsEn: ['Content-Security-Policy', 'Accept-Language', 'Cache-Control', 'ETag'],
          optionsMl: ['Content-Security-Policy', 'Accept-Language', 'Cache-Control', 'ETag'],
          correctIndex: 0,
          explanationEn: 'CSP without unsafe-inline blocks inline script execution.',
          explanationMl: 'unsafe-inline ഇല്ലാത്ത CSP ഇൻലൈൻ സ്ക്രിപ്റ്റ് തടയുന്നു.',
        },
        {
          promptEn: 'What is the safest way to render user comments in a React app?',
          promptMl: 'React ആപ്പിൽ ഉപയോക്തൃ കമന്റുകൾ സുരക്ഷിതമായി റെൻഡർ ചെയ്യാനുള്ള വഴി?',
          optionsEn: ['dangerouslySetInnerHTML', 'Render as a normal {text} child', 'document.write', 'eval'],
          optionsMl: ['dangerouslySetInnerHTML', 'സാധാരണ {text} ചൈൽഡായി റെൻഡർ ചെയ്യുക', 'document.write', 'eval'],
          correctIndex: 1,
          explanationEn: 'React escapes text children automatically.',
          explanationMl: 'React ടെക്സ്റ്റ് ചൈൽഡുകൾ സ്വയം എസ്കേപ്പ് ചെയ്യുന്നു.',
        },
      ],
    },
  },
  {
    slug: 'ethical-hacking',
    level: 'advanced',
    titleEn: 'Ethical Hacking Methodology',
    titleMl: 'എത്തിക്കൽ ഹാക്കിംഗ് രീതിശാസ്ത്രം',
    summaryEn: 'Scoped, legal testing from reconnaissance to reporting.',
    summaryMl: 'റിക്കണൈസൻസ് മുതൽ റിപ്പോർട്ടിംഗ് വരെ സ്കോപ്പ് ചെയ്ത നിയമപരമായ പരിശോധന.',
    icon: 'target',
    orderIndex: 5,
    modules: [
      {
        titleEn: 'The engagement',
        titleMl: 'എൻഗേജ്മെന്റ്',
        summaryEn: 'Scope, reconnaissance and analysis inside the rules.',
        summaryMl: 'നിയമങ്ങൾക്കുള്ളിൽ സ്കോപ്പ്, റിക്കണൈസൻസ്, വിശകലനം.',
        lessons: [
          {
            slug: 'recon',
            titleEn: 'Reconnaissance and enumeration',
            titleMl: 'റിക്കണൈസൻസും എണ്ണലും',
            objectivesEn: '- Separate passive from active reconnaissance\n- Choose the least intrusive technique\n- Document findings without touching data',
            objectivesMl: '- പാസിവ്, ആക്ടീവ് റിക്കണൈസൻസ് വേർതിരിക്കുക\n- ഏറ്റവും കുറഞ്ഞ ഇടപെടൽ ഉള്ള രീതി തിരഞ്ഞെടുക്കുക\n- ഡാറ്റ തൊടാതെ കണ്ടെത്തലുകൾ രേഖപ്പെടുത്തുക',
            contentEn: `## Passive first

Passive reconnaissance gathers public information without touching the target: certificate transparency logs, DNS records, public code repositories, job postings that reveal technology, and search engines. It is low risk and often reveals the most.

Active reconnaissance sends traffic to the target: port scans, banner grabbing, directory discovery. It is only legal inside an authorised scope, and it is noisy.

## A professional order

1. Confirm scope in writing; note exact domains and IP ranges.
2. Passive: DNS, certificates, public metadata, leaked credentials (only to notify the owner).
3. Active, low intensity: service identification on a small number of hosts.
4. Targeted: only the services in scope, with rate limits.
5. Stop and report if you find sensitive data — do not download it.

## Recording

Keep a timestamped log of every command, target and result. The report is the product; the exploit is evidence. If you cannot explain how you found something, the client cannot fix it.

## Ethics reminder

Enumeration techniques are identical for attackers and defenders. The difference is authorisation, restraint and disclosure — not tool choice.`,
            contentMl: `## ആദ്യം പാസിവ്

പാസിവ് റിക്കണൈസൻസ് ലക്ഷ്യത്തെ തൊടാതെ പൊതു വിവരങ്ങൾ ശേഖരിക്കുന്നു: സർട്ടിഫിക്കറ്റ് ട്രാൻസ്പരൻസി ലോഗുകൾ, DNS റെക്കോർഡുകൾ, പൊതു കോഡ് റിപോസിറ്ററികൾ, സാങ്കേതികവിദ്യ വെളിപ്പെടുത്തുന്ന ജോലി പരസ്യങ്ങൾ, സെർച്ച് എൻജിനുകൾ. കുറഞ്ഞ അപകടം, പലപ്പോഴും ഏറ്റവും ഉപയോഗപ്രദം.

ആക്ടീവ് റിക്കണൈസൻസ് ലക്ഷ്യത്തിലേക്ക് ട്രാഫിക് അയക്കുന്നു: പോർട്ട് സ്കാൻ, ബാനർ ഗ്രാബിംഗ്, ഡയറക്ടറി കണ്ടെത്തൽ. അനുമതിയുള്ള സ്കോപ്പിൽ മാത്രം നിയമപരം, ശബ്ദമുള്ളതും.

## പ്രൊഫഷണൽ ക്രമം

1. സ്കോപ്പ് രേഖാമൂലം ഉറപ്പാക്കുക; കൃത്യമായ ഡൊമെയ്നുകളും IP ശ്രേണികളും രേഖപ്പെടുത്തുക.
2. പാസിവ്: DNS, സർട്ടിഫിക്കറ്റുകൾ, പൊതു മെറ്റാഡാറ്റ.
3. ആക്ടീവ്, കുറഞ്ഞ തീവ്രത: കുറച്ച് ഹോസ്റ്റുകളിൽ സർവീസ് തിരിച്ചറിയൽ.
4. ലക്ഷ്യബദ്ധം: സ്കോപ്പിലുള്ള സർവീസുകൾ മാത്രം, റേറ്റ് ലിമിറ്റോടെ.
5. സംവേദനക്ഷമ ഡാറ്റ കണ്ടാൽ നിർത്തി റിപ്പോർട്ട് ചെയ്യുക — ഡൗൺലോഡ് ചെയ്യരുത്.

## രേഖപ്പെടുത്തൽ

ഓരോ കമാൻഡ്, ലക്ഷ്യം, ഫലം എന്നിവയുടെ സമയമുള്ള ലോഗ് സൂക്ഷിക്കുക. റിപ്പോർട്ടാണ് ഉൽപ്പന്നം; ചൂഷണം തെളിവ് മാത്രം.`,
            exerciseEn: 'Perform passive reconnaissance on a domain you own: list DNS records, certificate history and public technology hints. Do not send any packets to it.',
            exerciseMl: 'നിങ്ങളുടെ ഉടമസ്ഥതയിലുള്ള ഡൊമെയ്നിൽ പാസിവ് റിക്കണൈസൻസ് നടത്തുക: DNS റെക്കോർഡുകൾ, സർട്ടിഫിക്കറ്റ് ചരിത്രം, പൊതു സാങ്കേതിക സൂചനകൾ. അതിലേക്ക് പാക്കറ്റുകൾ അയക്കരുത്.',
            revisionEn: '- Passive before active\n- Stay inside written scope, rate-limit active tests\n- Log everything; never exfiltrate data',
            revisionMl: '- ആക്ടീവിന് മുമ്പ് പാസിവ്\n- രേഖാമൂലമുള്ള സ്കോപ്പിൽ നിൽക്കുക, ആക്ടീവ് ടെസ്റ്റുകൾക്ക് റേറ്റ് ലിമിറ്റ്\n- എല്ലാം ലോഗ് ചെയ്യുക; ഡാറ്റ പുറത്തെടുക്കരുത്',
            minutes: 18,
          },
          {
            slug: 'vulnerability-analysis',
            titleEn: 'Vulnerability analysis and safe validation',
            titleMl: 'ദുർബലത വിശകലനവും സുരക്ഷിത സ്ഥിരീകരണവും',
            objectivesEn: '- Triage scanner output\n- Validate a finding without harm\n- Rate severity with CVSS logic',
            objectivesMl: '- സ്കാനർ ഫലങ്ങൾ ട്രിയേജ് ചെയ്യുക\n- ഹാനി ഇല്ലാതെ കണ്ടെത്തൽ സ്ഥിരീകരിക്കുക\n- CVSS ലോജിക് ഉപയോഗിച്ച് തീവ്രത നിർണ്ണയിക്കുക',
            contentEn: `## Scanners are hints, not verdicts

A scanner reports possible issues. Your job is to confirm exploitability and real impact — or mark it as a false positive with evidence.

Safe validation rules:

- Use the minimum proof: a single request, a benign payload such as \`<script>alert(document.domain)</script>\` in a lab, never destructive commands.
- Never modify, delete or exfiltrate real data.
- Never test denial of service.
- Stop immediately if you hit production data or another tenant.

## Severity

Think in terms of **impact × likelihood**:

- **Critical** — pre-auth remote compromise or mass data exposure.
- **High** — authenticated admin takeover, sensitive data access.
- **Medium** — requires user interaction or limited data exposure.
- **Low** — information leakage with little direct impact.
- **Informational** — hardening advice.

CVSS formalises this, but the business context decides the priority: a medium finding on the payment path may outrank a high finding on an unused test server.

## Reporting a finding

Include: title, severity, affected asset, reproduction steps, evidence (redacted), impact in business terms, and a concrete remediation with references. A finding the developer cannot reproduce is a finding that will not be fixed.`,
            contentMl: `## സ്കാനറുകൾ സൂചനകളാണ്, വിധികളല്ല

സ്കാനർ സാധ്യമായ പ്രശ്നങ്ങൾ റിപ്പോർട്ട് ചെയ്യുന്നു. ചൂഷണക്ഷമതയും യഥാർത്ഥ ആഘാതവും സ്ഥിരീകരിക്കുകയോ തെളിവോടെ false positive എന്ന് അടയാളപ്പെടുത്തുകയോ ചെയ്യുക.

സുരക്ഷിത സ്ഥിരീകരണ നിയമങ്ങൾ:

- ഏറ്റവും കുറഞ്ഞ തെളിവ്: ഒരു അഭ്യർത്ഥന, ലാബിൽ \`<script>alert(document.domain)</script>\` പോലുള്ള ദോഷകരമല്ലാത്ത പേലോഡ്.
- യഥാർത്ഥ ഡാറ്റ മാറ്റരുത്, ഇല്ലാതാക്കരുത്, പുറത്തെടുക്കരുത്.
- DoS ഒരിക്കലും പരീക്ഷിക്കരുത്.
- പ്രൊഡക്ഷൻ ഡാറ്റയോ മറ്റൊരു ടെനന്റോ കണ്ടാൽ ഉടൻ നിർത്തുക.

## തീവ്രത

**ആഘാതം × സാധ്യത** എന്ന് ചിന്തിക്കുക:

- **Critical** — പ്രീ-ഓത് റിമോട്ട് കോംപ്രൊമൈസ്, വൻ ഡാറ്റ വെളിപ്പെടുത്തൽ.
- **High** — ഓതന്റിക്കേറ്റഡ് അഡ്മിൻ ഏറ്റെടുക്കൽ, സംവേദനക്ഷമ ഡാറ്റ.
- **Medium** — ഉപയോക്തൃ ഇടപെടൽ ആവശ്യം അല്ലെങ്കിൽ പരിമിത വെളിപ്പെടുത്തൽ.
- **Low** — ചെറിയ നേരിട്ടുള്ള ആഘാതമുള്ള വിവര ചോർച്ച.
- **Informational** — ഹാർഡനിംഗ് നിർദ്ദേശം.`,
            exerciseEn: 'Take one finding from the Code Analyzer, write it as a mini report: severity, evidence, impact, fix, and how you would verify the fix.',
            exerciseMl: 'കോഡ് അനലൈസറിലെ ഒരു കണ്ടെത്തൽ എടുത്ത് ചെറിയ റിപ്പോർട്ട് എഴുതുക: തീവ്രത, തെളിവ്, ആഘാതം, പരിഹാരം, പരിഹാരം എങ്ങനെ പരിശോധിക്കും.',
            revisionEn: '- Confirm findings with minimal, non-destructive proof\n- Severity = impact × likelihood, adjusted by business context\n- Reports must be reproducible',
            revisionMl: '- കുറഞ്ഞ, നശീകരണമല്ലാത്ത തെളിവോടെ സ്ഥിരീകരിക്കുക\n- തീവ്രത = ആഘാതം × സാധ്യത, ബിസിനസ് സന്ദർഭത്തോടെ\n- റിപ്പോർട്ടുകൾ പുനർനിർമ്മിക്കാവുന്നതാകണം',
            minutes: 16,
          },
        ],
      },
      {
        titleEn: 'Disclosure',
        titleMl: 'വെളിപ്പെടുത്തൽ',
        summaryEn: 'Reporting responsibly and fixing sustainably.',
        summaryMl: 'ഉത്തരവാദിത്തത്തോടെ റിപ്പോർട്ട് ചെയ്യുക, സുസ്ഥിരമായി പരിഹരിക്കുക.',
        lessons: [
          {
            slug: 'responsible-disclosure',
            titleEn: 'Responsible disclosure',
            titleMl: 'ഉത്തരവാദിത്തപരമായ വെളിപ്പെടുത്തൽ',
            objectivesEn: '- Follow a coordinated disclosure timeline\n- Write a clear vulnerability report\n- Handle disagreement and delays professionally',
            objectivesMl: '- കോർഡിനേറ്റഡ് ഡിസ്ക്ലോഷർ ടൈംലൈൻ പിന്തുടരുക\n- വ്യക്തമായ ദുർബലത റിപ്പോർട്ട് എഴുതുക\n- അഭിപ്രായവ്യത്യാസവും കാലതാമസവും പ്രൊഫഷണലായി കൈകാര്യം ചെയ്യുക',
            contentEn: `## The timeline

1. **Report privately** through the vendor's security contact, not social media.
2. **Give time to fix** — commonly 90 days, shorter for actively exploited issues.
3. **Coordinate** the disclosure date and the technical detail published.
4. **Publish** after a fix, or after the agreed deadline, without weaponised exploit code.
5. **Credit** the vendor's response fairly.

## What to include

- A short title and severity estimate.
- Affected product, version and configuration.
- Clear reproduction steps with a harmless proof.
- Impact in business terms.
- Suggested remediation and references.

## When it goes wrong

Vendors may deny, delay or respond poorly. Stay professional: keep a dated record, escalate through a CERT or the vendor's bug bounty programme, and avoid publishing user data. Never use the vulnerability for unauthorised access — that converts research into a crime.

## Bug bounty reality

Read the programme scope carefully. Out-of-scope findings, automated scanner spam and duplicate reports waste everyone's time. Quality reports with clear impact get paid; noise does not.`,
            contentMl: `## ടൈംലൈൻ

1. **സ്വകാര്യമായി റിപ്പോർട്ട് ചെയ്യുക** വെണ്ടറുടെ സുരക്ഷാ കോൺടാക്റ്റിൽ, സോഷ്യൽ മീഡിയയിൽ അല്ല.
2. **പരിഹരിക്കാൻ സമയം നൽകുക** — സാധാരണ 90 ദിവസം, സജീവ ചൂഷണത്തിന് കുറവ്.
3. **വെളിപ്പെടുത്തൽ തീയതിയും** പ്രസിദ്ധീകരിക്കുന്ന സാങ്കേതിക വിവരങ്ങളും ഏകോപിപ്പിക്കുക.
4. **പരിഹാരത്തിന് ശേഷം പ്രസിദ്ധീകരിക്കുക**, ആയുധമാക്കാവുന്ന എക്സ്പ്ലോയിറ്റ് കോഡ് ഇല്ലാതെ.
5. വെണ്ടറുടെ പ്രതികരണത്തിന് ന്യായമായ ക്രെഡിറ്റ് നൽകുക.

## എന്ത് ഉൾപ്പെടുത്തണം

- ചെറിയ ശീർഷകവും തീവ്രത കണക്കും.
- ബാധിച്ച ഉൽപ്പന്നം, പതിപ്പ്, കോൺഫിഗറേഷൻ.
- ദോഷകരമല്ലാത്ത തെളിവോടെ വ്യക്തമായ പുനർനിർമ്മാണ ഘട്ടങ്ങൾ.
- ബിസിനസ് അർത്ഥത്തിലുള്ള ആഘാതം.
- നിർദ്ദേശിച്ച പരിഹാരം.

## തെറ്റുമ്പോൾ

വെണ്ടർ നിഷേധിക്കാം, വൈകിപ്പിക്കാം. പ്രൊഫഷണലായി നിൽക്കുക: തീയതിയുള്ള രേഖ സൂക്ഷിക്കുക, CERT അല്ലെങ്കിൽ ബഗ് ബൗണ്ടി വഴി എസ്കലേറ്റ് ചെയ്യുക, ഉപയോക്തൃ ഡാറ്റ പ്രസിദ്ധീകരിക്കരുത്. അനധികൃത ആക്സസിന് ദുർബലത ഉപയോഗിക്കരുത്.`,
            exerciseEn: 'Draft a disclosure email for a hypothetical finding in your own project, including severity, reproduction, impact and a fix timeline.',
            exerciseMl: 'നിങ്ങളുടെ സ്വന്തം പ്രോജക്ടിലെ സാങ്കൽപ്പിക കണ്ടെത്തലിന് ഡിസ്ക്ലോഷർ ഇമെയിൽ തയ്യാറാക്കുക: തീവ്രത, പുനർനിർമ്മാണം, ആഘാതം, പരിഹാര ടൈംലൈൻ.',
            revisionEn: '- Private report, agreed timeline, coordinated publication\n- Professional tone regardless of vendor response\n- Never exploit beyond proof',
            revisionMl: '- സ്വകാര്യ റിപ്പോർട്ട്, ഏകോപിത ടൈംലൈൻ, ഏകോപിത പ്രസിദ്ധീകരണം\n- വെണ്ടർ പ്രതികരണം എന്തായാലും പ്രൊഫഷണൽ\n- തെളിവിനപ്പുറം ചൂഷണം ചെയ്യരുത്',
            minutes: 14,
          },
        ],
      },
    ],
    quiz: {
      titleEn: 'Ethical hacking assessment',
      titleMl: 'എത്തിക്കൽ ഹാക്കിംഗ് മൂല്യനിർണ്ണയം',
      passScore: 70,
      questions: [
        {
          promptEn: 'Which activity is passive reconnaissance?',
          promptMl: 'ഏതാണ് പാസിവ് റിക്കണൈസൻസ്?',
          optionsEn: ['Port scanning the target', 'Reading certificate transparency logs', 'Sending crafted requests', 'Brute forcing a login'],
          optionsMl: ['ലക്ഷ്യത്തിൽ പോർട്ട് സ്കാൻ', 'സർട്ടിഫിക്കറ്റ് ട്രാൻസ്പരൻസി ലോഗുകൾ വായിക്കുക', 'ക്രാഫ്റ്റ് ചെയ്ത അഭ്യർത്ഥനകൾ അയക്കുക', 'ലോഗിൻ ബ്രൂട്ട് ഫോഴ്സ്'],
          correctIndex: 1,
          explanationEn: 'It uses public data without touching the target.',
          explanationMl: 'ലക്ഷ്യത്തെ തൊടാതെ പൊതു ഡാറ്റ ഉപയോഗിക്കുന്നു.',
        },
        {
          promptEn: 'What is the safest way to validate an XSS finding?',
          promptMl: 'XSS കണ്ടെത്തൽ സ്ഥിരീകരിക്കാനുള്ള സുരക്ഷിത വഴി?',
          optionsEn: ['Steal a session cookie', 'Use a harmless alert payload in a lab', 'Deface the page', 'Launch a DoS'],
          optionsMl: ['സെഷൻ കുക്കി മോഷ്ടിക്കുക', 'ലാബിൽ ദോഷകരമല്ലാത്ത alert പേലോഡ്', 'പേജ് മാറ്റുക', 'DoS ആരംഭിക്കുക'],
          correctIndex: 1,
          explanationEn: 'Minimum proof, no harm, no data access.',
          explanationMl: 'കുറഞ്ഞ തെളിവ്, ഹാനിയില്ല, ഡാറ്റ ആക്സസ് ഇല്ല.',
        },
        {
          promptEn: 'Typical coordinated disclosure window?',
          promptMl: 'സാധാരണ കോർഡിനേറ്റഡ് ഡിസ്ക്ലോഷർ കാലയളവ്?',
          optionsEn: ['Same day', 'About 90 days', '5 years', 'Never'],
          optionsMl: ['അതേ ദിവസം', 'ഏകദേശം 90 ദിവസം', '5 വർഷം', 'ഒരിക്കലും'],
          correctIndex: 1,
          explanationEn: '90 days is the common industry norm.',
          explanationMl: '90 ദിവസം സാധാരണ വ്യവസായ മാനദണ്ഡമാണ്.',
        },
      ],
    },
  },
  {
    slug: 'defensive-operations',
    level: 'professional',
    titleEn: 'Defensive Operations',
    titleMl: 'പ്രതിരോധ പ്രവർത്തനങ്ങൾ',
    summaryEn: 'Detect, respond and harden like a blue team.',
    summaryMl: 'ബ്ലൂ ടീം പോലെ കണ്ടെത്തുക, പ്രതികരിക്കുക, ഹാർഡൻ ചെയ്യുക.',
    icon: 'radar',
    orderIndex: 6,
    modules: [
      {
        titleEn: 'Detection and response',
        titleMl: 'കണ്ടെത്തലും പ്രതികരണവും',
        summaryEn: 'Logs, signals and the incident lifecycle.',
        summaryMl: 'ലോഗുകൾ, സിഗ്നലുകൾ, ഇൻസിഡന്റ് ജീവിതചക്രം.',
        lessons: [
          {
            slug: 'log-analysis',
            titleEn: 'Log analysis fundamentals',
            titleMl: 'ലോഗ് വിശകലനത്തിന്റെ അടിസ്ഥാനം',
            objectivesEn: '- Parse common log formats\n- Build simple detection queries\n- Separate signal from noise',
            objectivesMl: '- സാധാരണ ലോഗ് ഫോർമാറ്റുകൾ പാഴ്സ് ചെയ്യുക\n- ലളിതമായ ഡിറ്റക്ഷൻ ക്വറികൾ നിർമ്മിക്കുക\n- സിഗ്നലും ശബ്ദവും വേർതിരിക്കുക',
            contentEn: `## Formats you will meet

- **Auth log**: \`Jan 10 10:02:11 host sshd[2211]: Failed password for invalid user admin from 203.0.113.9 port 51422 ssh2\`
- **Web server (combined)**: \`203.0.113.9 - - [10/Jan/2026:10:02:11 +0000] "GET /admin HTTP/1.1" 404 512\`
- **JSON application log**: structured fields such as \`{"level":"warn","event":"login_failed","user":"a@b.c","ip":"..."}\`

## Detections worth writing

1. Many failed logins from one IP in a short window (brute force).
2. Successful login after many failures (possible success).
3. A single account logging in from two countries within minutes (impossible travel).
4. Spikes in 404/403 responses (directory discovery).
5. New listening port or new admin account creation.
6. Outbound traffic to a newly registered domain.

## Method

Start from the alert, pivot on an identifier (IP, user, request ID), build a timeline, and record what you ruled out. Use the Log Investigation lab in this app to practise parsing and scoring a synthetic incident.

## Noise control

Tune thresholds with real baselines. A rule that fires 500 times a day will be ignored — which is exactly what an attacker wants.`,
            contentMl: `## കാണുന്ന ഫോർമാറ്റുകൾ

- **Auth ലോഗ്**: \`Failed password for invalid user admin from 203.0.113.9\`
- **വെബ് സെർവർ**: \`"GET /admin HTTP/1.1" 404 512\`
- **JSON ആപ്ലിക്കേഷൻ ലോഗ്**: \`{"level":"warn","event":"login_failed"}\`

## എഴുതേണ്ട ഡിറ്റക്ഷനുകൾ

1. ചെറിയ സമയത്തിൽ ഒരു IP-യിൽ നിന്ന് ധാരാളം പരാജയപ്പെട്ട ലോഗിനുകൾ.
2. ധാരാളം പരാജയങ്ങൾക്ക് ശേഷം വിജയകരമായ ലോഗിൻ.
3. മിനിറ്റുകൾക്കുള്ളിൽ രണ്ട് രാജ്യങ്ങളിൽ നിന്ന് ഒരേ അക്കൗണ്ട്.
4. 404/403 പ്രതികരണങ്ങളിലെ വർദ്ധനവ്.
5. പുതിയ ലിസണിംഗ് പോർട്ട് അല്ലെങ്കിൽ പുതിയ അഡ്മിൻ അക്കൗണ്ട്.
6. പുതിയതായി രജിസ്റ്റർ ചെയ്ത ഡൊമെയ്നിലേക്കുള്ള ഔട്ട്ബൗണ്ട് ട്രാഫിക്.

## രീതി

അലേർട്ടിൽ നിന്ന് തുടങ്ങി ഐഡന്റിഫയറിൽ (IP, ഉപയോക്താവ്, റിക്വസ്റ്റ് ID) പിവറ്റ് ചെയ്ത് ടൈംലൈൻ നിർമ്മിക്കുക. ഒഴിവാക്കിയത് രേഖപ്പെടുത്തുക.`,
            exerciseEn: 'Use the Log Investigation lab: identify the attacker IP, the successful login time and one indicator of lateral movement.',
            exerciseMl: 'ലോഗ് ഇൻവെസ്റ്റിഗേഷൻ ലാബ് ഉപയോഗിക്കുക: ആക്രമണകാരന്റെ IP, വിജയകരമായ ലോഗിൻ സമയം, ലാറ്ററൽ മൂവ്‌മെന്റിന്റെ ഒരു സൂചന എന്നിവ കണ്ടെത്തുക.',
            revisionEn: '- Parse, pivot, build a timeline\n- Detect failure spikes and impossible travel\n- Tune rules to keep signal meaningful',
            revisionMl: '- പാഴ്സ്, പിവറ്റ്, ടൈംലൈൻ\n- പരാജയ വർദ്ധനവും അസാധ്യ യാത്രയും കണ്ടെത്തുക\n- സിഗ്നൽ നിലനിർത്താൻ റൂളുകൾ ട്യൂൺ ചെയ്യുക',
            minutes: 17,
          },
          {
            slug: 'incident-response',
            titleEn: 'Incident response lifecycle',
            titleMl: 'ഇൻസിഡന്റ് റെസ്പോൺസ് ജീവിതചക്രം',
            objectivesEn: '- Apply prepare, identify, contain, eradicate, recover, learn\n- Preserve evidence correctly\n- Communicate during an incident',
            objectivesMl: '- തയ്യാറെടുപ്പ്, തിരിച്ചറിയൽ, നിയന്ത്രണം, നീക്കം, പുനഃസ്ഥാപനം, പഠനം എന്നിവ പ്രയോഗിക്കുക\n- തെളിവുകൾ ശരിയായി സംരക്ഷിക്കുക\n- ഇൻസിഡന്റിനിടയിൽ ആശയവിനിമയം ചെയ്യുക',
            contentEn: `## Six phases

1. **Prepare** — contacts, playbooks, backups, logging, access to systems.
2. **Identify** — confirm the incident, scope it, assign a lead and severity.
3. **Contain** — isolate affected hosts, disable compromised accounts, block indicators. Prefer network isolation over shutdown so memory evidence survives.
4. **Eradicate** — remove malware, close the entry vector, patch.
5. **Recover** — restore from verified backups, monitor closely for reinfection.
6. **Learn** — timeline, root cause, control gaps, and concrete actions with owners.

## Evidence handling

Capture memory and disk images before rebuilding, record hashes, keep a chain-of-custody log, and work on copies. Do not delete logs.

## Communication

One incident lead, one communication channel, regular updates with facts only. Do not speculate about attribution in public. Notify regulators and customers according to legal requirements and timelines.

## Common failure

Rebuilding the server without finding the entry point. If the attacker used a stolen credential, the rebuild is compromised again within hours. Always ask "how did they get in?" before "how do we clean up?".`,
            contentMl: `## ആറ് ഘട്ടങ്ങൾ

1. **തയ്യാറെടുപ്പ്** — കോൺടാക്റ്റുകൾ, പ്ലേബുക്കുകൾ, ബാക്കപ്പുകൾ, ലോഗിംഗ്.
2. **തിരിച്ചറിയൽ** — സ്ഥിരീകരിക്കുക, സ്കോപ്പ് ചെയ്യുക, ലീഡിനെയും തീവ്രതയും നിശ്ചയിക്കുക.
3. **നിയന്ത്രണം** — ബാധിത ഹോസ്റ്റുകൾ വേർതിരിക്കുക, അക്കൗണ്ടുകൾ ഡിസേബിൾ ചെയ്യുക. മെമ്മറി തെളിവ് നിലനിർത്താൻ ഷട്ട്ഡൗണിനേക്കാൾ നെറ്റ്‌വർക്ക് ഐസൊലേഷൻ.
4. **നീക്കം** — മാൽവെയർ ഒഴിവാക്കുക, പ്രവേശന വഴി അടയ്ക്കുക, പാച്ച് ചെയ്യുക.
5. **പുനഃസ്ഥാപനം** — പരിശോധിച്ച ബാക്കപ്പിൽ നിന്ന് റിസ്റ്റോർ, വീണ്ടും ബാധിക്കുന്നുണ്ടോ എന്ന് നിരീക്ഷിക്കുക.
6. **പഠനം** — ടൈംലൈൻ, റൂട്ട് കോസ്, നിയന്ത്രണ വിടവുകൾ, ഉത്തരവാദിത്വത്തോടെയുള്ള പ്രവർത്തനങ്ങൾ.

## തെളിവ് കൈകാര്യം

റീബിൽഡിന് മുമ്പ് മെമ്മറിയും ഡിസ്ക് ഇമേജുകളും എടുക്കുക, ഹാഷുകൾ രേഖപ്പെടുത്തുക, ചെയിൻ-ഓഫ്-കസ്റ്റഡി ലോഗ് സൂക്ഷിക്കുക, പകർപ്പുകളിൽ പ്രവർത്തിക്കുക. ലോഗുകൾ ഇല്ലാതാക്കരുത്.

## സാധാരണ പരാജയം

പ്രവേശന വഴി കണ്ടെത്താതെ സെർവർ റീബിൽഡ് ചെയ്യുന്നത്. മോഷ്ടിച്ച ക്രെഡൻഷ്യൽ ഉപയോഗിച്ചിട്ടുണ്ടെങ്കിൽ മണിക്കൂറുകൾക്കുള്ളിൽ വീണ്ടും ബാധിക്കും.`,
            exerciseEn: 'Write a one-page incident playbook for "suspicious admin login": who is called, how you contain, what evidence you capture, and how you decide to recover.',
            exerciseMl: '"സംശയാസ്പദ അഡ്മിൻ ലോഗിൻ" എന്നതിന് ഒരു പേജ് പ്ലേബുക്ക് എഴുതുക: ആരെ വിളിക്കും, എങ്ങനെ നിയന്ത്രിക്കും, എന്ത് തെളിവ് ശേഖരിക്കും, പുനഃസ്ഥാപനം എങ്ങനെ തീരുമാനിക്കും.',
            revisionEn: '- Prepare, identify, contain, eradicate, recover, learn\n- Preserve evidence; isolate rather than shut down\n- Find the entry vector before rebuilding',
            revisionMl: '- തയ്യാറെടുപ്പ്, തിരിച്ചറിയൽ, നിയന്ത്രണം, നീക്കം, പുനഃസ്ഥാപനം, പഠനം\n- തെളിവ് സംരക്ഷിക്കുക; ഷട്ട്ഡൗണിനേക്കാൾ ഐസൊലേഷൻ\n- റീബിൽഡിന് മുമ്പ് പ്രവേശന വഴി കണ്ടെത്തുക',
            minutes: 18,
          },
        ],
      },
      {
        titleEn: 'Hardening',
        titleMl: 'ഹാർഡനിംഗ്',
        summaryEn: 'Baselines and measurable security.',
        summaryMl: 'ബേസ്‌ലൈനുകളും അളക്കാവുന്ന സുരക്ഷയും.',
        lessons: [
          {
            slug: 'hardening-baseline',
            titleEn: 'A hardening baseline for a Linux server',
            titleMl: 'Linux സെർവറിനുള്ള ഹാർഡനിംഗ് ബേസ്‌ലൈൻ',
            objectivesEn: '- Apply a repeatable server baseline\n- Remove unnecessary services\n- Verify changes instead of assuming them',
            objectivesMl: '- ആവർത്തിക്കാവുന്ന സെർവർ ബേസ്‌ലൈൻ പ്രയോഗിക്കുക\n- അനാവശ്യ സർവീസുകൾ നീക്കുക\n- മാറ്റങ്ങൾ ഊഹിക്കാതെ പരിശോധിക്കുക',
            contentEn: `## Baseline checklist

1. **Minimal install** — remove unused packages and services. Every service is an attack surface.
2. **Updates** — unattended security updates enabled; kernel and runtime patched.
3. **SSH** — key-only authentication, no root login, non-default port optional (not a real control), fail2ban or equivalent rate limiting.
4. **Accounts** — no shared accounts, sudo with individual users, disable dormant accounts, strong password policy plus MFA where possible.
5. **Firewall** — default deny inbound, allow only required ports, restrict admin ports to a VPN or allow-list.
6. **Services** — bind databases and internal APIs to localhost/private network; disable directory listing.
7. **TLS** — valid certificate, TLS 1.2+, HSTS, modern ciphers.
8. **Logging** — auth and web logs shipped off-box, retention defined, alerts on failures.
9. **Backups** — encrypted, tested restore, one offline copy.
10. **Monitoring** — uptime, disk, CPU, new listening ports, file integrity for critical paths.

## Verify, do not assume

After each change, verify with a command: \`ss -tlnp\`, \`sudo sshd -T\`, \`curl -sI\`, \`systemctl status\`. Document the before/after. An unverified hardening step is a guess.

## Measure

Track: patch latency, percentage of hosts with MFA, open ports per host, backup restore success, mean time to detect. Numbers expose drift; opinions hide it.`,
            contentMl: `## ബേസ്‌ലൈൻ ചെക്ക്ലിസ്റ്റ്

1. **മിനിമൽ ഇൻസ്റ്റാൾ** — ഉപയോഗിക്കാത്ത പാക്കേജുകളും സർവീസുകളും നീക്കുക.
2. **അപ്ഡേറ്റുകൾ** — ഓട്ടോമാറ്റിക് സുരക്ഷാ അപ്ഡേറ്റുകൾ.
3. **SSH** — കീ മാത്രം, റൂട്ട് ലോഗിൻ വേണ്ട, റേറ്റ് ലിമിറ്റിംഗ്.
4. **അക്കൗണ്ടുകൾ** — പങ്കിട്ട അക്കൗണ്ടുകൾ വേണ്ട, ഓരോർക്കും sudo, നിർജ്ജീവ അക്കൗണ്ടുകൾ ഡിസേബിൾ.
5. **ഫയർവാൾ** — ഡിഫോൾട്ട് ഡിനൈ, ആവശ്യമുള്ള പോർട്ടുകൾ മാത്രം, അഡ്മിൻ പോർട്ടുകൾ VPN/അലവൻസ് ലിസ്റ്റിൽ.
6. **സർവീസുകൾ** — ഡാറ്റാബേസുകൾ ലോക്കൽഹോസ്റ്റിൽ/സ്വകാര്യ നെറ്റ്‌വർക്കിൽ.
7. **TLS** — സാധുവായ സർട്ടിഫിക്കറ്റ്, TLS 1.2+, HSTS.
8. **ലോഗിംഗ്** — ഓഫ്-ബോക്സ് ലോഗുകൾ, റിട്ടൻഷൻ, അലേർട്ടുകൾ.
9. **ബാക്കപ്പ്** — എൻക്രിപ്റ്റ് ചെയ്തത്, ടെസ്റ്റ് ചെയ്ത റിസ്റ്റോർ, ഒരു ഓഫ്‌ലൈൻ പകർപ്പ്.
10. **മോണിറ്ററിംഗ്** — അപ്ടൈം, ഡിസ്ക്, CPU, പുതിയ പോർട്ടുകൾ, ഫയൽ ഇന്റഗ്രിറ്റി.

## ഊഹിക്കരുത്, പരിശോധിക്കുക

ഓരോ മാറ്റത്തിനും ശേഷം കമാൻഡ് ഉപയോഗിച്ച് പരിശോധിക്കുക: \`ss -tlnp\`, \`sudo sshd -T\`, \`curl -sI\`, \`systemctl status\`. മുമ്പും ശേഷവും രേഖപ്പെടുത്തുക.`,
            exerciseEn: 'Pick one server or VM you own and complete five baseline items. Record the verification command and output for each.',
            exerciseMl: 'നിങ്ങളുടെ ഒരു സെർവർ അല്ലെങ്കിൽ VM തിരഞ്ഞെടുത്ത് അഞ്ച് ബേസ്‌ലൈൻ കാര്യങ്ങൾ പൂർത്തിയാക്കുക. ഓരോന്നിനും പരിശോധന കമാൻഡും ഔട്ട്പുട്ടും രേഖപ്പെടുത്തുക.',
            revisionEn: '- Minimal services, patched, key-only SSH\n- Default-deny firewall; private databases\n- Verify each step and measure drift',
            revisionMl: '- കുറഞ്ഞ സർവീസുകൾ, പാച്ച് ചെയ്തത്, കീ-മാത്രം SSH\n- ഡിഫോൾട്ട്-ഡിനൈ ഫയർവാൾ; സ്വകാര്യ ഡാറ്റാബേസുകൾ\n- ഓരോ ഘട്ടവും പരിശോധിച്ച് അളക്കുക',
            minutes: 18,
          },
        ],
      },
    ],
    quiz: {
      titleEn: 'Defensive operations assessment',
      titleMl: 'പ്രതിരോധ പ്രവർത്തന മൂല്യനിർണ്ണയം',
      passScore: 70,
      questions: [
        {
          promptEn: 'Which is the best containment action for a possibly compromised server?',
          promptMl: 'ബാധിക്കപ്പെട്ടേക്കാവുന്ന സെർവറിന് ഏറ്റവും നല്ല നിയന്ത്രണ നടപടി?',
          optionsEn: ['Immediately wipe the disk', 'Isolate it on the network and capture evidence', 'Ignore it', 'Post the logs publicly'],
          optionsMl: ['ഉടൻ ഡിസ്ക് മായ്ക്കുക', 'നെറ്റ്‌വർക്കിൽ വേർതിരിച്ച് തെളിവ് ശേഖരിക്കുക', 'അവഗണിക്കുക', 'ലോഗുകൾ പൊതുവായി പോസ്റ്റ് ചെയ്യുക'],
          correctIndex: 1,
          explanationEn: 'Isolation stops spread while preserving memory and disk evidence.',
          explanationMl: 'ഐസൊലേഷൻ വ്യാപനം തടയുന്നു, തെളിവ് സംരക്ഷിക്കുന്നു.',
        },
        {
          promptEn: 'What should you do before rebuilding a compromised host?',
          promptMl: 'ബാധിത ഹോസ്റ്റ് റീബിൽഡ് ചെയ്യുന്നതിന് മുമ്പ് എന്ത് ചെയ്യണം?',
          optionsEn: ['Delete logs', 'Find the entry vector and preserve evidence', 'Disable backups', 'Change nothing'],
          optionsMl: ['ലോഗുകൾ ഇല്ലാതാക്കുക', 'പ്രവേശന വഴി കണ്ടെത്തി തെളിവ് സംരക്ഷിക്കുക', 'ബാക്കപ്പുകൾ ഡിസേബിൾ ചെയ്യുക', 'ഒന്നും മാറ്റരുത്'],
          correctIndex: 1,
          explanationEn: 'Otherwise the same entry point recompromises the rebuilt host.',
          explanationMl: 'അല്ലെങ്കിൽ അതേ വഴി വീണ്ടും ബാധിക്കും.',
        },
        {
          promptEn: 'Which metric best shows patch discipline?',
          promptMl: 'പാച്ച് അച്ചടക്കം കാണിക്കുന്ന മെട്രിക്?',
          optionsEn: ['Number of employees', 'Median days from advisory to patch', 'Website visits', 'Number of firewalls'],
          optionsMl: ['ജീവനക്കാരുടെ എണ്ണം', 'അഡ്വൈസറി മുതൽ പാച്ച് വരെ ശരാശരി ദിവസങ്ങൾ', 'വെബ്സൈറ്റ് സന്ദർശനങ്ങൾ', 'ഫയർവാളുകളുടെ എണ്ണം'],
          correctIndex: 1,
          explanationEn: 'Patch latency is measurable and directly tied to exposure.',
          explanationMl: 'പാച്ച് ലാറ്റൻസി അളക്കാം, എക്സ്പോഷറുമായി നേരിട്ട് ബന്ധപ്പെട്ടതാണ്.',
        },
      ],
    },
  },
];
