/* Injects the shared RS theme (css/rs-site.css + js/rs-site.js) into every
   legacy page under www.swiftpack.in so the header dropdown / mobile menu
   works site-wide. Idempotent: pages already containing rs-site.css are
   skipped. Run: node tools/inject-theme.js */
const fs = require("fs");
const path = require("path");

const siteDir = path.join(__dirname, "..", "www.swiftpack.in");
const CSS_TAG = '<link rel="stylesheet" href="css/rs-site.css">';
const JS_TAG = '<script src="js/rs-site.js"></script>';

let updated = [], skipped = [];
for (const file of fs.readdirSync(siteDir).filter((f) => f.endsWith(".html"))) {
  const full = path.join(siteDir, file);
  let html = fs.readFileSync(full, "utf8");
  const reason = (r) => skipped.push(file + " (" + r + ")");
  if (file === "index.html") { reason("new homepage, already themed"); continue; }
  if (!/class\s*=\s*["'][^"']*\bnavct\b/i.test(html)) { reason("no .navct header — stray snippet page"); continue; }
  if (!/<\/head>/i.test(html) || !/<\/body>/i.test(html)) { reason("missing </head> or </body>"); continue; }
  if (html.includes("rs-site.css")) { reason("already themed"); continue; }

  html = html.replace(/,\s*maximum-scale\s*=\s*1(\.0)?/gi, ""); // accessibility
  html = html.replace(/<\/head>/i, CSS_TAG + "\n</head>");
  html = html.replace(/<\/body>/i, JS_TAG + "\n</body>");
  fs.writeFileSync(full, html, "utf8");
  updated.push(file);
}
console.log("Updated (" + updated.length + "):\n  " + updated.join("\n  "));
console.log("\nSkipped (" + skipped.length + "):\n  " + skipped.join("\n  "));
