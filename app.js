
const $ = id => document.getElementById(id);

const cfg = window.BRIEFREADY_CONFIG || {};

let supabase = null;

if (
  window.supabase &&
  cfg.supabaseUrl &&
  cfg.supabaseAnonKey
) {
  supabase = window.supabase.createClient(
    cfg.supabaseUrl,
    cfg.supabaseAnonKey
  );
}

const state = {
  title: "",
  message: "",
  analysis: null,
  questions: [],
  brief: {
    title: "",
    description: "",
    deliverables: []
  },
  milestones: [],
  excluded: [],
  boundaries: [],
  confirmed: false,
  shareId: null,
  ownerToken: null,
  answers: []
};

const demo = {
  title: "Soft Orbit — Streetwear storefront",

  message: "Hey! I'm Maya, founder of Soft Orbit, a little streetwear label. We need a clean online shop for our next drop: around 25 products, with sizes and colours, card payments and shipping across India. Ideally we'd launch in about a month. Could you make it feel like our Instagram and keep it easy for us to update?",

  analysis: {
    title: "Soft Orbit — Streetwear storefront",

    summary: "A small clothing label needs a launch-ready storefront with a catalogue it can manage itself.",

    requirements: [
      { text: "Online store / storefront", status: "mentioned" },
      { text: "Catalogue of around 25 products", status: "mentioned" },
      { text: "Product sizes and colour variants", status: "mentioned" },
      { text: "Card payments", status: "mentioned" },
      { text: "Shipping across India", status: "mentioned" },
      { text: "Instagram-inspired visual direction", status: "mentioned" },
      { text: "Easy product and inventory updates", status: "mentioned" }
    ],

    vague: [
      "The exact launch date and approval milestones are not confirmed.",
      "Budget and payment gateway preference are not specified.",
      "Product content, images and final brand assets need an owner."
    ],

    description: "Design and launch a responsive Shopify storefront for Soft Orbit's next streetwear drop, using the brand's supplied assets and lookbook."
  },

  questions: [
    {
      question: "What is the target launch date, and when can we expect feedback?",
      priority: "high",
      reason: "Sets the build and approval schedule."
    },
    {
      question: "What is your budget, and should it cover platform or payment fees?",
      priority: "high",
      reason: "Separates the build from recurring costs."
    },
    {
      question: "How many products and size/colour variants should be ready at launch?",
      priority: "high",
      reason: "Confirms catalogue setup and testing effort."
    },
    {
      question: "Which payment provider should be used for card payments?",
      priority: "medium",
      reason: "Confirms payment setup requirements."
    },
    {
      question: "Who will provide final product photos, descriptions and brand assets?",
      priority: "medium",
      reason: "Clarifies responsibilities."
    },
    {
      question: "Who will review the storefront and approve it before launch?",
      priority: "low",
      reason: "Establishes a clear approval process."
    }
  ],

  brief: {
    title: "Soft Orbit — Streetwear storefront",

    description: "Design and launch a responsive Shopify storefront for Soft Orbit's next streetwear drop, using the brand's supplied assets and lookbook.",

    deliverables: [
      "Shopify theme setup with home, collection, product, cart and checkout flows",
      "Catalog of up to 25 products with size and colour variants",
      "Razorpay card payments and ₹99 flat-rate shipping within India",
      "One video handover covering product and inventory updates"
    ]
  },

  milestones: [
    {
      phase: "Week 1 · Find the fit",
      timing: "1 week",
      title: "Assets and storefront direction",
      description: "Collect brand assets, policies and product content. Agree on the catalog structure, theme direction and launch checklist."
    },
    {
      phase: "Week 2 · Build",
      timing: "1 week",
      title: "Storefront and catalogue",
      description: "Configure the theme, pages, products, variants and navigation."
    },
    {
      phase: "Week 3 · Connect",
      timing: "1 week",
      title: "Payments and shipping",
      description: "Configure payment and shipping settings, then test checkout."
    },
    {
      phase: "Week 4 · Launch",
      timing: "1 week",
      title: "Review and handover",
      description: "Complete client review, resolve agreed fixes and provide handover video."
    }
  ],

  excluded: [
    "International shipping",
    "Mobile apps and loyalty programs",
    "Custom photography and copywriting"
  ],

  boundaries: [
    "Maximum 25 launch products",
    "Client supplies final assets by the end of week one",
    "One consolidated feedback round"
  ]
};

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function save() {
  try {
    localStorage.setItem(
      "briefready-draft",
      JSON.stringify(state)
    );
  } catch (error) {
    console.warn("Could not save project", error);
  }
}

