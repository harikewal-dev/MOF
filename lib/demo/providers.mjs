import {
  formatLeadDetails,
  getJotformFieldValue,
  mondayItemName,
  parseJsonEnv,
} from "./core.mjs";

function requireEnv(env, key) {
  const value = String(env[key] || "").trim();
  if (!value) {
    const error = new Error(`Missing server configuration: ${key}`);
    error.code = `MISSING_${key}`;
    throw error;
  }
  return value;
}

async function fetchJson(url, options, provider, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(`${provider} returned HTTP ${response.status}`);
      error.code = `${provider.toUpperCase()}_HTTP_${response.status}`;
      throw error;
    }
    return body;
  } catch (error) {
    if (error.name === "AbortError") {
      const timeout = new Error(`${provider} request timed out`);
      timeout.code = `${provider.toUpperCase()}_TIMEOUT`;
      throw timeout;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function submitToMonday(lead, env = process.env) {
  const token = requireEnv(env, "MONDAY_API_TOKEN");
  const boardId = requireEnv(env, "MONDAY_BOARD_ID");
  const detailsColumnId = requireEnv(env, "MONDAY_DETAILS_COLUMN_ID");
  const apiVersion = String(env.MONDAY_API_VERSION || "2026-10").trim();

  if (!/^\d+$/.test(boardId)) {
    const error = new Error("MONDAY_BOARD_ID must be a numeric board ID.");
    error.code = "INVALID_MONDAY_BOARD_ID";
    throw error;
  }
  if (!/^[A-Za-z0-9_]+$/.test(detailsColumnId)) {
    const error = new Error("MONDAY_DETAILS_COLUMN_ID is not a valid column ID.");
    error.code = "INVALID_MONDAY_DETAILS_COLUMN_ID";
    throw error;
  }

  const columnValues = {
    [detailsColumnId]: { text: formatLeadDetails(lead) },
  };
  const statusColumnId = String(env.MONDAY_STATUS_COLUMN_ID || "").trim();
  if (statusColumnId) {
    if (!/^[A-Za-z0-9_]+$/.test(statusColumnId)) {
      const error = new Error("MONDAY_STATUS_COLUMN_ID is not a valid column ID.");
      error.code = "INVALID_MONDAY_STATUS_COLUMN_ID";
      throw error;
    }
    columnValues[statusColumnId] = { label: String(env.MONDAY_NEW_STATUS_LABEL || "New") };
  }

  const query = `mutation ($boardId: ID!, $itemName: String!, $columnValues: JSON!) {
    create_item(board_id: $boardId, item_name: $itemName, column_values: $columnValues) {
      id
      name
      url
    }
  }`;
  const body = await fetchJson(
    "https://api.monday.com/v2",
    {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/json",
        "API-Version": apiVersion,
      },
      body: JSON.stringify({
        query,
        variables: {
          boardId,
          itemName: mondayItemName(lead),
          columnValues: JSON.stringify(columnValues),
        },
      }),
    },
    "monday",
  );

  if (Array.isArray(body.errors) && body.errors.length) {
    const error = new Error("monday.com rejected the lead creation request.");
    error.code = "MONDAY_GRAPHQL_ERROR";
    throw error;
  }
  const item = body?.data?.create_item;
  if (!item?.id) {
    const error = new Error("monday.com did not return a created item.");
    error.code = "MONDAY_EMPTY_CREATE_RESULT";
    throw error;
  }
  return { status: "SUCCESS", itemId: String(item.id), itemUrl: item.url || null };
}

export async function submitToJotform(lead, env = process.env) {
  const apiKey = requireEnv(env, "JOTFORM_API_KEY");
  const formId = requireEnv(env, "JOTFORM_FORM_ID");
  const base = String(env.JOTFORM_API_BASE || "https://api.jotform.com").replace(/\/+$/, "");
  if (!/^\d+$/.test(formId)) {
    const error = new Error("JOTFORM_FORM_ID must be numeric.");
    error.code = "INVALID_JOTFORM_FORM_ID";
    throw error;
  }

  const mapping = parseJsonEnv(env.JOTFORM_QUESTION_MAP || "{}", "JOTFORM_QUESTION_MAP");
  const detailsQuestionId = String(env.JOTFORM_DETAILS_QUESTION_ID || "").trim();
  const form = new URLSearchParams();

  for (const [field, questionIdRaw] of Object.entries(mapping)) {
    const questionId = String(questionIdRaw).trim();
    if (!/^\d+(?:_[A-Za-z0-9]+)?$/.test(questionId)) {
      const error = new Error(`Invalid Jotform question ID mapping for ${field}.`);
      error.code = "INVALID_JOTFORM_QUESTION_MAPPING";
      throw error;
    }
    const value = getJotformFieldValue(lead, field);
    if (value !== null) form.append(`submission[${questionId}]`, value);
  }

  if (detailsQuestionId) {
    if (!/^\d+$/.test(detailsQuestionId)) {
      const error = new Error("JOTFORM_DETAILS_QUESTION_ID must be numeric.");
      error.code = "INVALID_JOTFORM_DETAILS_QUESTION_ID";
      throw error;
    }
    form.set(`submission[${detailsQuestionId}]`, formatLeadDetails(lead));
  }

  if (!form.size) {
    const error = new Error("Set JOTFORM_DETAILS_QUESTION_ID or JOTFORM_QUESTION_MAP before enabling Jotform submissions.");
    error.code = "MISSING_JOTFORM_QUESTION_MAPPING";
    throw error;
  }

  const body = await fetchJson(
    `${base}/form/${encodeURIComponent(formId)}/submissions`,
    {
      method: "POST",
      headers: {
        APIKEY: apiKey,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    },
    "jotform",
  );

  if (Number(body.responseCode) !== 200 || !body.content) {
    const error = new Error("Jotform did not confirm the submission.");
    error.code = "JOTFORM_SUBMISSION_FAILED";
    throw error;
  }
  const submissionId = body.content.submissionID || body.content[0]?.submissionID || null;
  if (!submissionId) {
    const error = new Error("Jotform did not return a submission ID.");
    error.code = "JOTFORM_EMPTY_SUBMISSION_RESULT";
    throw error;
  }
  return { status: "SUCCESS", submissionId: String(submissionId) };
}
