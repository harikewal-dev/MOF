import { getSetting } from "./settings";
import { decrypt } from "./crypto";
import { formatLeadDetails, mondayItemName } from "./demo/core.mjs";

/**
 * Sends demo requests to a monday.com board. Columns are matched by their TITLE,
 * so the board owner only needs columns named e.g. "Email", "Phone", "Practice", "Service".
 */

const FIELDS = [
  // key, title keywords (first match wins), value getter
  ["email", ["email", "e-mail"], (l) => l.email],
  ["phone", ["phone", "mobile", "tel"], (l) => l.phone],
  ["practice", ["practice", "company", "organization", "organisation", "clinic"], (l) => l.practice],
  ["service", ["service", "product"], (l) => l.serviceLabel],
  ["specialty", ["specialty", "speciality"], (l) => l.specialty],
  ["collections", ["collection", "revenue"], (l) => l.collectionsLabel],
  ["providers", ["provider", "doctors", "physicians"], (l) => l.providers],
  ["plan", ["plan"], (l) => l.plan],
  ["billing", ["billing", "biller"], (l) => l.billing],
  ["role", ["role", "job title", "position"], (l) => l.role],
  ["meeting", ["preferred", "meeting", "demo time", "appointment", "call time"], (l) => l.slotISO],
  ["bottlenecks", ["bottleneck", "challenge", "pain", "problem", "slowing"], (l) => (l.bottlenecks || []).join(", ")],
  ["notes", ["note", "comment", "message"], (l) => l.notes || ""],
  ["page", ["source", "page", "url"], (l) => (l.page && l.page.startsWith("/") ? (l.baseUrl || process.env.SITE_URL || "").replace(/\/$/, "") + l.page : l.page || "")],
  ["received", ["received", "submitted", "created", "lead date", "date"], () => new Date().toISOString()],
  ["details", ["details", "summary", "description"], (l) => l.detailsText || formatLeadDetails(l)],
  ["status", ["status", "stage", "lead status"], () => null],
];

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const TYPES = { "long-text": "long_text", color: "status", numeric: "numbers" };
const columnCache = new Map();

/** monday.com connection of one site (each site can send its leads to its own board). Environment variables apply to MOF only. */
export async function getMondayConfig(siteId) {
  const s = await getSetting("monday", siteId);
  const sid = siteId ? Number(siteId) : (await import("./site").then((m) => m.currentSiteId()).catch(() => 1));
  const env = sid === 1 ? process.env : {};
  const token = decrypt(s.tokenEnc) || env.MONDAY_API_TOKEN || "";
  const boardId = String(s.boardId || env.MONDAY_BOARD_ID || "").trim();
  return { siteId: sid, token, boardId, groupId: s.groupId || env.MONDAY_GROUP_ID || "", statusLabel: s.statusLabel || env.MONDAY_NEW_STATUS_LABEL || "New", enabled: !!(token && /^\d+$/.test(boardId)), source: s.tokenEnc ? "dashboard" : env.MONDAY_API_TOKEN ? "environment" : "none" };
}

async function gql(token, query, variables) {
  const headers = { Authorization: token, "Content-Type": "application/json" };
  if (process.env.MONDAY_API_VERSION) headers["API-Version"] = process.env.MONDAY_API_VERSION;
  const res = await fetch(process.env.MONDAY_API_URL || "https://api.monday.com/v2", { method: "POST", headers, body: JSON.stringify({ query, variables }) });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) throw new Error("monday.com refused the API token. Copy it again from monday.com → profile picture → Developers → My access tokens.");
  const err = body.errors?.[0]?.message || body.error_message;
  if (!res.ok || err) throw new Error(`monday.com: ${err || `HTTP ${res.status}`}`);
  return body.data;
}