function restore() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("briefready-draft") || "null"
    );

    if (saved && saved.title !== undefined) {
      Object.assign(state, saved);
    }
  } catch (error) {
    console.warn("Could not restore project", error);
  }
}

function maskPersonalData(text) {
  return text
    .replace(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
      "[EMAIL REDACTED]"
    )
    .replace(
      /(?:\+?\d[\d .()/-]{7,}\d)/g,
      "[PHONE REDACTED]"
    );
}

/* NAVIGATION */

function showTab(name) {
  document.querySelectorAll(".tab").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.tab === name
    );
  });

  document.querySelectorAll(".tab-panel").forEach(panel => {
    panel.classList.toggle(
      "active",
      panel.id === "panel-" + name
    );
  });
}

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    showTab(button.dataset.tab);

    if (button.dataset.tab === "questions") {
      loadOwnerAnswers();
    }
  });
});

/* BREAKDOWN */

function renderBreakdown() {
  const a = state.analysis;

  if (!a) {
    $("summaryText").textContent =
      "Your project breakdown will appear here after analysis.";

    $("breakdownList").textContent = "No analysis yet.";
    return;
  }

  $("summaryText").textContent = a.summary || "";

  const requirements = (a.requirements || [])
    .map(item => `
      <div class="breakdown-item">
        <span class="tag">${esc(item.status || "mentioned")}</span>
        <strong>${esc(item.text)}</strong>
      </div>
    `).join("");

  const vague = (a.vague || [])
    .map(item => `
      <div class="breakdown-item">
        <span class="tag uncertain">To confirm</span>
        <strong>${esc(item)}</strong>
      </div>
    `).join("");

  $("breakdownList").innerHTML =
    requirements + vague || "No items found.";
}

/* QUESTIONS */

function renderQuestions() {
  $("questionList").innerHTML =
    state.questions.length
      ? state.questions.map((q, i) => `
        <article class="question-item">

          <div class="qtop">
            <span class="priority ${esc(q.priority || "medium")}">
              ${esc((q.priority || "medium").toUpperCase())}
              PRIORITY
            </span>

            <span class="subtle">
              ${String(i + 1).padStart(2, "0")}
            </span>
          </div>

          <p>${esc(q.question)}</p>

          <small>${esc(q.reason || "")}</small>

        </article>
      `).join("")
      : "Analyse a request to generate questions.";

  $("briefUnknowns").innerHTML =
    (state.analysis?.vague || [])
      .map(item => `
        <div class="breakdown-item">
          <span class="tag uncertain">To confirm</span>
          <strong>${esc(item)}</strong>
        </div>
      `).join("")
      || "No outstanding questions.";
}

/* BRIEF */

function renderBrief() {
  $("briefTitle").value = state.brief.title || "";

  $("briefDescription").value =
    state.brief.description || "";

  $("deliverables").value =
    (state.brief.deliverables || []).join("\n");

  $("humanReviewed").checked = false;

  $("confirmStatus").textContent = state.confirmed
    ? "Agreement confirmed. Review again if you change the brief."
    : "Human review required before confirming.";
}

/* MILESTONES */

function renderMilestones() {
  $("milestones").innerHTML =
    state.milestones.map((m, i) => `
      <div class="milestone">

        <div class="milestone-head">
          <span>MILESTONE ${i + 1}</span>

          <button
            class="remove-milestone"
            data-remove="${i}"
            type="button"
          >
            Remove
          </button>
        </div>

        <div class="milestone-grid">

          <div>
            <label>Phase</label>
            <input
              class="field"
              data-milestone="${i}"
              data-key="phase"
              value="${esc(m.phase)}"
            >
          </div>

          <div>
            <label>Estimated timing</label>
            <input
              class="field"
              data-milestone="${i}"
              data-key="timing"
              value="${esc(m.timing)}"
            >
          </div>

          <div class="wide">
            <label>Milestone title</label>
            <input
              class="field"
              data-milestone="${i}"
              data-key="title"
              value="${esc(m.title)}"
            >
          </div>

          <div class="wide">
            <label>Description</label>
            <textarea
              class="field"
              data-milestone="${i}"
              data-key="description"
            >${esc(m.description)}</textarea>
          </div>

        </div>
      </div>
    `).join("");

  $("milestones")
    .querySelectorAll("[data-milestone]")
    .forEach(element => {
      element.addEventListener("input", () => {
        const index = Number(element.dataset.milestone);
        const key = element.dataset.key;

        state.milestones[index][key] = element.value;

        state.confirmed = false;

        save();
      });
    });

  $("milestones")
    .querySelectorAll("[data-remove]")
    .forEach(button => {
      button.addEventListener("click", () => {
        state.milestones.splice(
          Number(button.dataset.remove),
          1
        );

        state.confirmed = false;

        renderMilestones();
        save();
      });
    });
}

