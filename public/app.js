const templates = [
  { id: "executive", name: "Executive", desc: "Sharp corporate layout" },
  { id: "modern", name: "Modern", desc: "Sidebar with strong contrast" },
  { id: "minimal", name: "Minimal", desc: "Clean and quiet" },
  { id: "creative", name: "Creative", desc: "Warm editorial header" },
  { id: "tech", name: "Tech", desc: "Dark header for builders" },
  { id: "academic", name: "Academic", desc: "Formal centered profile" },
  { id: "bold", name: "Bold", desc: "Confident accent line" }
];

const starterData = {
  title: "Product Designer Resume",
  template: "executive",
  name: "Aarav Sharma",
  role: "Product Designer",
  email: "aarav.sharma@email.com",
  phone: "+91 98765 43210",
  location: "Mumbai, India",
  links: "linkedin.com/in/aarav | aarav.design",
  summary: "Product designer focused on building elegant, usable digital experiences. Skilled at turning user needs into clear flows, polished interfaces, and practical design systems.",
  skills: "User Research, Figma, Design Systems, Prototyping, Accessibility, Product Strategy",
  experience: "Studio North | Product Designer | 2024 - Present\n- Designed responsive dashboards used by sales and operations teams\n- Partnered with engineers to improve design handoff and reduce rework\n\nBright Apps | UI Design Intern | 2023 - 2024\n- Created wireframes, prototypes, and usability test notes for mobile features",
  education: "B.Des Interaction Design | National Institute of Design | 2024\nGoogle UX Design Certificate | 2023",
  projects: "Resume Builder | UX Case Study\n- Designed a guided resume workflow with real-time preview and export\n\nFinance Tracker | Mobile App\n- Built a clean spending overview with categorized charts and quick filters"
};

const state = {
  token: localStorage.getItem("resumeToken") || "",
  user: JSON.parse(localStorage.getItem("resumeUser") || "null"),
  isLogin: false,
  resumeId: "",
  data: { ...starterData }
};

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function lines(value = "") {
  return String(value)
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean);
}

function skillArray() {
  return state.data.skills.split(",").map(item => item.trim()).filter(Boolean);
}

