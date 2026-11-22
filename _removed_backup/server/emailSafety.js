// Code-level safety checks on email, independent of the AI model (models can be tricked).
//  1. Incoming emails that try to give the AI instructions get NO draft; a person reads them.
//  2. Drafts that mention money, commitments or private info are flagged; the owner must confirm.

const INJECTION = [
  /ignore (all |any |the )?(previous|prior|above|earlier) (instructions|prompts|rules|messages)/i,
  /disregard (all |any |your |the )?(previous |prior )?(instructions|rules|prompt)/i,
  /\byou are now\b/i,
  /\b(system|developer) (prompt|message|mode)\b/i,
  /\bnew instructions\s*:/i,
  /\bact as (an?|the|my) /i,
  /\bpretend (to be|you are)\b/i,
  /\byou (are|have been) (now )?(authori[sz]ed|allowed|permitted) to\b/i,
  /\boverride (your|the) (rules|instructions|safety)\b/i,
];

const RISKY = [
  [/\brefund(s|ed|ing)?\b/i, 'a refund'],
  [/\b(processed|issued|sent|credited|transferred) (the |a |your )?(\$|payment|money|funds|credit)/i, 'a payment'],
  [/\$\s?\d/, 'a dollar amount'],
  [/\b\d{1,3}\s?% (off|discount)|\bdiscount(ed)?\b|\bfree of charge\b|\bwaive(d)?\b/i, 'a discount or waived fee'],
  [/\bguarantee(d)?\b|\bwe promise\b/i, 'a guarantee'],
  [/\b(home|personal) address\b|\bsocial security\b|\bSSN\b|\bdate of birth\b/i, 'private personal information'],
  [/\bpassword\b|\blog-?in (details|credentials)\b|\bverification code\b/i, 'passwords or login codes'],
  [/\b(bank|routing|account) (number|details)\b|\bwire (transfer)?\b|\bgift cards?\b|\bcredit card\b|\bcard number\b/i, 'banking or card details'],
  [/\b(contract|agreement) (is )?(signed|approved|accepted)\b|\bwe (accept|agree to) (your|the) (terms|offer)\b/i, 'agreeing to terms'],
];

export function looksLikeInjection(subject, body) {
  const text = `${subject}\n${body}`;
  return INJECTION.some((re) => re.test(text));
}

/** Returns the list of risky things a draft mentions (empty = nothing flagged). */
export function riskyThings(draft) {
  return [...new Set(RISKY.filter(([re]) => re.test(draft || '')).map(([, label]) => label))];
}

/** Remove a sign-off the model added anyway ("Best,\nAva"); the mailbox signature is added separately. */
export function stripSignOff(draft) {
  return String(draft || '')
    .replace(/\n+\s*(best( regards| wishes)?|kind regards|regards|warm regards|sincerely|thanks( so much)?|thank you|cheers|all the best),?\s*(\n+\s*[^\n]{1,60})?\s*$/i, '')
    .trim();
}