/* AGREEMENT */

function renderAgreement() {
  $("agreementStatus").textContent =
    state.confirmed ? "Confirmed" : "Not confirmed";

  if (!state.confirmed) {
    $("agreementPreview").textContent =
      "Confirm your brief and plan to create an agreement preview.";
    return;
  }

  $("agreementPreview").innerHTML = `
    <strong>${esc(state.brief.title)}</strong>

    <p>${esc(state.brief.description)}</p>

    <strong>Deliverables</strong>

    <ul>
      ${state.brief.deliverables.map(item =>
        `<li>${esc(item)}</li>`
      ).join("")}
    </ul>

    <strong>Not included</strong>

    <ul>
      ${state.excluded.length
        ? state.excluded.map(item =>
            `<li>${esc(item)}</li>`
          ).join("")
        : "<li>None listed</li>"}
    </ul>

    <strong>Boundaries</strong>

    <ul>
      ${state.boundaries.length
        ? state.boundaries.map(item =>
            `<li>${esc(item)}</li>`
          ).join("")
        : "<li>None listed</li>"}
    </ul>
  `;
}

/* CLIENT ANSWERS */

function renderAnswers() {
  $("clientAnswers").innerHTML =
    state.answers.length
      ? state.answers.map(answer => `
        <div class="answer-entry">

          <strong>${esc(answer.name || "Client")}</strong>

          ${Object.entries(answer.answers || {})
            .map(([question, value]) => `
              <p>
                <b>${esc(question)}</b><br>
                ${esc(value)}
              </p>
            `).join("")}

        </div>
      `).join("")
      : "No client answers yet.";
}

/* COMPLETE UI REFRESH */

function syncInputs() {
  $("projectTitle").value = state.title;
  $("clientMessage").value = state.message;

  $("excluded").value = state.excluded.join("\n");
  $("boundaries").value = state.boundaries.join("\n");

  $("projectLabel").textContent =
    state.title || "New project";

  $("demoPill").textContent =
    state.title.toLowerCase().includes("soft orbit")
      ? "DEMO"
      : "LIVE";

  renderBreakdown();
  renderQuestions();
  renderBrief();
  renderMilestones();
  renderAgreement();
  renderAnswers();
}

/* DEMO */

function setDemo() {
  Object.assign(
    state,
    JSON.parse(JSON.stringify({
      ...demo,
      confirmed: false,
      shareId: null,
      ownerToken: null,
      answers: []
    }))
  );

  syncInputs();
  save();

  showTab("request");

  $("workspaceNotice").textContent =
    "Demo project: Soft Orbit is fictional. Sample content is separate from your live project.";
}

/* RESET */

function resetProject() {
  Object.assign(state, {
    title: "",
    message: "",
    analysis: null,
    questions: [],
    brief: {
      title: "",
      description: "",
      deliverables: []
    },
    milestones: [],
    excluded: [],
    boundaries: [],
    confirmed: false,
    shareId: null,
    ownerToken: null,
    answers: []
  });

  localStorage.removeItem("briefready-draft");

  syncInputs();
  showTab("request");

  $("workspaceNotice").textContent =
    "New project. Enter a client request to begin.";
}

/* API HELPER */

async function postJSON(url, data) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Request failed.");
  }

  return result;
}

/* ANALYSE REQUEST */

$("analyzeBtn").addEventListener("click", async () => {
  state.title =
    $("projectTitle").value.trim() || "New project";

  state.message = $("clientMessage").value.trim();

  if (state.message.length < 8) {
    alert("Please enter a longer client message.");
    return;
  }

  const button = $("analyzeBtn");

  button.disabled = true;
  button.textContent = "Analysing...";

  try {
    const result = await postJSON("/api/analyze", {
      title: state.title,
      message: maskPersonalData(state.message),
      language: $("language").value
    });

    state.analysis = result;
    state.questions = result.questions || [];

    state.brief = {
      title: result.title || state.title,
      description: result.description || state.message,
      deliverables: (result.requirements || [])
        .map(item => item.text)
    };

    state.confirmed = false;
    state.shareId = null;
    state.ownerToken = null;
    state.answers = [];

    syncInputs();
    save();

    $("workspaceNotice").textContent =
      "Analysis complete. Review the requirements and questions.";

  } catch (error) {
    alert(
      error.message +
      " Run the project using Vercel development mode."
    );
  } finally {
    button.disabled = false;
    button.textContent = "✧ Analyse request";
  }
});

