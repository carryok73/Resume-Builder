const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], resumes: [] }, null, 2));
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeDb(db) {
  ensureDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function json(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
  });
}

function base64url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function signJwt(payload) {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64url(JSON.stringify({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 }));
  const signature = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${header}.${body}`)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `${header}.${body}.${signature}`;
}

function verifyJwt(token) {
  if (!token) return null;
  const [header, body, signature] = token.split(".");
  if (!header || !body || !signature) return null;
  const expected = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${header}.${body}`)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  const payload = JSON.parse(Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
  if (payload.exp < Date.now()) return null;
  return payload;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}

function checkPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  return hashPassword(password, salt) === `${salt}:${hash}`;
}

function authUser(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return verifyJwt(token);
}

function sanitizeResume(input) {
  const now = new Date().toISOString();
  return {
    id: input.id || crypto.randomUUID(),
    title: String(input.title || "Untitled Resume").slice(0, 80),
    template: String(input.template || "executive"),
    updatedAt: now,
    data: input.data || {}
  };
}

function fallbackSuggestions(kind, profile) {
  const role = profile?.role || "target role";
  const skills = Array.isArray(profile?.skills) ? profile.skills.filter(Boolean).slice(0, 5).join(", ") : "core business tools";
  if (kind === "bullet") {
    return [
      `Improved ${role} workflows by applying ${skills} to deliver measurable, reliable outcomes.`,
      `Collaborated across teams to solve operational problems, document decisions, and ship polished work on schedule.`,
      `Converted ambiguous requirements into clear action plans, reusable processes, and user-focused deliverables.`
    ];
  }
  return [
    `Results-oriented ${role} professional with hands-on experience in ${skills}. Known for clear communication, structured problem-solving, and turning complex needs into polished, practical outcomes.`,
    `Detail-focused ${role} candidate with a strong foundation in ${skills}, team collaboration, and continuous improvement. Brings ownership, adaptability, and a clean execution style to every project.`
  ];
}

async function aiSuggestions(kind, profile) {
  const key = process.env.EMERGENT_LLM_KEY;
  const url = process.env.EMERGENT_LLM_URL || "https://api.openai.com/v1/chat/completions";
  const model = process.env.EMERGENT_LLM_MODEL || "gpt-4o-mini";
  if (!key || typeof fetch !== "function") return { source: "local", suggestions: fallbackSuggestions(kind, profile) };

  const prompt = kind === "bullet"
    ? "Write 3 concise resume achievement bullets. Use strong verbs, no fake numbers, and keep each under 24 words."
    : "Write 2 polished professional resume summaries. Keep each under 45 words and avoid exaggeration.";

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "You are a practical resume writing assistant." },
          { role: "user", content: `${prompt}\nProfile:\n${JSON.stringify(profile || {}, null, 2)}` }
        ],
        temperature: 0.7
      })
    });
    if (!response.ok) throw new Error(`AI request failed: ${response.status}`);
    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";
    const suggestions = text
      .split(/\n+/)
      .map(line => line.replace(/^[-*\d.)\s]+/, "").trim())
      .filter(Boolean)
      .slice(0, 4);
    return { source: "ai", suggestions: suggestions.length ? suggestions : fallbackSuggestions(kind, profile) };
  } catch {
    return { source: "local", suggestions: fallbackSuggestions(kind, profile) };
  }
}

async function routeApi(req, res) {
  try {
    if (req.method === "POST" && req.url === "/api/auth/signup") {
      const body = await parseBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const name = String(body.name || "").trim();
      const password = String(body.password || "");
      if (!email.includes("@") || password.length < 6) return json(res, 400, { error: "Use a valid email and a password with at least 6 characters." });
      const db = readDb();
      if (db.users.some(user => user.email === email)) return json(res, 409, { error: "An account already exists for this email." });
      const user = { id: crypto.randomUUID(), name: name || email.split("@")[0], email, passwordHash: hashPassword(password), createdAt: new Date().toISOString() };
      db.users.push(user);
      writeDb(db);
      return json(res, 201, { token: signJwt({ id: user.id, email: user.email, name: user.name }), user: { id: user.id, email: user.email, name: user.name } });
    }

    if (req.method === "POST" && req.url === "/api/auth/login") {
      const body = await parseBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const db = readDb();
      const user = db.users.find(item => item.email === email);
      if (!user || !checkPassword(password, user.passwordHash)) return json(res, 401, { error: "Invalid email or password." });
      return json(res, 200, { token: signJwt({ id: user.id, email: user.email, name: user.name }), user: { id: user.id, email: user.email, name: user.name } });
    }

    const user = authUser(req);
    if (!user) return json(res, 401, { error: "Please sign in again." });

    if (req.method === "GET" && req.url === "/api/me") {
      return json(res, 200, { user });
    }

    if (req.method === "GET" && req.url === "/api/resumes") {
      const db = readDb();
      const resumes = db.resumes.filter(resume => resume.userId === user.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return json(res, 200, { resumes });
    }

    if (req.method === "POST" && req.url === "/api/resumes") {
      const body = await parseBody(req);
      const db = readDb();
      const resume = { ...sanitizeResume(body), userId: user.id };
      const index = db.resumes.findIndex(item => item.id === resume.id && item.userId === user.id);
      if (index >= 0) db.resumes[index] = { ...db.resumes[index], ...resume };
      else db.resumes.push({ ...resume, createdAt: new Date().toISOString() });
      writeDb(db);
      return json(res, 200, { resume });
    }

    if (req.method === "DELETE" && req.url.startsWith("/api/resumes/")) {
      const id = decodeURIComponent(req.url.split("/").pop());
      const db = readDb();
      db.resumes = db.resumes.filter(resume => !(resume.id === id && resume.userId === user.id));
      writeDb(db);
      return json(res, 200, { ok: true });
    }

    if (req.method === "POST" && req.url === "/api/ai/suggest") {
      const body = await parseBody(req);
      const result = await aiSuggestions(body.kind === "bullet" ? "bullet" : "summary", body.profile || {});
      return json(res, 200, result);
    }

    return json(res, 404, { error: "API route not found." });
  } catch (error) {
    return json(res, 500, { error: error.message || "Server error." });
  }
}

function serveStatic(req, res) {
  const safeUrl = decodeURIComponent(req.url.split("?")[0]);
  const requested = safeUrl === "/" ? "/index.html" : safeUrl;
  const filePath = path.normalize(path.join(PUBLIC_DIR, requested));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      fs.readFile(path.join(PUBLIC_DIR, "index.html"), (indexError, indexContent) => {
        if (indexError) {
          res.writeHead(404);
          return res.end("Not found");
        }
        res.writeHead(200, { "Content-Type": MIME[".html"] });
        res.end(indexContent);
      });
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    res.end(content);
  });
}

ensureDb();

http.createServer((req, res) => {
  if (req.url === "/health") return json(res, 200, { ok: true });
  if (req.url.startsWith("/api/")) return routeApi(req, res);
  return serveStatic(req, res);
}).listen(PORT, () => {
  if (process.env.NODE_ENV === "production" && JWT_SECRET === "dev-secret-change-me") {
    console.warn("WARNING: Set JWT_SECRET in production.");
  }
  console.log(`Resume Builder running at http://localhost:${PORT}`);
  console.log(`Data file: ${DB_FILE}`);
});
