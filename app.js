const state = { employees: [], view: "overview", search: "", department: "all" };

const departmentLabels = {
  engineer: "Engineering",
  design: "Design",
  product: "Product",
  hr: "People & HR",
};
const roleLabels = { junior: "Junior", mid: "Mid-level", senior: "Senior" };
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const viewCopy = {
  overview: ["Overview", "PEOPLE OVERVIEW", "Good morning", "A clear view of your people, performance, and progress."],
  employees: ["Employees", "YOUR WORKSPACE", "Your people", "Meet the people behind everything you do."],
  performance: ["Performance", "GROWTH & IMPACT", "Performance", "Recognize progress and help your team do their best work."],
  people: ["Leave & payroll", "PEOPLE OPERATIONS", "People operations", "Leave balances and salary details, all in one place."],
};

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character]));
const titleCase = (value) => String(value || "").replace(/\b\w/g, (letter) => letter.toUpperCase());
const initials = (name) => String(name || "?").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
const getRating = (score) => {
  if (score >= 90) return "Outstanding";
  if (score >= 75) return "Exceeds Expectations";
  if (score >= 50) return "Meets Expectations";
  return "Needs Improvement";
};
const ratingClass = (score) => score >= 90 ? "outstanding" : score >= 75 ? "exceeds" : score >= 50 ? "meets" : "needs";

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Something went wrong. Please try again.");
  return payload;
}

async function refreshEmployees() {
  const payload = await request("/api/employees");
  state.employees = payload.employees;
  render();
}

function visibleEmployees() {
  const query = state.search.trim().toLowerCase();
  return state.employees.filter((employee) => {
    const matchesDepartment = state.department === "all" || employee.department === state.department;
    const matchesSearch = !query || [employee.name, employee.employee_id, employee.department, employee.role]
      .some((value) => String(value || "").toLowerCase().includes(query));
    return matchesDepartment && matchesSearch;
  });
}

function render() {
  renderHeading();
  renderStats();
  renderPerformanceChart();
  renderDepartments();
  renderDirectory();
  document.getElementById("nav-employee-count").textContent = state.employees.length;
  document.getElementById("overview-panels").hidden = state.view !== "overview";
  document.getElementById("directory-kicker").textContent = {
    overview: "THE PEOPLE", employees: "DIRECTORY", performance: "TEAM GROWTH", people: "PEOPLE OPERATIONS",
  }[state.view];
  document.getElementById("directory-title").textContent = {
    overview: "Your team", employees: "All employees", performance: "Performance report", people: "Leave & payroll",
  }[state.view];
}

function renderHeading() {
  const [label, eyebrow, heading, subtitle] = viewCopy[state.view];
  document.getElementById("breadcrumb-current").textContent = label;
  document.getElementById("page-eyebrow").textContent = eyebrow;
  document.getElementById("page-title").innerHTML = `${escapeHtml(heading)}${state.view === "overview" ? ' <span class="wave">✳</span>' : ""}`;
  document.getElementById("page-subtitle").textContent = subtitle;
  document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.view === state.view));
}

function renderStats() {
  const employees = state.employees;
  const count = employees.length;
  const average = count ? Math.round(employees.reduce((sum, employee) => sum + Number(employee.performance || 0), 0) / count) : 0;
  const topPerformers = employees.filter((employee) => Number(employee.performance) >= 90).length;
  const leaveDays = employees.reduce((sum, employee) => sum + Number(employee.leave_balance ?? 15), 0);
  const stats = [
    { label: "Team members", value: count, caption: "People in your workspace", icon: "♙", tone: "purple" },
    { label: "Avg. performance", value: `${average}%`, caption: "Across your whole team", icon: "↗", tone: "green" },
    { label: "Top performers", value: topPerformers, caption: "Scoring 90 and above", icon: "✧", tone: "amber" },
    { label: "Leave available", value: leaveDays, caption: "Days across your team", icon: "◷", tone: "blue" },
  ];
  document.getElementById("stats-grid").innerHTML = stats.map((stat) => `
    <article class="stat-card">
      <div class="stat-top"><span>${stat.label}</span><span class="stat-icon ${stat.tone}">${stat.icon}</span></div>
      <div class="stat-value">${stat.value}</div><div class="stat-caption">${stat.caption}</div>
    </article>`).join("");
}

