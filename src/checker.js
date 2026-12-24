'use strict';
// "Check before you pay" v0.1 — deterministic, text-only red-flag rules.
// Source rules: docs/checker-rules-draft.md (Dec 24, 2026).
// This checks only the pasted text. It cannot verify a consultancy's
// registration, an institute's accreditation, or a scholarship's current
// eligibility — those need the official sources named per rule. A rule
// that does not trigger is UNKNOWN, never "safe": absence of a phrase in
// a sales pitch is not evidence about the offer behind it.

const RULES = [
  { id: 'R01', severity: 'STOP',
    pattern: /\b(guaranteed?\s+visa|100\s*%\s*visa|visa\s+(guaranteed|success\s+guaranteed)|visa\s+guarantee)/i,
    message: 'Nobody can guarantee a visa. Visa decisions belong to the embassy, not the consultancy. Ask them to remove this claim in writing.',
    check: 'Ask the consultancy to confirm the claim in writing; keep the offer text or chat screenshot.' },
  { id: 'R02', severity: 'STOP',
    pattern: /\b(guaranteed?\s+scholarship|scholarship\s+(guaranteed|confirmed)|definitely\s+get\s+the\s+scholarship)/i,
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
    pattern: /\b(pay\s+in\s+cash|cash\s+only|personal\s+(bank\s+)?account|qr\s+in\s+my\s+name|wallet\s+in\s+my\s+name)\b/i,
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
    pattern: /\b(only\s+\d+\s+seats?\s+left|offer\s+expires\s+today|pay\s+within\s+24\s+hours|last\s+chance\s+today|hurry,?\s+seats?\s+filling)\b/i,
    message: 'Urgency is a sales tactic. Real opportunities don\'t disappear in a day. Slow down and verify.',
    check: 'Does the deadline match the institute\'s official calendar? Screenshot the message with its date.' },
  { id: 'R13', severity: 'CAUTION',
    pattern: /\b(original\s+(passport|documents?|certificates?)|submit\s+your\s+passport|hand\s+over\s+your\s+(passport|originals?))\b/i,
    message: 'Never surrender original documents. Give copies, and keep your originals with you.',
    check: 'If documents were already taken, get a written receipt naming each one.' },
  { id: 'R14', severity: 'STOP',
    pattern: /\b(don'?t\s+tell\s+anyone|keep\s+this\s+(offer\s+)?(private|secret|between\s+us)|don'?t\s+(ask|check\s+with)\s+(anyone|others|the\s+institute))\b/i,
    message: 'Secrecy requests are a classic fraud sign. Talk to family, your school, and the institute directly.',
    check: 'Screenshot the message.' },
  { id: 'R17', severity: 'STOP',
    pattern: /\b(scholarship|fully\s+funded|sponsorship)\b[\s\S]{0,120}?\b(repay|repayment|pay\s+back|installments?|emi)\b/i,
    message: 'Read the fine print. If you must repay it, it\'s a loan, not a scholarship. Don\'t sign until you understand the repayment.',
    check: 'Full contract text and loan terms, not the pitch summary.' },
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
    const m = input.match(rule.pattern);
    if (m) flags.push({ id: rule.id, severity: rule.severity, matched: m[0], message: rule.message, check: rule.check });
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
    note: 'Text-only check (v0.1). It cannot verify MoEST registration, institute accreditation, or current scholarship eligibility — check those on the official sources named in each flag. No flag here is not a guarantee.',
  };
}

module.exports = { checkOffer, RULES };
