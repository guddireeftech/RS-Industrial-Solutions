/* Tiny static server for local preview: node tools/serve.js [port]
   Serves ../www.swiftpack.in at http://localhost:8080
   Supports Range requests (206) + Content-Length so the Chrome PDF viewer
   can open brochure.pdf locally (without them it renders blank). */
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "www.swiftpack.in");
const port = parseInt(process.argv[2] || "8080", 10);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".jpg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".ico": "image/x-icon",
  ".pdf": "application/pdf", ".svg": "image/svg+xml", ".woff": "font/woff", ".woff2": "font/woff2",
  ".ttf": "font/ttf", ".eot": "application/vnd.ms-fontobject" };
http.createServer((req, res) => {
  let f = decodeURIComponent((req.url || "/").split("?")[0]);
  if (f.endsWith("/")) f += "index.html";
  const full = path.join(root, f);
  if (!full.startsWith(root)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.stat(full, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end("Not found: " + f); }
    const type = types[path.extname(full).toLowerCase()] || "application/octet-stream";
    const m = (req.headers.range || "").match(/^bytes=(\d*)-(\d*)$/);
    if (m && (m[1] !== "" || m[2] !== "")) {
      let start, end;
      if (m[1] === "") { // suffix range: last N bytes
        start = Math.max(st.size - parseInt(m[2], 10), 0);
        end = st.size - 1;
      } else {
        start = parseInt(m[1], 10);
        end = m[2] === "" ? st.size - 1 : Math.min(parseInt(m[2], 10), st.size - 1);
      }
      if (isNaN(start) || isNaN(end) || start > end || start >= st.size) {
        res.writeHead(416, { "Content-Range": "bytes */" + st.size });
        return res.end("Range Not Satisfiable");
      }
      res.writeHead(206, { "Content-Type": type, "Content-Length": end - start + 1,
        "Content-Range": "bytes " + start + "-" + end + "/" + st.size, "Accept-Ranges": "bytes" });
      if (req.method === "HEAD") return res.end();
      return fs.createReadStream(full, { start: start, end: end }).pipe(res);
    }
    res.writeHead(200, { "Content-Type": type, "Content-Length": st.size, "Accept-Ranges": "bytes" });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(full).pipe(res);
  });
}).listen(port, () => console.log("RS site: http://localhost:" + port));