function renderPerformanceChart() {
  const scores = state.employees.map((employee) => Number(employee.performance || 0));
  const average = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0;
  document.getElementById("average-score").textContent = `${average}%`;
  const chart = document.getElementById("performance-chart");
  if (!scores.length) {
    chart.innerHTML = '<div class="empty-state">Add employees to see team performance.</div>';
    return;
  }
  const width = 620;
  const height = 112;
  const left = 25;
  const right = width - 8;
  const top = 7;
  const bottom = height - 13;
  const points = scores.map((score, index) => {
    const x = scores.length === 1 ? (left + right) / 2 : left + index * (right - left) / (scores.length - 1);
    const y = bottom - (Math.max(0, Math.min(score, 100)) / 100) * (bottom - top);
    return [x, y];
  });
  const line = points.map(([x, y]) => `${x},${y}`).join(" ");
  const area = `${left},${bottom} ${line} ${right},${bottom}`;
  const gridLines = [0, 1, 2, 3].map((index) => {
    const y = top + index * (bottom - top) / 3;
    return `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#f0f0f6" stroke-dasharray="3 5"/>`;
  }).join("");
  const dots = points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.3" fill="#fff" stroke="#7669df" stroke-width="2"/>`).join("");
  chart.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Team performance scores, average ${average} percent">
    <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#8175e5" stop-opacity=".19"/><stop offset="100%" stop-color="#8175e5" stop-opacity="0"/></linearGradient></defs>
    ${gridLines}<polygon points="${area}" fill="url(#chartFill)"/><polyline points="${line}" fill="none" stroke="#7669df" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${dots}
  </svg>`;
}

function renderDepartments() {
  const counts = Object.keys(departmentLabels).map((key) => ({
    key, label: departmentLabels[key],
    count: state.employees.filter((employee) => employee.department === key).length,
  }));
  const max = Math.max(1, ...counts.map((department) => department.count));
  document.getElementById("department-chart").innerHTML = counts.map((department) => `
    <div class="department-row">
      <span class="department-name">${department.label}</span>
      <span class="department-track"><span class="department-fill" style="display:block;width:${department.count ? Math.max(8, department.count / max * 100) : 0}%"></span></span>
      <span class="department-number">${department.count}</span>
    </div>`).join("");
}

function renderDirectory() {
  const head = document.getElementById("employee-table-head");
  const body = document.getElementById("employee-table-body");
  const rows = visibleEmployees();
  if (state.view === "people") {
    head.innerHTML = "<tr><th>EMPLOYEE</th><th>DEPARTMENT</th><th>MONTHLY SALARY</th><th>LEAVE BALANCE</th><th>LAST NET PAY</th><th></th></tr>";
  } else if (state.view === "performance") {
    head.innerHTML = "<tr><th>EMPLOYEE</th><th>DEPARTMENT</th><th>PERFORMANCE</th><th>RATING</th><th>ROLE</th><th></th></tr>";
  } else {
    head.innerHTML = "<tr><th>EMPLOYEE</th><th>EMPLOYEE ID</th><th>DEPARTMENT</th><th>ROLE</th><th>PERFORMANCE</th><th>MONTHLY SALARY</th><th></th></tr>";
  }
  if (!rows.length) {
    body.innerHTML = `<tr><td class="empty-state" colspan="7"><strong>${state.employees.length ? "No matching teammates" : "Your team starts here"}</strong>${state.employees.length ? "Try another search or department." : "Add your first employee to bring your workspace to life."}</td></tr>`;
  } else {
    body.innerHTML = rows.map((employee, index) => renderEmployeeRow(employee, index)).join("");
  }
  document.getElementById("employee-count-label").textContent = `Showing ${rows.length} of ${state.employees.length} ${state.employees.length === 1 ? "employee" : "employees"}`;
}

function personCell(employee, index) {
  return `<div class="person-cell"><span class="person-avatar tone-${index % 4}">${escapeHtml(initials(employee.name))}</span>
    <span class="person-meta"><strong>${escapeHtml(titleCase(employee.name))}</strong><span>${escapeHtml(employee.designation || roleLabels[employee.role] || titleCase(employee.role))}</span></span></div>`;
}

function departmentTag(department) {
  return `<span class="department-tag ${escapeHtml(department)}">${escapeHtml(departmentLabels[department] || titleCase(department))}</span>`;
}

function renderEmployeeRow(employee, index) {
  const score = Number(employee.performance || 0);
  const action = state.view === "performance" ? "performance" : state.view === "people" ? "manage" : "actions";
  const actionLabel = state.view === "performance" ? "Update" : state.view === "people" ? "Manage" : "⋯";
  if (state.view === "people") {
    return `<tr><td>${personCell(employee, index)}</td><td>${departmentTag(employee.department)}</td>
      <td class="salary-cell">${currency.format(Number(employee.base_salary || 0))}</td>
      <td class="leave-cell">${Number(employee.leave_balance ?? 15)} days</td>
      <td class="salary-cell">${employee.net_salary == null ? "—" : currency.format(Number(employee.net_salary))}</td>
      <td><button class="row-action" data-action="${action}" data-id="${escapeHtml(employee.employee_id)}" aria-label="Manage ${escapeHtml(employee.name)}">${actionLabel}</button></td></tr>`;
  }
  if (state.view === "performance") {
    return `<tr><td>${personCell(employee, index)}</td><td>${departmentTag(employee.department)}</td>
      <td><span class="score-cell"><span class="score-track"><span class="score-fill" style="display:block;width:${score}%"></span></span>${score}%</span></td>
      <td><span class="rating-tag ${ratingClass(score)}">${getRating(score)}</span></td>
      <td><span class="role-tag">${escapeHtml(roleLabels[employee.role] || titleCase(employee.role))}</span></td>
      <td><button class="row-action" data-action="${action}" data-id="${escapeHtml(employee.employee_id)}" aria-label="Update ${escapeHtml(employee.name)} performance">${actionLabel}</button></td></tr>`;
  }
  return `<tr><td>${personCell(employee, index)}</td><td class="id-cell">${escapeHtml(employee.employee_id)}</td>
    <td>${departmentTag(employee.department)}</td><td><span class="role-tag">${escapeHtml(roleLabels[employee.role] || titleCase(employee.role))}</span></td>
    <td><span class="score-cell"><span class="score-track"><span class="score-fill" style="display:block;width:${score}%"></span></span>${score}%</span></td>
    <td class="salary-cell">${currency.format(Number(employee.base_salary || 0))}</td>
    <td><button class="row-action" data-action="${action}" data-id="${escapeHtml(employee.employee_id)}" aria-label="Actions for ${escapeHtml(employee.name)}">${actionLabel}</button></td></tr>`;
}

const modal = document.getElementById("modal-backdrop");
const modalForm = document.getElementById("modal-form");
function openModal({ title, description, kicker = "PEOPLEOS", symbol = "✳", fields, submitLabel, onSubmit }) {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-description").textContent = description;
  document.getElementById("modal-kicker").textContent = kicker;
  document.getElementById("modal-symbol").textContent = symbol;
  modalForm.innerHTML = `${fields}<button class="button button-primary modal-submit" type="submit">${submitLabel}</button>`;
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  const firstInput = modalForm.querySelector("input, select, button");
  if (firstInput) firstInput.focus();
  modalForm.onsubmit = async (event) => {
    event.preventDefault();
    const submit = modalForm.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await onSubmit(new FormData(modalForm));
      closeModal();
    } catch (error) {
      showToast(error.message, "error");
      submit.disabled = false;
    }
  };
}

function field(name, label, { type = "text", required = true, placeholder = "", min, max, step, value = "", options } = {}) {
  const attrs = [
    `name="${escapeHtml(name)}"`,
    `type="${type}"`,
    required ? "required" : "",
    placeholder ? `placeholder="${escapeHtml(placeholder)}"` : "",
    min != null ? `min="${min}"` : "",
    max != null ? `max="${max}"` : "",
    step != null ? `step="${step}"` : "",
    value !== "" ? `value="${escapeHtml(value)}"` : "",
  ].filter(Boolean).join(" ");
  if (options) {
    return `<div class="form-field"><label for="field-${name}">${label}</label><select id="field-${name}" name="${name}" ${required ? "required" : ""}>${options.map(([optionValue, optionLabel]) => `<option value="${escapeHtml(optionValue)}">${escapeHtml(optionLabel)}</option>`).join("")}</select></div>`;
  }
  return `<div class="form-field"><label for="field-${name}">${label}</label><input id="field-${name}" ${attrs}></div>`;
}

function openAddEmployee() {
  const fields = `<div class="form-grid">
    ${field("name", "Full name", { placeholder: "e.g. Maya Chen" })}
    ${field("employee_id", "Employee ID", { placeholder: "e.g. emp2" })}
    ${field("department", "Department", { options: [["engineer", "Engineering"], ["design", "Design"], ["product", "Product"], ["hr", "People & HR"]] })}
    ${field("role", "Seniority", { options: [["junior", "Junior"], ["mid", "Mid-level"], ["senior", "Senior"]] })}
    ${field("designation", "Job title", { required: false, placeholder: "e.g. Product designer" })}
    ${field("base_salary", "Monthly salary (₹)", { type: "number", min: "0", step: "0.01", placeholder: "25000", value: "25000" })}
  </div>`;
  openModal({
    title: "Add a teammate",
    description: "Create an employee profile in your workspace.",
    kicker: "GROW YOUR TEAM",
    fields,
    submitLabel: "Add employee",
    onSubmit: async (form) => {
      await request("/api/employees", { method: "POST", body: JSON.stringify(Object.fromEntries(form.entries())) });
      await refreshEmployees();
      showToast("Employee added to your team.");
    },
  });
}

function openPerformance(employee) {
  const fields = `<div class="form-grid">${field("performance", "Performance score", { type: "number", min: "0", max: "100", step: "1", value: String(employee.performance || 0) })}</div>`;
  openModal({
    title: "Update performance",
    description: `Set a new score for ${titleCase(employee.name)}. Choose any whole number from 0 to 100.`,
    kicker: "TEAM GROWTH",
    fields,
    submitLabel: "Save score",
    onSubmit: async (form) => {
      await request(`/api/employees/${encodeURIComponent(employee.employee_id)}/performance`, {
        method: "PATCH", body: JSON.stringify({ performance: Number(form.get("performance")) }),
      });
      await refreshEmployees();
      showToast("Performance score updated.");
    },
  });
}

function openLeave(employee) {
  const balance = Number(employee.leave_balance ?? 15);
  const fields = `<div class="form-grid">${field("days", `Days to apply · ${balance} available`, { type: "number", min: "1", max: String(balance), step: "1", placeholder: "1" })}</div>`;
  openModal({
    title: "Apply for leave",
    description: `Request leave for ${titleCase(employee.name)}. Approved days are deducted from their current balance.`,
    kicker: "LEAVE MANAGEMENT",
    fields,
    submitLabel: "Submit leave request",
    onSubmit: async (form) => {
      await request(`/api/employees/${encodeURIComponent(employee.employee_id)}/leave`, {
        method: "PATCH", body: JSON.stringify({ days: Number(form.get("days")) }),
      });
      await refreshEmployees();
      showToast("Leave approved and balance updated.");
    },
  });
}

function openSalary(employee) {
  const fields = `<div class="form-grid">
    ${field("bonus", "Bonus (₹)", { type: "number", min: "0", step: "0.01", value: "0" })}
    ${field("deductions", "Deductions (₹)", { type: "number", min: "0", step: "0.01", value: "0" })}
    ${field("overtime_hours", "Overtime hours", { type: "number", min: "0", step: "0.5", value: "0" })}
  </div><p class="form-field"><small>Overtime is calculated at ₹200 per hour. Tax is 10% of taxable pay.</small></p>`;
  openModal({
    title: "Calculate salary",
    description: `Calculate take-home pay for ${titleCase(employee.name)} using their base monthly salary of ${currency.format(Number(employee.base_salary || 0))}.`,
    kicker: "PAYROLL",
    fields,
    submitLabel: "Calculate net pay",
    onSubmit: async (form) => {
      const result = await request(`/api/employees/${encodeURIComponent(employee.employee_id)}/salary`, {
        method: "PATCH",
        body: JSON.stringify({
          bonus: Number(form.get("bonus")),
          deductions: Number(form.get("deductions")),
          overtime_hours: Number(form.get("overtime_hours")),
        }),
      });
      await refreshEmployees();
      showToast(`Net pay: ${currency.format(Number(result.employee.net_salary))}`);
    },
  });
}

function openEmployeeActions(employee) {
  const choices = `<div class="action-choices">
    <button class="button action-choice" type="button" data-choice="performance">↗ <span><strong>Update performance</strong><small>Record their latest review score</small></span><b>›</b></button>
    <button class="button action-choice" type="button" data-choice="leave">◷ <span><strong>Apply for leave</strong><small>${Number(employee.leave_balance ?? 15)} days currently available</small></span><b>›</b></button>
    <button class="button action-choice" type="button" data-choice="salary">₹ <span><strong>Calculate salary</strong><small>Estimate monthly take-home pay</small></span><b>›</b></button>
  </div>`;
  openModal({ title: titleCase(employee.name), description: "Choose an action for this employee.", kicker: employee.employee_id, symbol: initials(employee.name), fields: choices, submitLabel: "Done" });
  modalForm.querySelector('[type="submit"]').hidden = true;
  modalForm.querySelectorAll("[data-choice]").forEach((button) => button.addEventListener("click", () => {
    if (button.dataset.choice === "performance") openPerformance(employee);
    if (button.dataset.choice === "leave") openLeave(employee);
    if (button.dataset.choice === "salary") openSalary(employee);
  }));
}

function closeModal() {
  modal.hidden = true;
  document.body.style.overflow = "";
  modalForm.innerHTML = "";
}

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.getElementById("toast-region").appendChild(toast);
  window.setTimeout(() => toast.remove(), 3500);
}

document.getElementById("add-employee").addEventListener("click", openAddEmployee);
document.getElementById("employee-search").addEventListener("input", (event) => {
  state.search = event.target.value;
  renderDirectory();
});
document.getElementById("department-filter").addEventListener("change", (event) => {
  state.department = event.target.value;
  renderDirectory();
});
document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", () => {
  state.view = link.dataset.view;
  render();
  document.getElementById("sidebar").classList.remove("open");
}));
document.querySelectorAll("[data-open-view]").forEach((button) => button.addEventListener("click", () => {
  state.view = button.dataset.openView;
  render();
}));
document.getElementById("employee-table-body").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const employee = state.employees.find((item) => item.employee_id === button.dataset.id);
  if (!employee) return;
  if (button.dataset.action === "performance") openPerformance(employee);
  else if (button.dataset.action === "manage") openEmployeeActions(employee);
  else openEmployeeActions(employee);
});
document.getElementById("modal-close").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => { if (event.target === modal) closeModal(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !modal.hidden) closeModal(); });
document.getElementById("menu-toggle").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));

refreshEmployees().catch((error) => {
  document.getElementById("stats-grid").innerHTML = `<article class="panel empty-state"><strong>Couldn't load your workspace</strong>${escapeHtml(error.message)}<br><br>Start the backend with <code>python main.py</code> and reload.</article>`;
  showToast(error.message, "error");
});