export async function getBoard(token, boardId, { fresh = false } = {}) {
  const key = `${boardId}:${token.slice(-6)}`;
  const hit = columnCache.get(key);
  if (!fresh && hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.board;
  const data = await gql(token, "query ($ids: [ID!]) { boards (ids: $ids) { id name url groups { id title } columns { id title type settings_str } } }", { ids: [boardId] });
  const board = data?.boards?.[0];
  if (!board) throw new Error(`Board ${boardId} was not found, or this token cannot see it. Check the board ID and that the token's user is a member of the board.`);
  board.columns = board.columns.map((c) => ({ ...c, type: TYPES[c.type] || c.type }));
  columnCache.set(key, { at: Date.now(), board });
  return board;
}

/** Which board column each lead field goes into. */
export function mapColumns(columns) {
  const used = new Set();
  const map = {};
  const usable = columns.filter((c) => c.type !== "name" && c.type !== "subtasks" && c.type !== "people" && c.type !== "board_relation" && c.type !== "mirror" && c.type !== "formula" && c.type !== "file");
  for (const [key, words] of FIELDS) {
    const col = usable.find((c) => {
      if (used.has(c.id)) return false;
      const t = norm(c.title);
      if (key === "status") return c.type === "status" && words.some((w) => t === w || t.includes(w));
      if (key === "received") return c.type === "date" && words.some((w) => t.includes(w)) && !/meeting|preferred|demo|appointment|call/.test(t);
      if (key === "meeting" && c.type === "date") return words.some((w) => t.includes(w));
      return words.some((w) => t.includes(w));
    });
    if (col) { map[key] = col; used.add(col.id); }
  }
  return map;
}

function valueFor(col, raw, statusLabel) {
  const v = raw == null ? "" : String(raw);
  switch (col.type) {
    case "email": return v ? { email: v, text: v } : null;
    case "phone": {
      const digits = v.replace(/[^\d+]/g, "");
      if (!digits) return null;
      const intl = digits.startsWith("+") ? digits : digits.length === 10 ? `+1${digits}` : `+${digits}`;
      return { phone: intl, countryShortName: "US" };
    }
    case "long_text": return { text: v.slice(0, 1990) };
    case "status": return { label: raw === null ? statusLabel : v };
    case "dropdown": return v ? { labels: v.split(/,\s*/).filter(Boolean).slice(0, 10) } : null;
    case "date": {
      const d = new Date(v);
      if (isNaN(d)) return null;
      const iso = d.toISOString();
      return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
    }
    case "numbers": { const n = parseFloat(v.replace(/[^0-9.]/g, "")); return isNaN(n) ? null : String(n); }
    case "link": return v.startsWith("http") ? { url: v, text: v } : null;
    case "text": return v.slice(0, 1990);
    default: return v ? v.slice(0, 1990) : null;
  }
}

function boardLabel(col, re) {
  try {
    const labels = JSON.parse(col.settings_str || "{}").labels || {};
    const list = Array.isArray(labels) ? labels.map((l) => l.name || l) : Object.values(labels);
    return list.find((l) => typeof l === "string" && re.test(l)) || "";
  } catch {
    return "";
  }
}

function buildValues(lead, map, statusLabel) {
  const values = {};
  for (const [key, , get] of FIELDS) {
    const col = map[key];
    if (!col) continue;
    let raw = get(lead);
    if (key === "meeting" && col.type !== "date") raw = lead.slotET || lead.slotISO;
    // A Status or Dropdown "Source" column gets the board's own demo-request label (so board
    // automations treat website leads like the ones they already know), else "Website".
    if (key === "page" && (col.type === "status" || col.type === "dropdown")) raw = boardLabel(col, /demo\s*request/i) || boardLabel(col, /website|web form|form/i) || "Website";
    const val = valueFor(col, raw, statusLabel);
    if (val !== null && val !== "") values[col.id] = val;
  }
  // Every demo lead gave contact consent. Pre-fill the consent columns a contacts board keeps, with the
  // board's own labels, so automations like "when Subscription changes to Subscribed, move item" see no change.
  const used = new Set(Object.keys(values));
  for (const [title, re] of PRESETS) {
    const col = (map.__all || []).find((c) => (c.type === "status" || c.type === "color") && title.test(c.title) && !used.has(c.id));
    const label = col && boardLabel(col, re);
    if (label) values[col.id] = { label };
  }
  return values;
}

const PRESETS = [
  [/^\s*subscription\s*$/i, /^\s*subscribed\s*$/i],
  [/^\s*marketing contact\s*$/i, /^\s*is marketing/i],
  [/^\s*misc\s*$/i, /^\s*consent\s*$/i],
];

/** The group new leads go into: the one chosen in Settings, else one whose name mentions demo requests or website leads. */
export function pickGroup(board, groupId) {
  const groups = board.groups || [];
  if (groupId && groups.some((g) => g.id === groupId)) return groups.find((g) => g.id === groupId);
  return groups.find((g) => /^\s*demo request/i.test(g.title)) || groups.find((g) => /demo request/i.test(g.title)) || groups.find((g) => /website|web lead|inbound/i.test(g.title)) || null;
}

export async function sendLeadToMonday(lead, cfg) {
  const c = cfg || (await getMondayConfig());
  if (!c.enabled) throw new Error("monday.com is not connected.");
  const board = await getBoard(c.token, c.boardId);
  const map = mapColumns(board.columns);
  // With no matching columns at all, keep every detail in the item's first long-text column, if any.
  if (!Object.keys(map).length) {
    const lt = board.columns.find((x) => x.type === "long_text");
    if (lt) map.details = lt;
  }
  const values = buildValues(lead, { ...map, __all: board.columns }, c.statusLabel);
  const data = await gql(
    c.token,
    "mutation ($board: ID!, $group: String, $name: String!, $values: JSON!) { create_item (board_id: $board, group_id: $group, item_name: $name, column_values: $values, create_labels_if_missing: true) { id url } }",
    { board: c.boardId, group: pickGroup(board, c.groupId)?.id || null, name: String(lead.name || mondayItemName(lead)).slice(0, 240), values: JSON.stringify(values) }
  );
  const item = data?.create_item;
  if (!item?.id) throw new Error("monday.com did not create the item.");
  // Some boards (e.g. monday CRM / campaigns contact boards) ignore group_id on create: check and move.
  let groupTitle = "";
  const target = pickGroup(board, c.groupId);
  try {
    const got = await gql(c.token, "query ($ids: [ID!]) { items (ids: $ids) { group { id title } } }", { ids: [String(item.id)] });
    const g = got?.items?.[0]?.group;
    groupTitle = g?.title || "";
    if (target && g?.id !== target.id) {
      await gql(c.token, "mutation ($item: ID!, $group: String!) { move_item_to_group (item_id: $item, group_id: $group) { id } }", { item: String(item.id), group: target.id });
      groupTitle = target.title;
    }
  } catch {}
  return { itemId: String(item.id), url: item.url || "", columns: Object.keys(values).length, group: groupTitle };
}

/**
 * Board automations run a few seconds after an item is created and can move it to another group.
 * Call this after the response is sent: it checks twice and puts the lead back in the chosen group.
 */
export async function keepInGroup(itemId, cfg) {
  const c = cfg || (await getMondayConfig());
  if (!c.enabled || !itemId) return;
  const board = await getBoard(c.token, c.boardId);
  const target = pickGroup(board, c.groupId);
  if (!target) return;
  for (const wait of [6000, 12000]) {
    await new Promise((r) => setTimeout(r, wait));
    try {
      const got = await gql(c.token, "query ($ids: [ID!]) { items (ids: $ids) { group { id } } }", { ids: [String(itemId)] });
      if (got?.items?.[0]?.group?.id && got.items[0].group.id !== target.id) {
        await gql(c.token, "mutation ($item: ID!, $group: String!) { move_item_to_group (item_id: $item, group_id: $group) { id } }", { item: String(itemId), group: target.id });
      }
    } catch {}
  }
}

/** For the Settings screen: board name, and which lead field lands in which column. */
export async function describeMapping(token, boardId, groupId = "") {
  const board = await getBoard(token, boardId, { fresh: true });
  const group = pickGroup(board, groupId);
  const map = mapColumns(board.columns);
  const labels = { email: "Email", phone: "Phone", practice: "Practice name", service: "Service requested", specialty: "Specialty", collections: "Monthly collections", providers: "Number of providers", billing: "Who does billing today", plan: "Billing plan interest", role: "Role", meeting: "Preferred meeting time", bottlenecks: "What is slowing them down", notes: "Notes", page: "Page the form was on", received: "Date received", details: "All details (summary)", status: "Status (set to the 'New' label)" };
  return {
    board: { id: board.id, name: board.name, url: board.url },
    groups: board.groups || [],
    group: group ? { id: group.id, title: group.title } : null,
    matched: Object.entries(map).map(([k, c]) => ({ field: labels[k], column: c.title, type: c.type })),
    unmatched: FIELDS.map(([k]) => k).filter((k) => !map[k]).map((k) => labels[k]),
  };
}

/** Moves items already on the board into the leads group. */
export async function moveItemsToGroup(itemIds, cfg) {
  const c = cfg || (await getMondayConfig());
  const board = await getBoard(c.token, c.boardId);
  const group = pickGroup(board, c.groupId);
  if (!group) throw new Error("No leads group is set. Pick one in Settings → monday.com CRM.");
  const moved = [];
  for (const id of itemIds) {
    await gql(c.token, "mutation ($item: ID!, $group: String!) { move_item_to_group (item_id: $item, group_id: $group) { id } }", { item: String(id), group: group.id });
    moved.push(String(id));
  }
  return { group: group.title, moved };
}

export const TEST_LEAD = {
  name: "TEST Lead (delete me)", role: "Practice manager", practice: "Test Family Practice", email: "test@example.com", phone: "7065550100",
  serviceLabel: "Revenue cycle management / medical billing", specialty: "Primary Care", collectionsLabel: "$50,000 – $150,000",
  bottlenecks: ["High denials", "Missed calls / voicemail"], plan: "Not sure yet", providers: "2–5", billing: "In-house staff",
  slotISO: new Date(Date.now() + 86400000).toISOString(), slotET: "Tomorrow, 10:00 AM ET", visitorTZ: "America/New_York", page: "/request-a-demo/", notes: "Test sent from the website dashboard.",
};
