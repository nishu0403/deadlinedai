'use strict';
// "Check before you pay" v0.2 (Dec 25, 2026: wallet/OTP/APK/MoEST-claim rules;
// Dec 26 live-sample gaps: "via eSewa to our personal number", "do not tell
// anyone", "expires in 2 hours" now flag) — deterministic, text-only rules.
// Source rules: docs/checker-rules-draft.md (Dec 24, 2026).
// This checks only the pasted text. It cannot verify a consultancy's
// registration, an institute's accreditation, or a scholarship's current
// eligibility — those need the official sources named per rule. A rule
// that does not trigger is UNKNOWN, never "safe": absence of a phrase in
// a sales pitch is not evidence about the offer behind it.

const RULES = [
  { id: 'R01', severity: 'STOP',
    pattern: /\b(guaranteed?\s+visa|100\s*%\s*visa|visa\s+(guaranteed|success\s+guaranteed)|visa\s+guarantee|pakka\s+visa|visa\s+pakka)/i,
    negated: /(cannot|can't|can not|no one can|nobody can|never|not)\s*$/i,
    message: 'Nobody can guarantee a visa. Visa decisions belong to the embassy, not the consultancy. Ask them to remove this claim in writing.',
    check: 'Ask the consultancy to confirm the claim in writing; keep the offer text or chat screenshot.' },
  { id: 'R02', severity: 'STOP',
    pattern: /\b(guaranteed?\s+scholarship|scholarship\s+(guaranteed|confirmed)|definitely\s+get\s+the\s+scholarship)/i,
    negated: /(cannot|can't|can not|no one can|nobody can|never|not)\s*$/i,
    message: 'Scholarships are decided by the funder, not the consultancy. A "guaranteed" scholarship is a red flag.',
    check: 'Ask for the scholarship name and funder, then read the funder\'s own page.' },
  { id: 'R03', severity: 'STOP',
    pattern: /\b(commonwealth\s+scholarships?|fulbright[-\s]?nehru)\b/i,
    message: 'This scholarship\'s own rules may not allow Nepali applicants, or may not allow agents to sell it. Check the funder\'s official website before paying anything.',
    check: 'Funder\'s official eligibility page, re-checked today — rules change yearly, do not rely on memory.' },
  { id: 'R04', severity: 'STOP',
    pattern: /\b(scholarship|seat\s+booking)\s+(fee|charge)[^.]{0,60}\b(to\s+us|to\s+our\s+office|pay\s+us|our\s+account)\b/i,
    message: 'Real scholarships don\'t charge you to apply through an agent. Money should go to the institution, with a receipt in the institution\'s name.',
    check: 'Payment instructions in the offer; whose name is on the receipt and the bank account?' },
  { id: 'R05', severity: 'STOP',
    pattern: /\b(pay\s+in\s+cash|cash\s+only|personal\s+(bank\s+)?(account|number|wallet)|qr\s+in\s+my\s+name|wallet\s+in\s+my\s+name)\b/i,
    message: 'Pay only to an account in the institution\'s or registered company\'s name, and get an official receipt. Cash or personal accounts are a red flag.',
    check: 'Account name in the offer; company registration; sample receipt.' },
  { id: 'R07', severity: 'CAUTION',
    pattern: /\b(not\s+(yet\s+)?(renewed|accredited)|renewal\s+(is\s+)?(processing|coming|pending)|accreditation\s+(processing|pending))\b/i,
    message: 'An unrenewed consultancy is a risk. Ask for proof of current renewal before paying.',
    check: 'MoEST published list and the renewal certificate — check them yourself.' },
  { id: 'R10', severity: 'CAUTION',
    pattern: /\b(no\s+(written\s+)?contract|verbal\s+(only|agreement|promise)|trust\s+us,?\s+no\s+paperwork)\b/i,
    message: 'Never pay on verbal promises. Ask for a written agreement listing services, fees, refund rules, and what happens if the visa or scholarship fails.',
    check: 'Draft contract; if they refuse, keep that refusal in chat or email.' },
  { id: 'R11', severity: 'CAUTION',
    pattern: /\b(non[-\s]?refundable\s+under\s+any|no\s+refund(s)?\s+(at\s+all|under\s+any|whatsoever)|fees?\s+(are\s+)?non[-\s]?refundable)\b/i,
    message: 'Ask in writing what you get back if the visa or admission fails. No refund policy = don\'t pay yet.',
    check: 'Written refund terms. Some institution application fees are genuinely non-refundable — distinguish those.' },
  { id: 'R12', severity: 'CAUTION',
    pattern: /\b(only\s+\d+\s+seats?\s+left|offer\s+expires\s+(today|in\s+\d+\s*(hours?|hrs?|minutes?|mins?))|expires\s+in\s+\d+\s*(hours?|hrs?|minutes?|mins?)|pay\s+within\s+24\s+hours|last\s+chance\s+today|hurry,?\s+seats?\s+filling|seats?\s+(are\s+)?limited|limited\s+seats?)\b/i,
    message: 'Urgency is a sales tactic. Real opportunities don\'t disappear in a day. Slow down and verify.',
    check: 'Does the deadline match the institute\'s official calendar? Screenshot the message with its date.' },
  { id: 'R13', severity: 'CAUTION',
    pattern: /\b(original\s+(passport|documents?|certificates?)|submit\s+your\s+passport|hand\s+over\s+your\s+(passport|originals?))\b/i,
    message: 'Never surrender original documents. Give copies, and keep your originals with you.',
    check: 'If documents were already taken, get a written receipt naming each one.' },
  { id: 'R14', severity: 'STOP',
    pattern: /\b((don'?t|do\s+not)\s+tell\s+(anyone|anybody)|keep\s+this\s+(offer\s+)?(private|secret|between\s+us)|(don'?t|do\s+not)\s+(ask|check\s+with)\s+(anyone|anybody|others|the\s+institute))\b/i,
    message: 'Secrecy requests are a classic fraud sign. Talk to family, your school, and the institute directly.',
    check: 'Screenshot the message.' },
  { id: 'R17', severity: 'STOP',
    pattern: /\b(scholarship|fully\s+funded|sponsorship)\b[\s\S]{0,120}?\b(repay|repayment|pay\s+back|installments?|emi)\b/i,
    message: 'Read the fine print. If you must repay it, it\'s a loan, not a scholarship. Don\'t sign until you understand the repayment.',
    check: 'Full contract text and loan terms, not the pitch summary.' },

  { id: 'R06', severity: 'CAUTION',
    pattern: /\b((moest|ministry of education( and sports)?|government|ministry)[-\s]?(approved|registered|accredited|recognized|recognised|licensed|certified)|(approved|registered|accredited|recognized|recognised|licensed)\s+(by\s+)?(the\s+)?(moest|ministry of education( and sports)?|government of nepal|nepal government))\b/i,
    message: 'A claim of MoEST or government approval in a pitch proves nothing by itself. This checker cannot verify registration. Ask for their registration/renewal number and check it yourself on the official MoEST list.',
    check: 'Registration number in writing, then the official MoEST published list — not a photo of a certificate they send you.' },
  { id: 'R21', severity: 'STOP',
    pattern: /\b(pay|send|transfer|deposit)\b[^.]{0,50}?\b(my|personal|mero)\s+(e-?sewa|khalti|ime\s*pay)\b|\b(mero|my|personal)\s+(e-?sewa|khalti|ime\s*pay)\b[^.]{0,50}?\b(pay|send|transfer|pathaunuhos|pathaunu|garnuhos|halnuhos)\b|\b(pay|send|transfer)\s+(to\s+)?(this|the following)\s+(e-?sewa|khalti|ime\s*pay)\s+(number|id|account)\b|\b(pay|send|transfer|pathaunuhos)\b[^.]{0,60}?\b(e-?sewa|khalti)\s+(number|id)\s*[:\-]?\s*9[678]\d{8}\b|\b(e-?sewa|khalti)\s+(number|id)\s*[:\-]?\s*9[678]\d{8}\b[^.]{0,60}?\b(pay|send|transfer|pathaunuhos|pathaunu)\b|\b(e-?sewa|khalti|ime\s*pay)\b[^.]{0,40}?\b(personal|my|mero|our)\s+(number|id|account|wallet)\b/i,
    negated: /(never|do not|don't|dont)\s*$/i,
    message: 'Money to a personal eSewa/Khalti wallet is hard to trace and harder to get back. Pay only a merchant/company account in the registered name, with an official receipt.',
    check: 'Whose name shows on the wallet before you confirm? Screenshot it. If it is a person, stop.' },
  { id: 'R22', severity: 'STOP',
    pattern: /\b(share|send|tell|give|forward)\s+(me|us|your|the)\b[^.]{0,35}?\b(otp|one[-\s]?time\s+(code|password)|verification code|pin|password)\b|\b(provide)\s+(me|us|your|the)\b[^.]{0,35}?\b(otp|one[-\s]?time\s+code|verification code)\b|\b(otp|verification code|pin)\b[^.]{0,40}?\b(pathaunuhos|pathaunu|dinus|bataunuhos)\b|\b(pathaunuhos|dinus|bataunuhos)\b[^.]{0,25}?\b(otp|code|pin)\b/i,
    negated: /(never|do not|don't|dont)\s*$/i,
    message: 'Nobody legitimate needs your OTP, PIN or password — not a consultancy, not a bank, not eSewa. Whoever asks is trying to get into your account. Do not share it.',
    check: 'Screenshot the ask. If you already shared a code, change your PIN/password now and call your bank/wallet provider.' },
  { id: 'R23', severity: 'STOP',
    pattern: /\b(install|download)\b[^.]{0,40}?\b(apk|\.apk)\b|\bapk\b[^.]{0,40}?\b(install|download)\b|\b(install|download|open)\b[^.]{0,40}?\b(anydesk|teamviewer|quicksupport|rustdesk)\b|\b(anydesk|teamviewer|quicksupport|rustdesk)\b[^.]{0,40}?\b(install|code|screen|share)\b|\bshare your screen\b[^.]{0,40}?\b(pay|payment|otp|bank|wallet)\b/i,
    negated: /(never|do not|don't|dont)\s*$/i,
    message: 'A real application does not need an APK from a chat link or remote control of your phone. Those are used to watch you type PINs and empty wallets. Install only from the official app store, and never share your screen for a payment.',
    check: 'Screenshot the link/message. If you installed it, uninstall, change wallet/bank PINs from a clean device.' },
  { id: 'R24', severity: 'STOP',
    pattern: /\b(guaranteed?\s+(pr|permanent residency|work permit|job|placement|employment)|100\s*%\s*(job|placement|pr|work permit)|pr\s+pakka|pakka\s+pr)\b/i,
    negated: /(cannot|can't|can not|no one can|nobody can|never|not)\s*$/i,
    message: 'PR, work permits and jobs are decided by governments and employers, not consultancies. A guarantee here is the same red flag as a guaranteed visa.',
    check: 'Ask them to put the guarantee and the refund-if-it-fails in a written contract. Watch what happens.' },
  { id: 'R25', severity: 'CAUTION',
    pattern: /\b(guaranteed?\s+(admission|offer letter|seat)|100\s*%\s*admission|admission\s+guaranteed)\b/i,
    negated: /(cannot|can't|can not|no one can|nobody can|never|not)\s*$/i,
    message: 'Admission is the institute\'s decision, and a "guaranteed" offer letter is often a conditional one with conditions buried in it. Read the actual letter from the institute, not the pitch.',
    check: 'The offer letter itself, on institute letterhead, with every condition listed. Verify with the institute directly.' },
  { id: 'R26', severity: 'CAUTION',
    pattern: /\b(pay|book|deposit|transfer)\b[^.]{0,35}?\b(today itself|aaja nai|right now|immediately|turant|within\s+\d+\s*(minutes?|mins?))\b|\b(price|fee)\s+(increases|goes up|will increase)\s+(tomorrow|from tomorrow)\b|\bbholi\b[^.]{0,35}?\b(price|fee)\b[^.]{0,20}?\bbadhcha\b|\b(pay|book|deposit)\b[^.]{0,35}?\bseat\s+sakiyo\b/i,
    message: 'Pressure to pay today itself, or a price that jumps tomorrow, is a sales tactic. A real deadline matches the institute\'s published calendar. Take a day and verify.',
    check: 'Does this deadline exist on the institute\'s own website? Screenshot the message with its date and time.' },
  { id: 'R27', severity: 'CAUTION',
    pattern: /\b(advance|booking amount|deposit|full\s+(tuition|payment|fee))\b[^.]{0,60}?\bbefore\b[^.]{0,40}?\b(offer letter|documents?|admission|application)\b|\bpay first\b[^.]{0,50}?\b(documents?|offer letter|later)\b|\bpahila paisa\b[^.]{0,40}?\b(pachi|documents?)\b/i,
    message: 'Paying an advance or booking amount before you have seen an offer letter or documents puts all the risk on you. Ask what exactly this money is for, whose account it goes to, and what you get back if nothing comes.',
    check: 'Written breakdown + refund terms before any advance. A small institute application fee with an institute receipt is different — that distinction should be on paper.' },
];

// R20 is structural, not a phrase: a pitch with no fee, no institute and
// no scholarship name gives nothing to verify.
function isVague(text) {
  const hasFee = /(rs\.?|npr|usd|\$|lakh|fee|tuition)/i.test(text);
  const hasName = /(university|college|institute|scholarship|program)/i.test(text);
  return text.trim().length < 40 || (!hasFee && !hasName);
}

function checkOffer(text) {
  const input = typeof text === 'string' ? text : '';
  const flags = [];
  for (const rule of RULES) {
    // First match that is not itself a warning: "never share your OTP"
    // and "we cannot guarantee a visa" are good signs, not red flags.
    let hit = null;
    for (const m of input.matchAll(new RegExp(rule.pattern.source, 'gi'))) {
      const before = input.slice(Math.max(0, m.index - 60), m.index);
      if (rule.negated && rule.negated.test(before)) continue;
      hit = m; break;
    }
    if (hit) flags.push({ id: rule.id, severity: rule.severity, matched: hit[0], message: rule.message, check: rule.check });
  }
  if (isVague(input)) {
    flags.push({ id: 'R20', severity: 'UNKNOWN', matched: null,
      message: 'The text doesn\'t give enough to check. Ask for the institute name, scholarship name, full fee breakdown, and refund policy in writing before paying.',
      check: 'Written details from the consultancy.' });
  }
  const stops = flags.filter(f => f.severity === 'STOP').length;
  const cautions = flags.filter(f => f.severity === 'CAUTION').length;
  // Overall is never "safe": no flags in the text still leaves every
  // registry/accreditation/eligibility question UNKNOWN.
  const verdict = stops ? 'STOP' : cautions ? 'CAUTION' : 'UNKNOWN';
  return {
    verdict,
    flags,
    checked_rules: RULES.map(r => r.id).concat('R20'),
    note: 'Text-only check (v0.2). It cannot verify MoEST registration, institute accreditation, or current scholarship eligibility — check those on the official sources named in each flag. No flag here is not a guarantee.',
  };
}

module.exports = { checkOffer, RULES };
