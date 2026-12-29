// ===== Finora CRM - single backend file. Replaces Code.gs and System =====
const OWNERS = {
  AJU: { name: "Arjun",     email: "arjunfinancecorner@gmail.com", site: "https://arjunfinancecorner.github.io/Finora/",           book: "https://calendar.app.google/4htoAjpksm9SyUno8" },
  SAN: { name: "Sangeetha", email: "",                             site: "https://arjunfinancecorner.github.io/Finora/sangeetha/", book: "" }
};
const HOT_INCOME = 30000, HOT_BUDGET = 3000, MIN_INCOME = 20000, MIN_BUDGET = 2000;
function own_(k) { return OWNERS[k] || OWNERS.AJU; }
function mailOf_(r) { return own_(r.lead_owner).email || OWNERS.AJU.email; }

function doPost(e) {
  const res = intake_(e);                       // save the lead first
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.status === "Completed" || d.consult_prompt === "requested" || d.cta_clicked) syncCRM();
  } catch (err) { console.error(err); }
  return res;
}

// Priority = buying capacity 45 + need 30 + interest 25. Capacity decides Hot, not clicks alone.
function scoreLead_(r) {
  const income = +r.take_home || 0, budget = Math.max(+r.comfort_invest || 0, +r.premium_budget || 0);
  const said = String(r.budget_choice || "") !== "";
  const stars = [["Term", +r.star_term || 0], ["Health", +r.star_health || 0], ["Mutual Fund", +r.star_mf || 0], ["Life", +r.star_life || 0]].sort((a, b) => b[1] - a[1]);
  const mx = stars[0][1];
  const asked = /WhatsApp|Call/.test(String(r.cta_clicked || "")) || r.consult_prompt === "requested";
  const capacity = (income >= 150000 ? 25 : income >= 60000 ? 21 : income >= HOT_INCOME ? 16 : income >= MIN_INCOME ? 8 : 0) +
    (budget >= 5000 ? 20 : budget >= HOT_BUDGET ? 15 : budget >= MIN_BUDGET ? 8 : 0);
  const ps = Math.min(100, capacity + mx * 6 + (asked ? 20 : 0) + (r.pdf_downloaded === "Yes" ? 3 : 0) + (r.goal_target ? 2 : 0));
  let tier = "Warm";
  if (r.job_type === "Not earning" || income < MIN_INCOME || (said && budget < MIN_BUDGET)) tier = "Nurture";
  else if (income >= HOT_INCOME && budget >= HOT_BUDGET && mx >= 4 && asked) tier = "Hot";
  return { ps: ps, tier: tier, product: mx ? stars[0][0] : "" };
}

const OWNER_EMAIL = "arjunfinancecorner@gmail.com";
const TOKEN = "FINORA-CHK-2026";
const MASTER = "LEADS", HIST = "ASSESSMENTS";

const COLS = ["customer_id","id","created_at","lead_date","completed_at","updated_at","stage","name","country_code","mobile","status","tier","priority_score","cta_clicked","cta_at","advisor_note","score_total","source","take_home","expense","loan_emi","monthly_invest","other_savings","surplus","remaining","needs_amount","wants_amount","expense_breakdown","outstanding_loans","age","marital","dependents","concern","emergency_months","invest_rate_pct","high_interest_loan","retirement_status","retirement_plan","term_cover","term_status","gap_term","health_cover","health_status","gap_health","nominee_status","comfort_invest","goal_target","goal_years","score_cash","score_debt","score_wealth","score_protection","score_planning","star_term","star_health","star_mf","star_life","priority_gaps","answers","term_target","health_target","emergency_target","pdf_downloaded","pdf_downloaded_at","consult_prompt","consult_topic","consult_time","callback_at","investing_status","emergency_status","goal_status","budget_choice","budget_type","premium_budget","consent","assessments","previous_score","duration_sec","review_flag","shared_with","next_follow_up","notes","lead_owner","job_type","likely_product","booking_opened"];
const DATE_COLS = ["created_at","lead_date","completed_at","updated_at","cta_at","pdf_downloaded_at","callback_at"];
const STAGES = ["", "Started", "Profile", "Completed", "PDF Downloaded", "CTA Clicked", "Callback Requested"];

// ---- what the page is allowed to send (everything else is dropped) ----
const N = (a, b) => ({ t: "num", min: a, max: b }), I = (a, b) => ({ t: "int", min: a, max: b }), S = m => ({ t: "str", max: m }), E = v => ({ t: "enum", v: v });
const SPEC = {
  advisor: S(40), job_type: E(["Salaried", "Business", "Not earning"]), booking_opened: E(["Yes"]),
  name: { t: "name" }, country_code: { t: "cc" }, mobile: { t: "mobile" }, status: E(["Incomplete", "Completed"]), source: S(40), consent: S(40),
  age: I(18, 75), marital: E(["Single", "Married"]), dependents: I(0, 15), take_home: N(1000, 99999999),
  expense: N(0, 99999999), loan_emi: N(0, 99999999), monthly_invest: N(0, 99999999), other_savings: N(0, 99999999), outstanding_loans: N(0, 99999999),
  surplus: N(-99999999, 99999999), remaining: N(-99999999, 99999999), needs_amount: N(0, 99999999), wants_amount: N(0, 99999999), expense_breakdown: S(600),
  term_target: N(0, 999999999), health_target: N(0, 999999999), emergency_target: N(0, 999999999),
  score_total: I(0, 100), score_cash: I(0, 100), score_debt: I(0, 100), score_wealth: I(0, 100), score_protection: I(0, 100), score_planning: I(0, 100),
  star_term: I(1, 5), star_health: I(1, 5), star_mf: I(1, 5), star_life: I(1, 5), priority_gaps: S(300), answers: S(400),
  concern: S(60), emergency_months: N(0, 60), invest_rate_pct: N(0, 1000), high_interest_loan: E(["Yes", "No", "Not sure"]),
  retirement_status: E(["Yes", "Partly", "Partial", "No"]), retirement_plan: S(60), term_cover: S(40), term_status: S(90), gap_term: N(0, 9999999999),
  health_cover: S(40), health_status: S(90), gap_health: N(0, 9999999999), nominee_status: E(["Yes", "Partly", "Partial", "No", "Not sure"]),
  comfort_invest: N(0, 99999999), goal_target: S(40), goal_years: S(30),
  pdf_downloaded: E(["Yes"]), cta_clicked: E(["WhatsApp", "Call"]), consult_prompt: E(["shown", "yes", "later", "requested"]), consult_topic: S(60), consult_time: E(["Morning", "Afternoon", "Evening", "WhatsApp"]), investing_status: E(["Yes", "Partly", "No"]), emergency_status: E(["Yes", "Partly", "No"]), goal_status: E(["Yes", "Partly", "No"]), budget_choice: S(40), budget_type: E(["invest", "premium"]), premium_budget: N(0, 99999999), duration_sec: I(0, 86400)
};