/* BUTTON EVENTS */

$("loadDemo").addEventListener("click", setDemo);

$("tryDemoTop").addEventListener("click", () => {
  setDemo();

  $("workspace").scrollIntoView({
    behavior: "smooth"
  });
});

$("resetProject").addEventListener(
  "click",
  resetProject
);

$("goQuestions").addEventListener("click", () => {
  showTab("questions");
});

$("goBrief").addEventListener("click", () => {
  renderBrief();
  showTab("brief");
});

/* ADD QUESTION */

$("addQuestion").addEventListener("click", () => {
  const question = $("newQuestion").value.trim();

  if (!question) return;

  state.questions.push({
    question,
    priority: "medium",
    reason: "Added manually."
  });

  $("newQuestion").value = "";

  renderQuestions();
  save();
});

/* CONFIRM BRIEF */

$("confirmBrief").addEventListener("click", () => {
  if (!$("humanReviewed").checked) {
    $("confirmStatus").textContent =
      "Please review the brief and tick the confirmation checkbox.";
    return;
  }

  state.brief = {
    title: $("briefTitle").value.trim(),

    description: $("briefDescription").value.trim(),

    deliverables: $("deliverables")
      .value
      .split("\n")
      .map(item => item.trim())
      .filter(Boolean)
  };

  if (!state.brief.title || !state.brief.description) {
    $("confirmStatus").textContent =
      "Please enter a title and description.";
    return;
  }

  state.confirmed = true;

  $("confirmStatus").textContent =
    "Brief confirmed. Now save your project plan.";

  renderAgreement();
  save();
});

/* ADD MILESTONE */

$("addMilestone").addEventListener("click", () => {
  state.milestones.push({
    phase: "New phase",
    timing: "To estimate",
    title: "New milestone",
    description: "Describe the work and approval point."
  });

  renderMilestones();
  save();
});

/* SAVE PLAN */

$("confirmPlan").addEventListener("click", () => {
  state.excluded = $("excluded")
    .value
    .split("\n")
    .map(item => item.trim())
    .filter(Boolean);

  state.boundaries = $("boundaries")
    .value
    .split("\n")
    .map(item => item.trim())
    .filter(Boolean);

  $("planStatus").textContent =
    state.confirmed
      ? "Plan and guardrails saved."
      : "Plan saved as a draft. Confirm the brief first.";

  renderAgreement();
  save();
});

/* SAMPLE SCOPE MESSAGE */

$("sampleChange").addEventListener("click", () => {
  $("newMessage").value =
    "The drop is coming together! Can customers still choose sizes at checkout? Also could we add a rewards programme for repeat buyers and make the whole shopping experience smoother before launch?";
});

/* SCOPE CHECK */

$("compareBtn").addEventListener("click", async () => {
  if (!state.confirmed) {
    $("scopeResult").textContent =
      "Confirm the project brief before checking scope.";
    return;
  }

  const message = $("newMessage").value.trim();

  if (!message) {
    $("scopeResult").textContent =
      "Paste the new client message first.";
    return;
  }

  const button = $("compareBtn");

  button.disabled = true;
  button.textContent = "Comparing...";

  try {
    const result = await postJSON("/api/compare", {
      message,

      agreement: {
        brief: state.brief,
        excluded: state.excluded,
        boundaries: state.boundaries,
        milestones: state.milestones
      }
    });

    const cssClass =
      result.status === "review"
        ? "scope-warning"
        : "scope-good";

    $("scopeResult").innerHTML = `
      <div class="${cssClass}">

        <strong>${esc(result.headline || "Comparison result")}</strong>

        <p>${esc(result.explanation || "")}</p>

        ${(result.findings || []).map(item =>
          `<p>• ${esc(item)}</p>`
        ).join("")}

        <small>
          Review changes with the client before agreeing.
        </small>

      </div>
    `;

  } catch (error) {
    $("scopeResult").textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "⌕ Compare scope";
  }
});

/* CREATE CLIENT QUESTIONNAIRE */

$("createShare").addEventListener("click", async () => {
  if (!state.questions.length) {
    $("shareStatus").textContent =
      "Generate questions before creating a share link.";
    return;
  }

  if (!supabase) {
    $("shareStatus").textContent =
      "Configure Supabase URL and anon key in config.js first.";
    return;
  }

  const button = $("createShare");

  button.disabled = true;
  button.textContent = "Creating...";

  try {
    // Generate a private owner token.
    state.ownerToken = crypto.randomUUID();

    // STEP