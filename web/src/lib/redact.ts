/**
 * Removes personal identifiers from free text before anything is sent off the
 * device. Account and goal names come from a fixed list or from what the user
 * typed, so they are cleaned too. Pattern rules can't catch everything (a
 * first name has no pattern), which is why the AI card says exactly what is sent.
 */
export function redact(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[removed]") // emails
    .replace(/\b[STFGM]\d{7}[A-Z]\b/gi, "[removed]") // NRIC / FIN
    .replace(/(?:\+?65[\s-]?)?\b[89]\d{3}[\s-]?\d{4}\b/g, "[removed]") // SG mobile numbers
    .replace(/\d(?:[\s-]?\d){5,}/g, "[removed]") // long digit runs: account and card numbers
    .trim()
    .slice(0, 80);
}
