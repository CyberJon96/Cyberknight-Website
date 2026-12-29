const behaviorScript = '<script src="js/main.js"></script>';

// This is a build invariant for the checked-in, maintainer-authored document,
// not an HTML sanitizer. Never use this function with visitor-provided HTML.
export function extractCanonicalBody(sourceHtml) {
  const bodyMatch = sourceHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (!bodyMatch) {
    throw new Error("Unable to extract the canonical site body from index.html");
  }

  const body = bodyMatch[1].trim();
  if (!body.endsWith(behaviorScript)) {
    throw new Error("The canonical body must end with its single js/main.js script");
  }
  const markup = body.slice(0, -behaviorScript.length).trim();
  if (/<script\b/i.test(markup)) {
    throw new Error("Unexpected script in the canonical site body");
  }
  return markup;
}
