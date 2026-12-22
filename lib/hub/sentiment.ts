export type Sentiment = "positive" | "unsure" | "negative" | "optout";

// Order matters: opt-out beats negative beats positive.
const OPT_OUT = /\b(stop|stopall|unsubscribe|unsub|opt[\s-]?out|remove me|take me off|cancel|quit|end)\b/i;
const NEGATIVE =
  /\b(no+|nope|nah|not interested|no thanks?|no thank you|pass|wrong (number|person)|don'?t (text|contact|message)|leave me alone|who is this|scam|spam|lose my number|f+u+c*k+|fuck|sh[i1]t|go away|not (buying|investing|looking)|won'?t work|not for me|too (much|high|expensive)|i'?m good|all set|not (right )?now|not at this time|maybe later)\b/i;
const POSITIVE =
  /\b(yes+|yeah|yep|yup|sure|interested|send( it| me| over| info| details)?|details|info|more info|address|addy|price|asking|how much|what'?s the|numbers|arv|comps|pics|photos|pictures|video|call me|available|still available|i'?m in|let'?s talk|let me know|where( is| at)?|location|zip|beds?|baths?|sq ?ft|rehab|repairs|offer|cash|close|walk ?through|showing|see it|lockbox|access|emd)\b/i;

/** Rule-based read of a buyer's text reply (no AI). */
export function classify(text: string): Sentiment {
  const t = text.trim();
  if (OPT_OUT.test(t)) return "optout";
  if (NEGATIVE.test(t)) return "negative";
  if (POSITIVE.test(t) || /\?\s*$/.test(t) || /^(y|ok|okay|k|👍|🔥)\W*$/i.test(t)) return "positive";
  return "unsure";
}