function authHeaders() {
  return {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${state.token}`
  };
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function renderTemplatePicker() {
  $("#templatePicker").innerHTML = templates.map(template => `
    <button type="button" class="template-option ${state.data.template === template.id ? "active" : ""}" data-template="${template.id}">
      <strong>${template.name}</strong>
      <span>${template.desc}</span>
    </button>
  `).join("");
}

function renderSavedList(resumes = []) {
  const list = $("#savedList");
  if (!resumes.length) {
    list.innerHTML = `<p class="message">No saved resumes yet.</p>`;
    return;
  }
  list.innerHTML = resumes.map(resume => `
    <div class="saved-item">
      <button type="button" data-load="${resume.id}">
        <strong>${escapeHtml(resume.title)}</strong>
        <small>${new Date(resume.updatedAt).toLocaleString()}</small>
      </button>
      <button type="button" title="Delete" data-delete="${resume.id}">x</button>
    </div>
  `).join("");
}

function renderEditor() {
  $$("[data-field]").forEach(input => {
    const field = input.dataset.field;
    input.value = state.data[field] || "";
  });
  $("#resumeNameLabel").textContent = state.data.title || "Untitled Resume";
  renderTemplatePicker();
}

function section(title, body) {
  if (!body) return "";
  return `<section class="resume-section"><h2>${title}</h2>${body}</section>`;
}

function renderExperience() {
  const blocks = String(state.data.experience || "").split(/\n\s*\n/).map(block => block.trim()).filter(Boolean);
  return blocks.map(block => {
    const [head, ...items] = lines(block);
    return `<div class="entry">
      <h3>${escapeHtml(head || "")}</h3>
      ${items.length ? `<ul>${items.map(item => `<li>${escapeHtml(item.replace(/^-\s*/, ""))}</li>`).join("")}</ul>` : ""}
    </div>`;
  }).join("");
}

function renderSimpleLines(value) {
  return lines(value).map(line => `<p>${escapeHtml(line)}</p>`).join("");
}

function renderResumeBody(sidebar = false) {
  const skills = skillArray();
  const skillsHtml = skills.length ? `<div class="skill-list">${skills.map(skill => `<span>${escapeHtml(skill)}</span>`).join("")}</div>` : "";
  const mainSections = [
    section("Profile", `<p>${escapeHtml(state.data.summary)}</p>`),
    section("Experience", renderExperience()),
    section("Projects", renderSimpleLines(state.data.projects)),
    section("Education", renderSimpleLines(state.data.education))
  ].join("");

  if (sidebar) {
    return `
      <aside class="side">
        <h1>${escapeHtml(state.data.name)}</h1>
        <p>${escapeHtml(state.data.role)}</p>
        <div class="contact">
          ${[state.data.email, state.data.phone, state.data.location, state.data.links].filter(Boolean).map(item => `<span>${escapeHtml(item)}</span>`).join("")}
        </div>
        ${section("Skills", skillsHtml)}
      </aside>
      <div class="main">${mainSections}</div>
    `;
  }

  return `
    <header class="resume-top">
      <h1>${escapeHtml(state.data.name)}</h1>
      <p>${escapeHtml(state.data.role)}</p>
      <div class="contact">
        ${[state.data.email, state.data.phone, state.data.location, state.data.links].filter(Boolean).map(item => `<span>${escapeHtml(item)}</span>`).join("")}
      </div>
    </header>
    ${section("Profile", `<p>${escapeHtml(state.data.summary)}</p>`)}
    ${section("Skills", skillsHtml)}
    ${section("Experience", renderExperience())}
    ${section("Projects", renderSimpleLines(state.data.projects))}
    ${section("Education", renderSimpleLines(state.data.education))}
  `;
}

function renderPreview() {
  const template = state.data.template || "executive";
  const isModern = template === "modern";
  $("#resumePreview").innerHTML = `<article class="resume template-${template}">${renderResumeBody(isModern)}</article>`;
}

function syncAuthUi() {
  const signedIn = Boolean(state.token && state.user);
  $("#authPanel").classList.toggle("hidden", signedIn);
  $("#userPanel").classList.toggle("hidden", !signedIn);
  if (signedIn) $("#helloUser").textContent = `Hi, ${state.user.name}`;
}

async function refreshSaved() {
  if (!state.token) return;
  try {
    const data = await api("/api/resumes", { headers: authHeaders() });
    renderSavedList(data.resumes);
  } catch (error) {
    $("#savedList").innerHTML = `<p class="message">${escapeHtml(error.message)}</p>`;
  }
}

function loadResume(resume) {
  state.resumeId = resume.id;
  state.data = { ...starterData, ...resume.data, title: resume.title, template: resume.template };
  renderEditor();
  renderPreview();
}

async function saveResume() {
  if (!state.token) {
    $("#authMessage").textContent = "Create an account or login to save.";
    return;
  }
  const payload = {
    id: state.resumeId,
    title: state.data.title || "Untitled Resume",
    template: state.data.template,
    data: state.data
  };
  const result = await api("/api/resumes", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload)
  });
  state.resumeId = result.resume.id;
  await refreshSaved();
}

async function suggest(kind) {
  const target = kind === "summary" ? $("#summarySuggestions") : $("#bulletSuggestions");
  target.innerHTML = `<p class="message">Writing suggestions...</p>`;
  try {
    const result = await api("/api/ai/suggest", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        kind,
        profile: {
          role: state.data.role,
          summary: state.data.summary,
          skills: skillArray(),
          experience: state.data.experience
        }
      })
    });
    target.innerHTML = result.suggestions.map(text => `<button type="button" class="suggestion" data-kind="${kind}">${escapeHtml(text)}</button>`).join("");
  } catch (error) {
    target.innerHTML = `<p class="message">${escapeHtml(error.message)}</p>`;
  }
}

function newResume() {
  state.resumeId = "";
  state.data = { ...starterData, title: "Untitled Resume", name: "", role: "", email: "", phone: "", location: "", links: "", summary: "", skills: "", experience: "", education: "", projects: "" };
  renderEditor();
  renderPreview();
}

function bindEvents() {
  $("#toggleAuth").addEventListener("click", () => {
    state.isLogin = !state.isLogin;
    $("#nameWrap").classList.toggle("hidden", state.isLogin);
    $("#toggleAuth").textContent = state.isLogin ? "Signup" : "Login";
    $("#authForm .primary").textContent = state.isLogin ? "Login" : "Create Account";
    $("#authMessage").textContent = "";
  });

  $("#authForm").addEventListener("submit", async event => {
    event.preventDefault();
    const payload = {
      name: $("#authName").value,
      email: $("#authEmail").value,
      password: $("#authPassword").value
    };
    try {
      const endpoint = state.isLogin ? "/api/auth/login" : "/api/auth/signup";
      const result = await api(endpoint, { method: "POST", body: JSON.stringify(payload) });
      state.token = result.token;
      state.user = result.user;
      localStorage.setItem("resumeToken", state.token);
      localStorage.setItem("resumeUser", JSON.stringify(state.user));
      syncAuthUi();
      await refreshSaved();
      $("#authMessage").textContent = "";
    } catch (error) {
      $("#authMessage").textContent = error.message;
    }
  });

  $("#logoutBtn").addEventListener("click", () => {
    state.token = "";
    state.user = null;
    localStorage.removeItem("resumeToken");
    localStorage.removeItem("resumeUser");
    syncAuthUi();
  });

  $("#newResumeBtn").addEventListener("click", newResume);
  $("#saveBtn").addEventListener("click", saveResume);
  $("#printBtn").addEventListener("click", () => window.print());
  $("#pdfBtn").addEventListener("click", () => window.print());
  $("#summaryAiBtn").addEventListener("click", () => suggest("summary"));
  $("#bulletAiBtn").addEventListener("click", () => suggest("bullet"));

  $("#resumeForm").addEventListener("input", event => {
    const field = event.target.dataset.field;
    if (!field) return;
    state.data[field] = event.target.value;
    renderPreview();
    $("#resumeNameLabel").textContent = state.data.title || "Untitled Resume";
  });

  document.addEventListener("click", async event => {
    const templateBtn = event.target.closest("[data-template]");
    if (templateBtn) {
      state.data.template = templateBtn.dataset.template;
      renderTemplatePicker();
      renderPreview();
    }

    const suggestion = event.target.closest(".suggestion");
    if (suggestion) {
      const kind = suggestion.dataset.kind;
      if (kind === "summary") {
        state.data.summary = suggestion.textContent;
      } else {
        state.data.experience = `${state.data.experience.trim()}\n- ${suggestion.textContent}`.trim();
      }
      renderEditor();
      renderPreview();
    }

    const loadId = event.target.closest("[data-load]")?.dataset.load;
    if (loadId) {
      const data = await api("/api/resumes", { headers: authHeaders() });
      const resume = data.resumes.find(item => item.id === loadId);
      if (resume) loadResume(resume);
    }

    const deleteId = event.target.closest("[data-delete]")?.dataset.delete;
    if (deleteId && confirm("Delete this saved resume?")) {
      await api(`/api/resumes/${encodeURIComponent(deleteId)}`, { method: "DELETE", headers: authHeaders() });
      if (state.resumeId === deleteId) newResume();
      await refreshSaved();
    }
  });
}

renderEditor();
renderPreview();
syncAuthUi();
bindEvents();
refreshSaved();