function doGet() { return ContentService.createTextOutput("Finora CRM is running"); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function clean_(d) {
  const o = {}, bad = k => ({ err: "bad_" + k });
  for (const k of Object.keys(d)) {
    if (k === "t" || k === "website") continue;
    if (k === "id") { if (!/^[A-Za-z0-9_-]{6,40}$/.test(String(d.id))) return bad(k); o.id = String(d.id); continue; }
    if (k === "confirm") { if (d.confirm !== "same" && d.confirm !== "different") return bad(k); o.confirm = d.confirm; continue; }
    const s = SPEC[k]; if (!s) continue;                       // unknown keys are dropped
    let v = d[k]; if (v === "" || v === null || v === undefined) continue;
    if (s.t === "name") { v = String(v).trim().replace(/\s+/g, " "); if (v.replace(/[^A-Za-z\u0B80-\u0BFF]/g, "").length < 3 || v.length > 60 || !/^[A-Za-z\u0B80-\u0BFF .'-]+$/.test(v)) return bad(k); }
    else if (s.t === "cc") { v = String(v).replace(/\D/g, ""); if (!/^\d{1,4}$/.test(v)) return bad(k); }
    else if (s.t === "mobile") { v = String(v).replace(/\D/g, ""); if (!/^\d{6,14}$/.test(v)) return bad(k); }
    else if (s.t === "enum") { if (s.v.indexOf(v) < 0) return bad(k); }
    else if (s.t === "str") { v = String(v); if (v.length > s.max) return bad(k); }
    else { v = Number(v); if (!isFinite(v) || v < s.min || v > s.max || (s.t === "int" && v % 1)) return bad(k); }
    o[k] = v;
  }
  if (o.mobile) {
    if (!o.country_code) return bad("country_code");
    if (o.country_code === "91" && !/^[6-9]\d{9}$/.test(o.mobile)) return bad("mobile");
  }
  return { d: o };
}

function intake_(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    let d; try { d = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: 0, err: "json" }); }
    if (d.t !== TOKEN) return json_({ ok: 0, err: "token" });
    if (d.website) return json_({ ok: 1 });                      // honeypot filled = bot
    const c = clean_(d); if (c.err) return json_({ ok: 0, err: c.err });
    const q = c.d, cta = q.cta_clicked; delete q.cta_clicked;
    const owner = /^san/i.test(q.advisor || "") ? "SAN" : "AJU"; delete q.advisor;
    Object.keys(q).forEach(k => { if (typeof q[k] === "string" && /^[=+\-@]/.test(q[k])) q[k] = "'" + q[k]; });

    const ss = SpreadsheetApp.getActiveSpreadsheet(), sh = getMaster_(ss);
    const h = headers_(sh); ensureCols_(sh, h, COLS);
    const ix = k => h.indexOf(k), col = k => h.indexOf(k) + 1;
    const n = sh.getLastRow(), data = n > 1 ? sh.getRange(2, 1, n - 1, h.length).getValues() : [];
    let ri = -1;
    for (let i = 0; i < data.length; i++) if (String(data[i][ix("id")]) === q.id) { ri = i; break; }

    // ---- customer answered "is this you?" for a shared mobile number ----
    if (q.confirm) {
      if (ri < 0) return json_({ ok: 1 });
      const rn = ri + 2, shared = String(data[ri][ix("shared_with")] || "");
      if (q.confirm === "same" && shared) {
        const oi = data.findIndex(r => String(r[ix("customer_id")]) === shared);
        if (oi >= 0) { sh.getRange(oi + 2, col("id")).setValue(q.id); sh.deleteRow(rn); return json_({ ok: 1, merged: shared }); }
      }
      if (q.confirm === "different") {
        if (!data[ri][ix("customer_id")]) { const cid = nextCustomerId_(sh, h); sh.getRange(rn, col("customer_id")).setValue(cid); }
        sh.getRange(rn, col("review_flag")).setValue("Confirmed different person (shared mobile with " + shared + ")");
      }
      return json_({ ok: 1 });
    }

    // ---- find returning customer: same mobile + same first name; different name = conflict ----
    let returning = false, conflict = "";
    if (ri < 0 && q.mobile) {
      const cands = []; data.forEach((r, i) => { if (String(r[ix("mobile")]) === String(q.mobile) && String(r[ix("country_code")]) === String(q.country_code)) cands.push(i); });
      if (cands.length) {
        const m = cands.find(i => sameFirst_(data[i][ix("name")], q.name));
        if (m !== undefined) { ri = m; returning = true; } else conflict = String(data[cands[0]][ix("customer_id")] || "existing row");
      }
    }
    let rowNum, isNew = false;
    if (ri < 0) {
      const cid = conflict ? "" : nextCustomerId_(sh, h);
      sh.appendRow(h.map(k => k === "customer_id" ? cid : k === "id" ? q.id : k === "created_at" ? new Date() : k === "stage" ? "Started" :
        k === "shared_with" ? conflict : k === "review_flag" ? (conflict ? "Shared mobile: name differs from " + conflict : "") : ""));
      rowNum = sh.getLastRow(); isNew = true;
    } else rowNum = ri + 2;
    const get = k => sh.getRange(rowNum, col(k)).getValue(), set = (k, v) => sh.getRange(rowNum, col(k)).setValue(v);
    const flag = t => { const f = String(get("review_flag") || ""); if (f.indexOf(t) < 0) set("review_flag", f ? f + "; " + t : t); };

    if (returning) {
      set("id", q.id);
      if (get("status") === "Completed" && q.status === "Incomplete") { set("updated_at", new Date()); return json_({ ok: 1 }); }
    }
    const wasCompleted = get("status") === "Completed", oldScore = get("score_total"), oldTier = String(get("tier") || "");
    Object.keys(q).forEach(k => { if (k !== "id") set(k, q[k]); });
    if (!get("lead_owner")) set("lead_owner", owner);      // first owner keeps the lead

    let cand = isNew ? 1 : 0;
    if (q.take_home) cand = Math.max(cand, 2);
    if (q.status === "Completed") cand = Math.max(cand, 3);
    if (q.pdf_downloaded) cand = Math.max(cand, 4);
    if (cta) cand = Math.max(cand, 5);
    if (q.consult_prompt === "requested") cand = Math.max(cand, 6);
    if (cand > STAGES.indexOf(String(get("stage") || ""))) set("stage", STAGES[cand]);
    if (q.pdf_downloaded && !get("pdf_downloaded_at")) set("pdf_downloaded_at", new Date());
    if (q.consult_prompt === "requested" && !get("callback_at")) set("callback_at", new Date());
    if (cta) { if (!get("cta_at")) set("cta_at", new Date()); set("cta_clicked", mergeCta_(String(get("cta_clicked") || ""), cta)); }

    if (q.status === "Completed") {
      set("completed_at", new Date());
      if (!get("lead_date")) set("lead_date", new Date());
      if (wasCompleted && oldScore !== "") set("previous_score", oldScore);
      set("assessments", (Number(get("assessments")) || 0) + 1);
      if (!get("customer_id")) { const cid = nextCustomerId_(sh, h); set("customer_id", cid); }
      if (q.duration_sec !== undefined && q.duration_sec < 12) flag("Completed very fast (possible bot)");
    }
    set("updated_at", new Date());

    if (get("status") === "Completed") {
      const r = scoreLead_(readRow_(sh, h, rowNum));
      set("priority_score", r.ps); set("tier", r.tier); set("likely_product", r.product);
      const full = readRow_(sh, h, rowNum);
      set("advisor_note", buildNote_(full));
      if (q.status === "Completed") appendHistory_(ss, full);
      if (q.consult_prompt === "requested") alertCallback_(full);
      else if (r.tier === "Hot" && oldTier !== "Hot") alertHot_(full);
    }
    return json_({ ok: 1, conflict: !!conflict });
  } finally { lock.releaseLock(); }
}

function getMaster_(ss) { return ss.getSheetByName(MASTER) || ss.getSheetByName("MASTER LEADS") || ss.insertSheet(MASTER); }
function headers_(sh) { const n = sh.getLastColumn(); return n ? sh.getRange(1, 1, 1, n).getValues()[0].map(String) : []; }
function ensureCols_(sh, h, keys) { keys.forEach(k => { if (h.indexOf(k) < 0) { h.push(k); sh.getRange(1, h.length).setValue(k); } }); }
function readRow_(sh, h, rowNum) { const v = sh.getRange(rowNum, 1, 1, h.length).getValues()[0], o = {}; h.forEach((k, i) => o[k] = v[i]); return o; }
function normFirst_(s) { return String(s || "").toLowerCase().replace(/[^a-z\u0B80-\u0BFF ]/g, "").trim().split(/\s+/)[0] || ""; }
function sameFirst_(a, b) { const x = normFirst_(a), y = normFirst_(b); return !!x && !!y && (x === y || (x.length >= 3 && y.length >= 3 && (x.indexOf(y) === 0 || y.indexOf(x) === 0))); }

function nextCustomerId_(sh, h) {   // only called inside the script lock
  const c = h.indexOf("customer_id") + 1; let max = 0;
  if (sh.getLastRow() > 1) sh.getRange(2, c, sh.getLastRow() - 1, 1).getValues().forEach(r => { const m = /^C(\d+)$/.exec(String(r[0])); if (m) max = Math.max(max, +m[1]); });
  return "C" + String(max + 1).padStart(4, "0");
}
function mergeCta_(old, add) {
  const wa = /WhatsApp/.test(old) || /WhatsApp/.test(add), call = /Call/.test(old) || /Call/.test(add);
  return wa && call ? "WhatsApp + Call" : wa ? "WhatsApp" : call ? "Call" : "";
}

function money_(n) {
  n = Math.round(+n || 0);
  if (n >= 10000000) return "₹" + (n / 10000000).toFixed(2).replace(/\.?0+$/, "") + " Cr";
  if (n >= 100000) return "₹" + (n / 100000).toFixed(2).replace(/\.?0+$/, "") + " L";
  return "₹" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
// Short advisor summary built only from the customer's actual answers (no AI, no product recommendation)
function buildNote_(r) {
  const p = [];
  p.push(money_(r.take_home) + "/month" + (r.age ? ", age " + r.age : "") + (+r.dependents ? ", " + r.dependents + " dependents" : ""));
  if (r.investing_status) p.push("Investing 20%: " + r.investing_status);
  if (r.emergency_status) p.push("Emergency fund (" + money_(r.emergency_target) + "): " + r.emergency_status);
  if (r.term_cover) p.push("Term cover (benchmark " + money_(r.term_target) + "): " + r.term_cover);
  if (r.health_cover) p.push("Health cover (benchmark " + money_(r.health_target) + "): " + r.health_cover);
  if (r.high_interest_loan === "Yes") p.push("Has loan above 15% interest");
  if (r.retirement_status && r.retirement_status !== "Yes") p.push("Retirement fund: " + r.retirement_status + (r.retirement_plan ? " (wants: " + r.retirement_plan + ")" : ""));
  if (r.goal_target) p.push("Goal: " + r.goal_target + (r.goal_years ? " in " + r.goal_years : ""));
  if (r.budget_choice && r.budget_choice !== "Not right now") p.push((r.budget_type === "premium" ? "Premium budget " : "Can invest ") + r.budget_choice + "/month");
  if (r.concern) p.push("Concern: " + r.concern);
  const cta = String(r.cta_clicked || "");
  if (r.consult_prompt === "requested") p.push("CALLBACK REQUESTED" + (r.consult_topic ? " for " + r.consult_topic : "") + (r.consult_time ? ", " + r.consult_time : ""));
  else p.push(cta ? cta + " clicked" : r.pdf_downloaded === "Yes" ? "PDF downloaded, no contact yet" : "");
  p.push("Covers self-reported");
  const top = String(r.priority_gaps || "").split(" | ").filter(x => x).slice(0, 3).map((x, i) => (i + 1) + ") " + x).join(" ");
  return (p.filter(x => x).join(". ") + (top ? ". Discuss: " + top : "")).slice(0, 600);
}

function alertCallback_(r) {
  try {
    MailApp.sendEmail(mailOf_(r), "CALLBACK (" + r.tier + "): " + r.name + " (" + r.customer_id + ")",
      "Wants a call: " + (r.consult_topic || "general") + ", " + (r.consult_time || "any time") + "\n\n" + r.advisor_note +
      "\n\nMobile: +" + r.country_code + " " + r.mobile + "\nCall as soon as possible (working hours).");
  } catch (err) {}
}

function alertHot_(r) {
  try {
    MailApp.sendEmail(mailOf_(r), "HOT lead: " + r.name + " (" + r.customer_id + ")",
      r.advisor_note + "\n\nCustomer: " + r.customer_id + "\nMobile: +" + r.country_code + " " + r.mobile +
      "\nPriority: " + r.priority_score + "   Health score: " + r.score_total + "\n\nCall within 1 hour (working hours).");
  } catch (err) {}
}
function appendHistory_(ss, r) {
  const head = ["customer_id","completed_at","assessment_no","score_total","score_cash","score_debt","score_wealth","score_protection","score_planning","tier","priority_score","term_cover","health_cover","emergency_months","invest_rate_pct","concern","answers"];
  const s = ss.getSheetByName(HIST) || ss.insertSheet(HIST);
  if (!s.getLastRow()) s.getRange(1, 1, 1, head.length).setValues([head]);
  s.appendRow(head.map(k => k === "completed_at" ? new Date() : k === "assessment_no" ? r.assessments : r[k] === undefined ? "" : r[k]));
}

// =============== CRM FLOW ===============
const CRM_YEAR = 2027;
const CRM_HEAD = ["Alert","Owner","Name","Tier","Next step","WhatsApp","Done ✔","Stage","Customer details","Pitch points","Notes","Mobile","Score","Top gap","Due","Need","Objection","Lost reason","Meeting date","Premium ₹","Referral","Source","ID","Count"];
const CRM_STAGES = ["New","Contacted","Booked","Missed","Attended","Proposal","Won","Lost","Stop"];
const CRM_LISTS = { "Stage": CRM_STAGES, "Need": ["Term","Health","Mutual Fund","Life","Retirement","Other"],
  "Objection": ["None","Budget","Trust","Timing","Family decision","Other"],
  "Lost reason": ["Not interested","Budget","Already covered","Competitor","No response","Not eligible","Other"] };

function C_(k) { return CRM_HEAD.indexOf(k) + 1; }
function day_(d) { const x = d ? new Date(d) : new Date(); x.setHours(0, 0, 0, 0); return x; }
function plus_(n, from) { const d = day_(from); d.setDate(d.getDate() + n); return d; }
function txt_(v) { return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v; }
function link_(phone, text, label) { return '=HYPERLINK("https://wa.me/' + phone + "?text=" + encodeURIComponent(text) + '","' + label + '")'; }
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function tab_(n) { return ss_().getSheetByName(n) || ss_().insertSheet(n); }

// ---------- what is the next step for this lead ----------
function step_(o, l) {
  const n = +o.Count || 0, inc = l.status !== "Completed";
  const seq = (names, i) => names[i] || "Nurture";
  switch (o.Stage) {
    case "New": case "Contacted": return { name: seq(inc ? ["First message","F1"] : ["First message","F1","F2","F3","Final"], n), msg: true };
    case "Booked": return n ? { name: "Mark Attended / Missed", msg: false } : { name: o["Meeting date"] ? "Meeting reminder" : "Fill meeting date", msg: !!o["Meeting date"] };
    case "Missed": return { name: seq(["Rebook 1","Rebook 2"], n), msg: true };
    case "Attended": return { name: o.Need && o.Objection ? "Send proposal, then Stage = Proposal" : "Fill Need + Objection", msg: false };
    case "Proposal": return { name: seq(["P1","P2","P3","P4"], n), msg: true };
    case "Won": return n ? null : { name: "Welcome + referral", msg: true };
    case "Lost": return { name: "Reactivate", msg: true };
    default: return null;
  }
}

function nextDue_(o, l) {   // after "Done"
  const n = +o.Count, gap = a => n <= a.length ? a[n - 1] : n === a.length + 1 ? 30 : 90;
  if (o.Stage === "Contacted") return plus_(gap(l.status !== "Completed" ? [1] : [1,2,4,8]));
  if (o.Stage === "Proposal") return plus_(gap([2,4,8]));
  if (o.Stage === "Missed") return plus_(gap([2]));
  if (o.Stage === "Booked") return day_(o["Meeting date"]);
  if (o.Stage === "Lost") return plus_(90);
  return "";
}

function firstDue_(o) {   // when the stage is entered
  if (o.Stage === "Booked") return o["Meeting date"] ? new Date(Math.max(plus_(-1, o["Meeting date"]).getTime(), day_().getTime())) : day_();
  if (o.Stage === "Attended" || o.Stage === "Proposal") return plus_(1);
  if (o.Stage === "Lost") return plus_(90);
  return o.Stage === "Stop" ? "" : day_();
}

function message_(o, l, step) {
  const first = String(l.name || "").trim().split(/\s+/)[0], gap = String(o["Top gap"] || "money planning");
  const me = own_(o.Owner), hi = "Hi " + first + ", naan " + me.name + ", Finora Capital. ", book = me.book ? " Time book panna: " + me.book : " Eppo call pannalam?", stop = " (Message venaam na STOP nu reply pannunga.)";
  let m;
  if (o.Stage === "Booked") m = "Namma call " + Utilities.formatDate(day_(o["Meeting date"]), ss_().getSpreadsheetTimeZone(), "dd MMM") + " fix aagirukku. Andha time-la free-ah irupeenga-la?";
  else if (o.Stage === "Missed") m = "Namma call miss aayiduchu. Innoru time fix pannalama?" + book;
  else if (o.Stage === "Won") m = "Welcome! Unga family or friends-la yaaravadhu financial health check panna virumbinaa indha free link share pannunga: " + me.site + "?src=ref-" + l.customer_id;
  else if (o.Stage === "Lost" || step === "Reactivate" || step === "Nurture") m = "Konja naal aachu. Unga financial plan-la edhavadhu help venuma?" + book;
  else if (o.Stage === "Proposal") m = { P1: "Proposal kedachudha? Paathuttu sollunga.", P2: "Proposal-la edhavadhu doubt irukka?", P3: "Proposal pathi enna mudivu pannirukkeenga?", P4: "Proposal pathi idhu last follow-up. Eppo venumnaalum message pannunga." }[step];
  else if (l.status !== "Completed") m = "Unga Financial Health Checkup paathiyila nikkudhu. 2 mins-la mudichu score paarunga: " + me.site;
  else m = { "First message": "Unga Financial Health Score " + l.score_total + "/100. Mudhalla gavanikka vendiyadhu: " + gap + ". 15 mins-la explain panren." + book,
    F1: "Unga report paatheengala? \"" + gap + "\" pathi doubt irukka?", F2: "\"" + gap + "\"-a simple-a epdi start pannalam nu sollren." + book,
    F3: "Indha vaaram 15 mins free-a irundha unga plan paakkalam." + book, Final: "Idhu last follow-up. Eppo venumnaalum message pannunga." }[step];
  return hi + m + stop;
}

// what the customer told us, and what to talk about
function details_(l) {
  const p = [], add = (k, v) => { if (v !== "" && v !== undefined) p.push(k + ": " + v); };
  const rs = v => v === "" || v === undefined ? "" : money_(v);
  add("Age", l.age); add("Marital", l.marital); add("Dependents", l.dependents); add("Work", l.job_type);
  add("Income", rs(l.take_home)); add("Expense", rs(l.expense)); add("EMI", rs(l.loan_emi)); add("Budget/month", l.budget_choice);
  add("Concern", l.concern); add("Goal", l.goal_target ? l.goal_target + " " + (l.goal_years || "") : "");
  add("Term cover", l.term_cover); add("Health cover", l.health_cover); add("Emergency fund", l.emergency_status);
  add("Investing", l.investing_status); add("Loan 15%+", l.high_interest_loan); add("Retirement", l.retirement_status); add("Nominee", l.nominee_status);
  add("Call request", l.consult_prompt === "requested" ? (l.consult_topic || "General") + ", " + (l.consult_time || "any time") : "");
  add("Booking page opened", l.booking_opened); add("Previous score", l.previous_score); add("⚠ Check", l.review_flag);
  return p.join("\n");
}
function pitch_(l) {
  if (l.status !== "Completed") return "Checkup mudikkala. Mudhalla adha mudikka sollunga.";
  const no = v => v !== "" && v !== undefined && v !== "Yes", p = [];
  if (l.high_interest_loan === "Yes") p.push("15%+ loan irukku: adha close panra plan mudhalla pesunga.");
  if (no(l.term_cover)) p.push("Term: " + l.term_cover + ". Benchmark " + money_(l.term_target) + ". 'Neenga illana family selavu epdi?'");
  if (no(l.health_cover)) p.push("Health: " + l.health_cover + ". Benchmark " + money_(l.health_target) + ". 'Oru hospital bill savings-a kaali pannum.'");
  if (no(l.emergency_status)) p.push("Emergency fund " + money_(l.emergency_target) + " innum ready illa.");
  if (no(l.investing_status)) p.push("Regular investing illa / kammi: goal vechu monthly plan pesunga.");
  if (no(l.retirement_status)) p.push("Retirement fund gap irukku.");
  const top = p.slice(0, 3).map((x, i) => (i + 1) + ". " + x);
  if (l.concern) top.unshift("Start with: " + l.concern);
  if (l.budget_choice) top.push("Budget: " + l.budget_choice + ". Adhukkulla pesunga.");
  return top.join("\n") || "Periya gap illa. Review / referral pesunga.";
}

// writes Next step, WhatsApp, Alert, Referral into the row object
function fill_(o, l) {
  const s = step_(o, l), today = day_(), due = s && o.Due ? day_(o.Due) : "";
  const phone = (String(l.country_code) + String(l.mobile)).replace(/\D/g, "");
  o.Due = due; o["Next step"] = s ? s.name : "";
  o.WhatsApp = s && s.msg ? (due <= today ? link_(phone, message_(o, l, s.name), "Send ▶") : "Wait") : "";
  const late = due ? Math.round((today - due) / 864e5) : 0;
  o.Alert = !s ? "✔ Closed" : late > 0 ? "🔴 " + late + " day late" : late === 0 && due ? "🟡 Today" : "⚪ Upcoming";
  o.Referral = o.Stage === "Stop" ? "" : link_(phone, "Hi, unga friends / family-kku free Financial Health Checkup link: " + own_(o.Owner).site + "?src=ref-" + l.customer_id + " (naan " + own_(o.Owner).name + ", Finora Capital)", "Refer ▶");
  o["Done ✔"] = false;
}

function master_() {
  const sh = ss_().getSheetByName(MASTER), map = {};
  if (!sh || sh.getLastRow() < 2) return map;
  const v = sh.getDataRange().getValues(), h = v.shift();
  v.forEach(r => { const l = {}; h.forEach((k, i) => l[k] = r[i]); if (l.customer_id && l.mobile) map[l.customer_id] = l; });
  return map;
}
function read_(name) {
  const sh = ss_().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getValues(), h = v.shift();
  return v.map(r => { const o = {}; h.forEach((k, i) => o[k] = r[i]); return o; });
}
function row_(o) { return CRM_HEAD.map(k => k === "Mobile" ? "'" + String(o[k]).replace(/^'/, "") : ["WhatsApp","Referral"].indexOf(k) >= 0 ? o[k] : txt_(o[k] === undefined ? "" : o[k])); }
function log_(id, type, detail, by) {
  const sh = tab_("LOG");
  if (!sh.getLastRow()) sh.appendRow(["Time","ID","Type","Detail","By"]);
  sh.appendRow([new Date(), id, type, detail, by || ""]);
}

// ---------- main sync ----------
function syncCRM() {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const leads = master_(), sh = tab_("WORK"), old = {};
    read_("SALES").forEach(r => old[r.customer_id] = { Stage: r.Stage, Count: r["Messages sent"], Due: r["Next follow-up"], "Premium ₹": r["Premium / SIP ₹"], Notes: r.Notes });
    read_("WORK").forEach(r => old[r.ID] = r);   // formulas are rebuilt below
    const rows = Object.keys(leads).map(id => {
      const l = leads[id], o = Object.assign({ Stage: "New", Count: 0 }, old[id] || {});
      o.ID = id; o.Owner = l.lead_owner || "AJU"; o.Name = l.name; o.Mobile = "+" + l.country_code + " " + l.mobile; o.Tier = l.tier || "Incomplete"; o.Score = l.score_total;
      o["Customer details"] = details_(l); o["Pitch points"] = pitch_(l);
      o["Top gap"] = String(l.priority_gaps || "").split(" | ")[0]; o.Source = l.source || "direct";
      if (!o.Due) o.Due = firstDue_(o);
      fill_(o, l); return o;
    });
    const rank = { Hot: 0, Warm: 1, Nurture: 2, Incomplete: 3 }, t = o => o.Due ? o.Due.getTime() : 9e15;
    rows.sort((a, b) => t(a) - t(b) || rank[a.Tier] - rank[b.Tier]);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, CRM_HEAD.length).clearContent().clearFormat().clearDataValidations();
    sh.getRange(1, 1, 1, CRM_HEAD.length).setValues([CRM_HEAD]).setFontWeight("bold").setBackground("#6b1220").setFontColor("#ffffff");
    sh.setFrozenRows(1); sh.setFrozenColumns(3);
    sh.showColumns(1, CRM_HEAD.length); ["Count","ID"].forEach(k => sh.hideColumns(C_(k)));
    ["Customer details","Pitch points","Notes"].forEach(k => sh.setColumnWidth(C_(k), 320));
    if (rows.length) {
      sh.getRange(2, 1, rows.length, CRM_HEAD.length).setValues(rows.map(row_));
      Object.keys(CRM_LISTS).forEach(k => sh.getRange(2, C_(k), rows.length, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(CRM_LISTS[k], true).setAllowInvalid(false).build()));
      sh.getRange(2, C_("Meeting date"), rows.length, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build()).setNumberFormat("dd-mmm");
      sh.getRange(2, C_("Due"), rows.length, 1).setNumberFormat("dd-mmm");
      sh.getRange(2, C_("Done ✔"), rows.length, 1).insertCheckboxes();
      ["Customer details","Pitch points","Notes"].forEach(k => sh.getRange(2, C_(k), rows.length, 1).setWrap(true).setVerticalAlignment("top"));
      rows.forEach((o, i) => { if (o.Alert.indexOf("🔴") === 0) sh.getRange(i + 2, 1, 1, 3).setBackground("#f8d0d0"); });
    }
    hot_(rows); report_(rows); dashboard_(rows, leads);
  } finally { lock.releaseLock(); }
}

// ---------- every edit pushes the next step ----------
function onEdit(e) {
  const sh = e.range.getSheet(), r = e.range.getRow(), c = e.range.getColumn();
  if (sh.getName() !== "WORK" || r < 2 || e.range.getNumRows() > 1 || e.range.getNumColumns() > 1) return;
  const key = CRM_HEAD[c - 1];
  if (["Done ✔","Stage","Need","Objection","Meeting date"].indexOf(key) < 0) return;
  const vals = sh.getRange(r, 1, 1, CRM_HEAD.length).getValues()[0], o = {};
  CRM_HEAD.forEach((k, i) => o[k] = vals[i]);
  const l = master_()[o.ID]; if (!l) return;
  const save = () => sh.getRange(r, 1, 1, CRM_HEAD.length).setValues([row_(o)]);
  const say = m => ss_().toast(m, "Finora CRM", 8);
  if (key === "Stage") {
    const need = o.Stage === "Proposal" && !(o.Need && o.Objection) ? "Need and Objection" : o.Stage === "Lost" && !o["Lost reason"] ? "Lost reason" :
      o.Stage === "Won" && !o["Premium ₹"] ? "Premium ₹" : o.Stage === "Booked" && !o["Meeting date"] ? "Meeting date" : "";
    if (need) { sh.getRange(r, c).setValue(e.oldValue || "New"); say("Mudhalla " + need + " fill pannunga, apram Stage maathunga."); return; }
    o.Count = 0; o.Due = firstDue_(o); log_(o.ID, "STAGE", o.Stage, o.Owner);
  } else if (key === "Done ✔") {
    if (e.value !== "TRUE") return;
    const s = step_(o, l);
    if (!s || !s.msg) { sh.getRange(r, c).setValue(false); say("Indha step-ku message illa: " + (s ? s.name : "closed")); return; }
    log_(o.ID, "SENT", s.name, o.Owner);
    if (o.Stage === "New") { o.Stage = "Contacted"; log_(o.ID, "STAGE", "Contacted", o.Owner); }
    o.Count = (+o.Count || 0) + 1; o.Due = nextDue_(o, l);
  } else if (key === "Meeting date" && o.Stage === "Booked") { o.Count = 0; o.Due = firstDue_(o); }
  fill_(o, l); save();
}

// ---------- reports ----------
function write_(sh, out, width) {
  sh.clear();
  sh.getRange(1, 1, out.length, width).setValues(out.map(r => r.concat(Array(width - r.length).fill(""))));
  out.forEach((r, i) => { if (r.head) sh.getRange(i + 1, 1, 1, width).setFontWeight("bold").setBackground("#6b1220").setFontColor("#ffffff"); });
}
function H_(a) { a.head = true; return a; }
function same_(a, b) { return day_(a).getTime() === day_(b).getTime(); }

function report_(rows) {
  const log = read_("LOG"), today = day_(), names = ["First message","F1","F2","F3","Final","Nurture","Meeting reminder","Mark Attended / Missed","Fill Need + Objection","Send proposal, then Stage = Proposal","P1","P2","P3","P4","Rebook 1","Rebook 2","Reactivate","Welcome + referral","Fill meeting date"];
  const out = [H_(["TODAY'S WORK", "Pending now", "Late (missed)", "Done today"])], tot = [0, 0, 0];
  names.forEach(n => {
    const due = rows.filter(o => o["Next step"] === n && o.Due && o.Due <= today);
    const v = [due.length, due.filter(o => o.Due < today).length, log.filter(x => x.Type === "SENT" && x.Detail === n && same_(x.Time, today)).length];
    if (v[0] || v[2]) { out.push([n].concat(v)); v.forEach((x, i) => tot[i] += x); }
  });
  out.push(H_(["TOTAL"].concat(tot)), [""], H_(["Last 14 days", "Messages sent", "Left pending at 7 PM"]));
  for (let i = 0; i < 14; i++) {
    const d = plus_(-i), p = log.filter(x => x.Type === "PENDING" && same_(x.Time, d)).pop();
    out.push([Utilities.formatDate(d, ss_().getSpreadsheetTimeZone(), "dd MMM"), log.filter(x => x.Type === "SENT" && same_(x.Time, d)).length, p ? p.Detail : ""]);
  }
  write_(tab_("REPORT"), out, 4);
}

function dashboard_(rows, leads) {
  const log = read_("LOG"), inY = d => d && new Date(d).getFullYear() === CRM_YEAR, mon = d => new Date(d).getMonth();
  const all = Object.keys(leads).map(k => leads[k]).filter(l => inY(l.lead_date || l.created_at));
  const byId = {}; rows.forEach(o => byId[o.ID] = o);
  const reach = (m, list) => { const s = {}; log.forEach(x => { if (x.Type === "STAGE" && list.indexOf(x.Detail) >= 0 && inY(x.Time) && (m < 0 || mon(x.Time) === m)) s[x.ID] = 1; }); return Object.keys(s); };
  const money = ids => ids.reduce((a, id) => a + (byId[id] && byId[id].Stage === "Won" ? +String(byId[id]["Premium ₹"]).replace(/[^0-9.]/g, "") || 0 : 0), 0);
  const line = (label, m) => {
    const ls = all.filter(l => m < 0 || mon(l.lead_date || l.created_at) === m), won = reach(m, ["Won"]);
    return [label, ls.length, ls.filter(l => l.status === "Completed").length, log.filter(x => x.Type === "SENT" && inY(x.Time) && (m < 0 || mon(x.Time) === m)).length,
      reach(m, ["Contacted","Booked","Attended","Proposal","Won"]).length, reach(m, ["Booked"]).length, reach(m, ["Attended"]).length, reach(m, ["Proposal"]).length, won.length, money(won)];
  };
  const out = [H_(["FINORA DASHBOARD " + CRM_YEAR]), H_(["Month","Leads","Completed","Messages","Contacted","Booked","Attended","Proposal","Won","Premium ₹"])];
  ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].forEach((n, m) => out.push(line(n, m)));
  out.push(H_(line("YEAR", -1)), [""], H_(["Source","Leads","Won","Premium ₹"]));
  const src = l => String(l.source || "direct").indexOf("ref-") === 0 ? "referral" : String(l.source || "direct");
  const wonY = reach(-1, ["Won"]);
  Array.from(new Set(all.map(src))).forEach(s => { const w = wonY.filter(id => leads[id] && src(leads[id]) === s); out.push([txt_(s), all.filter(l => src(l) === s).length, w.length, money(w)]); });
  ["Lost reason","Objection","Need"].forEach(k => {
    out.push([""], H_([k + " (" + CRM_YEAR + " leads)", "Count"]));
    CRM_LISTS[k].forEach(v => out.push([v, all.filter(l => byId[l.customer_id] && byId[l.customer_id][k] === v && (k !== "Lost reason" || byId[l.customer_id].Stage === "Lost")).length]));
  });
  write_(tab_("DASHBOARD " + CRM_YEAR), out, 10);
}

function hot_(rows) {
  const out = [H_(["Owner","Name","Mobile","Score","Top gap","Next step","Stage"])];
  rows.filter(o => o.Tier === "Hot" && ["Won","Lost","Stop"].indexOf(o.Stage) < 0)
    .forEach(o => out.push([o.Owner, txt_(o.Name), "'" + o.Mobile, o.Score, o["Top gap"], o["Next step"], o.Stage]));
  write_(tab_("HOT"), out, 7);
}

// ---------- emails ----------
function lines_(list) { return list.map(o => o.Owner + " | " + o.Alert + " | " + o.Name + " | " + o.Tier + " | " + o["Next step"]).join("\n"); }
function due_() { return read_("WORK").filter(o => o.Due && day_(o.Due) <= day_()); }
function morningMail() {
  syncCRM(); const all = due_(), by = {};
  all.forEach(o => { const to = own_(o.Owner).email || OWNERS.AJU.email; (by[to] = by[to] || []).push(o); });
  Object.keys(by).forEach(to => MailApp.sendEmail(to, "Innaikku " + by[to].length + " follow-ups", lines_(by[to]) + "\n\nWORK tab: " + ss_().getUrl()));
}
function eveningMail() {
  syncCRM(); const d = due_(); log_("", "PENDING", d.length);
  const bad = d.filter(o => day_(o.Due) <= plus_(-2));
  MailApp.sendEmail(OWNERS.AJU.email, "Daily report: " + d.length + " pending, " + bad.length + " late", (d.length ? lines_(d) : "Ellaa follow-up-um mudinjadhu.") + "\n\n" + ss_().getUrl());
}

// ---------- one-time setup (safe to run again) ----------
const FRONT = ["lead_date","lead_owner","name","mobile","take_home","job_type","budget_choice","tier","priority_score","likely_product","advisor_note"];
function setupSystem() {
  const ss = ss_(), drop = n => { const s = ss.getSheetByName(n); if (s) ss.deleteSheet(s); };
  const sh = getMaster_(ss); if (sh.getName() !== MASTER) sh.setName(MASTER);
  let h = headers_(sh); ensureCols_(sh, h, COLS);
  const n = sh.getLastRow();
  for (let r = 2; r <= n; r++) {                 // apply the new rules to old leads
    const o = readRow_(sh, h, r), set = (k, v) => sh.getRange(r, h.indexOf(k) + 1).setValue(v);
    if (!o.lead_owner) set("lead_owner", "AJU");
    if (o.status === "Completed") { const s = scoreLead_(o); set("priority_score", s.ps); set("tier", s.tier); set("likely_product", s.product); }
  }
  FRONT.forEach((k, i) => {
    const from = headers_(sh).indexOf(k) + 1;
    if (from !== i + 1) sh.moveColumns(sh.getRange(1, from), i + 1);
  });
  sh.showColumns(1, sh.getLastColumn());
  sh.hideColumns(FRONT.length + 1, sh.getLastColumn() - FRONT.length);
  drop("Hot");                                   // old formula tab
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("syncCRM").timeBased().everyHours(1).create();
  ScriptApp.newTrigger("morningMail").timeBased().everyDays(1).atHour(8).create();
  ScriptApp.newTrigger("eveningMail").timeBased().everyDays(1).atHour(19).create();
  syncCRM();                                     // also copies old SALES progress into WORK
  ["SALES","TRACKING","FOLLOW-UP","Dashboard"].forEach(drop);
  [MASTER,"HOT","WORK","REPORT","DASHBOARD " + CRM_YEAR].forEach((name, i) => { const s = tab_(name); s.showSheet(); ss.setActiveSheet(s); ss.moveActiveSheet(i + 1); });
  ["ASSESSMENTS","LOG"].forEach(name => { const s = ss.getSheetByName(name); if (s) s.hideSheet(); });
  ["Count","ID"].forEach(k => tab_("WORK").hideColumns(C_(k)));
}
