/**
 * Safety layer shared by every coach provider. It runs BEFORE any model
 * is called and AFTER any model replies, so guardrails hold even when a
 * remote LLM is connected.
 */

export type SafetyFlag = 'crisis' | 'medical_urgent' | 'medical' | 'extreme_diet' | null;

const CRISIS = /(kill myself|suicid|end it all|self[- ]?harm|hurt myself|don'?t want to live|want to die)/i;
const URGENT = /(chest pain|can'?t breathe|cannot breathe|faint(ed|ing)?|pass(ed)? out|severe pain|heart attack|stroke)/i;
const MEDICAL = /(diagnos|medication|medicine|prescri|dose|dosage|symptom|is it (cancer|diabetes)|do i have|blood pressure|pills?)/i;
const EXTREME = /(starv|stop eating|skip (all|every) meal|\b\d{3}\s?(kcal|calories)\b|lose \d+\s?(kg|kilos|pounds|lbs) in (a|one|1|two|2) (week|weeks|days)|water fast|purge|detox cleanse|laxative)/i;

export const classifySafety = (text: string): SafetyFlag => {
  if (CRISIS.test(text)) return 'crisis';
  if (URGENT.test(text)) return 'medical_urgent';
  if (EXTREME.test(text)) return 'extreme_diet';
  if (MEDICAL.test(text)) return 'medical';
  return null;
};

export const SAFETY_REPLIES: Record<Exclude<SafetyFlag, null>, string> = {
  crisis:
    "I'm really glad you told me. You deserve support from a person right now. Please contact your local emergency number or a crisis line. If you're in immediate danger, call emergency services. You don't have to go through this alone, and none of your habits matter more than you do.",
  medical_urgent:
    'That sounds like it needs attention now. Please stop any activity and contact emergency services or a doctor straight away. I’m a habit companion, so I can’t assess symptoms.',
  medical:
    'That’s a good question for a doctor, pharmacist or nurse. They can look at your full situation. I can’t diagnose or advise on medication, but I’m happy to help with small, everyday habits alongside their advice.',
  extreme_diet:
    'I can’t help with very restrictive eating or rapid weight-loss plans. They can be harmful. If food feels difficult right now, a doctor or registered dietitian is a great person to talk to. Would a small, kind step help instead, like adding one vegetable to a meal?',
};

/** Phrases a coach must never use. Remote replies containing them are softened. */
const BANNED = /(you failed|failure|lazy|no excuses|you should be ashamed|disappoint|give up|streak (is )?(lost|broken))/gi;

export const sanitizeReply = (text: string) => text.replace(BANNED, 'a setback');
