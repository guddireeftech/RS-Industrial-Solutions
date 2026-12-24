const fs = require("fs");
const path = require("path");
const site = path.join(__dirname, "..", "www.swiftpack.in");
const html = fs.readFileSync(path.join(site, "index.html"), "utf8");
const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
const bad = [], seen = new Set();
for (const r of refs) {
  if (/^(https?:|mailto:|tel:|#|javascript:)/.test(r) || seen.has(r)) continue;
  seen.add(r);
  const f = r.split("#")[0];
  if (f && !fs.existsSync(path.join(site, f))) bad.push(r);
}
console.log("homepage unique local refs:", seen.size, "| broken:", bad.length ? bad.join(", ") : "NONE");
const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
console.log("duplicate ids:", ids.filter((v, i) => ids.indexOf(v) !== i).join(",") || "NONE");
console.log("product cards:", (html.match(/class="rs-prod"/g) || []).length);
const pages = fs.readdirSync(site).filter((f) => f.endsWith(".html") && f !== "call.html");
const missing = pages.filter((f) => !fs.readFileSync(path.join(site, f), "utf8").includes("rs-site.css"));
console.log("pages without theme:", missing.length ? missing.join(", ") : "NONE (" + pages.length + " pages)");
// every page: shared theme tags present exactly once (count real tags, not comments)
let dup = 0;
for (const f of pages) {
  const t = fs.readFileSync(path.join(site, f), "utf8");
  const cssTags = (t.match(/<link[^>]+href="css\/rs-site\.css"/g) || []).length;
  const jsTags = (t.match(/<script[^>]+src="js\/rs-site\.js"/g) || []).length;
  if (cssTags !== 1 || jsTags !== 1) dup++;
}
console.log("pages with missing/duplicate theme tags:", dup || "NONE");
console.log("brochure:", fs.existsSync(path.join(site, "brochure.pdf")), (fs.statSync(path.join(site, "brochure.pdf")).size / 1048576).toFixed(1) + "MB");
console.log("secondary banner jpg:", fs.existsSync(path.join(site, "gifs/secondary-line.jpg")));
// anchor targets used by homepage nav on profile.html
const prof = fs.readFileSync(path.join(site, "profile.html"), "utf8");
for (const a of ["industries-we-serve", "prompt-service-support", "quality", "clientele", "why-us"])
  console.log("profile anchor #" + a + ":", new RegExp("(?:id|name)\\s*=\\s*[\"']?" + a).test(prof) ? "OK" : "MISSING");
