/**
 * GET /api/check?path=/en/job-list/embed?apiKey=...
 *
 * Asks Truepick for one embed page and reports what it answered: the HTTP
 * status, which websites Truepick lets show the page in a frame, and what the
 * page contains. A browser gives no reason for an empty frame, and a page
 * cannot read another site's response headers, so this runs on the server.
 *
 * It only ever calls Truepick's embed pages: the path must match PATH_RULE and
 * the host is fixed, so it cannot be used to fetch anything else.
 */

const TRUEPICK = "https://app.truepick.ai";

const JOB_ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PATH_RULE = new RegExp(
  "^/(en|ar)/job-list(/" + JOB_ID + ")?/embed(\\?[A-Za-z0-9_=&%.-]{0,200})?$"
);

/** Titles the embed pages show, in English and Arabic. */
const TITLES = {
  unavailable: ["Embed unavailable", "التضمين غير متوفر"],
  "rate-limited": ["Too many requests", "طلبات كثيرة جداً"],
  closed: ["No longer accepting applications", "لم تعد تستقبل طلبات التقديم"],
  list: ["Available Positions", "الوظائف المتاحة"],
};

/** The text a visitor would read: no scripts, styles or tags. */
function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}

/** What the page turned out to be. */
function describeContent(html) {
  const text = visibleText(html);
  const shows = (kind) => TITLES[kind].some((title) => text.includes(title));
  if (shows("unavailable")) return "unavailable";
  if (shows("rate-limited")) return "rate-limited";
  if (shows("closed")) return "closed";
  if (html.includes('id="apply-form"')) return "job";
  if (shows("list")) return "list";
  return "unknown";
}

/** The `frame-ancestors` sources of a CSP header, or null when it has none. */
function frameAncestors(csp) {
  const directive = (csp || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.toLowerCase().startsWith("frame-ancestors"));
  if (!directive) return null;
  return directive.split(/\s+/).slice(1);
}

/** Would a browser show the page in a frame on `siteHost`? */
function mayFrame(sources, xFrameOptions, siteHost) {
  if (xFrameOptions) return false;
  if (sources === null) return true;
  return sources.some((source) => {
    if (source === "*") return true;
    const host = source.replace(/^https?:\/\//, "").toLowerCase();
    if (host.startsWith("*.")) return siteHost.endsWith(host.slice(1));
    return host === siteHost;
  });
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const path = typeof req.query.path === "string" ? req.query.path : "";
  if (!PATH_RULE.test(path)) {
    res.status(400).json({ error: "Not a Truepick embed path" });
    return;
  }

  const forwarded = req.headers["x-forwarded-host"] || req.headers.host || "";
  const siteHost = String(forwarded).split(",")[0].trim().toLowerCase();

  try {
    const response = await fetch(TRUEPICK + path, {
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
    });
    if (!response.url.startsWith(TRUEPICK + "/")) {
      res.status(502).json({ error: "Truepick sent the request elsewhere" });
      return;
    }
    const sources = frameAncestors(response.headers.get("content-security-policy"));
    const xFrameOptions = response.headers.get("x-frame-options");
    const html = await response.text();

    res.status(200).json({
      status: response.status,
      frameAncestors: sources === null ? null : sources.join(" "),
      xFrameOptions,
      siteHost,
      allowedHere: mayFrame(sources, xFrameOptions, siteHost),
      content: describeContent(html),
    });
  } catch (_error) {
    res.status(502).json({ error: "Could not reach Truepick" });
  }
};
