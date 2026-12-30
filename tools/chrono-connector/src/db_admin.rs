use crate::config::{connector_data_dir, expand_user_path};
use crate::handlers::{flush_queue_now, AppState, HttpReply};
use crate::media::{optimize_media_bytes, parse_multipart_form_data, sanitize_filename_stem, unique_stamp, MediaKind, MediaOptimizeOptions};
use crate::supabase::{now_iso_utc, url_encode, SupabaseClient};
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

struct TableSpec {
    name: &'static str,
    label: &'static str,
    category: &'static str,
    ws_col: Option<&'static str>,
    select: &'static str,
    detail_select: &'static str,
    order: &'static str,
    search_cols: &'static [&'static str],
    editable_fields: &'static [&'static str],
    deletable: bool,
}

const TABLE_SPECS: &[TableSpec] = &[
    TableSpec {
        name: "projects",
        label: "Projects",
        category: "Core",
        ws_col: Some("workspace_id"),
        select: "id,identifier,name,slug,status,priority,external_ref,updated_at",
        detail_select: "*",
        order: "updated_at.desc",
        search_cols: &["name", "identifier", "slug", "external_ref"],
        editable_fields: &["name", "summary", "status", "priority", "external_ref", "repo_url"],
        deletable: true,
    },
    TableSpec {
        name: "issues",
        label: "Issues",
        category: "Core",
        ws_col: Some("workspace_id"),
        select: "id,identifier,title,status,priority,project_id,external_ref,updated_at",
        detail_select: "*",
        order: "updated_at.desc",
        search_cols: &["title", "identifier", "external_ref"],
        editable_fields: &["title", "description", "status", "priority", "external_ref", "pr_url"],
        deletable: true,
    },
    TableSpec {
        name: "project_milestones",
        label: "Milestones",
        category: "Core",
        ws_col: None,
        select: "id,project_id,name,completed,target_date,sort_order,updated_at",
        detail_select: "*",
        order: "updated_at.desc",
        search_cols: &["name"],
        editable_fields: &["name", "completed", "target_date", "sort_order"],
        deletable: true,
    },
    TableSpec {
        name: "project_updates",
        label: "Updates",
        category: "Core",
        ws_col: Some("workspace_id"),
        select: "id,project_id,status,body,source,created_at",
        detail_select: "*",
        order: "created_at.desc",
        search_cols: &["body", "status", "source"],
        editable_fields: &["status", "body"],
        deletable: true,
    },
    TableSpec {
        name: "activity_logs",
        label: "Activity Logs",
        category: "Audit",
        ws_col: Some("workspace_id"),
        select: "id,action,details,source,project_id,issue_id,created_at",
        detail_select: "*",
        order: "created_at.desc",
        search_cols: &["action", "details", "source"],
        editable_fields: &[],
        deletable: true,
    },
    TableSpec {
        name: "clients",
        label: "CRM Clients",
        category: "Business",
        ws_col: Some("workspace_id"),
        select: "id,name,client_type,status,vat_number,email,address_city,updated_at",
        detail_select: "*",
        order: "updated_at.desc",
        search_cols: &["name", "vat_number", "email", "address_city"],
        editable_fields: &["name", "status", "email", "phone", "website", "notes"],
        deletable: true,
    },
    TableSpec {
        name: "nodes",
        label: "Workflow Nodes",
        category: "Automation",
        ws_col: Some("workspace_id"),
        select: "id,name,enabled,trigger_provider,trigger_event,run_count,last_run_at,updated_at",
        detail_select: "*",
        order: "updated_at.desc",
        search_cols: &["name", "trigger_provider", "trigger_event"],
        editable_fields: &["name", "description", "enabled"],
        deletable: true,
    },
    TableSpec {
        name: "node_runs",
        label: "Node Runs",
        category: "Automation",
        ws_col: Some("workspace_id"),
        select: "id,node_id,status,trigger_event,duration_ms,error_message,executed_at",
        detail_select: "*",
        order: "executed_at.desc",
        search_cols: &["trigger_event", "status", "error_message"],
        editable_fields: &[],
        deletable: true,
    },
    TableSpec {
        name: "cost_entries",
        label: "Cost Entries",
        category: "Business",
        ws_col: Some("workspace_id"),
        select: "id,project_id,entry_type,description,quantity,unit_price,currency,sync_status,entry_date",
        detail_select: "*",
        order: "created_at.desc",
        search_cols: &["description", "counterparty_name", "document_ref"],
        editable_fields: &[],
        deletable: true,
    },
    TableSpec {
        name: "api_keys",
        label: "API Keys",
        category: "Security",
        ws_col: Some("workspace_id"),
        select: "id,name,key_prefix,scopes,last_used_at,revoked_at,created_at",
        detail_select: "id,workspace_id,account_id,name,key_prefix,scopes,last_used_at,revoked_at,expires_at,created_at",
        order: "created_at.desc",
        search_cols: &["name", "key_prefix"],
        editable_fields: &["name", "revoked_at"],
        deletable: true,
    },
    TableSpec {
        name: "habits",
        label: "Habits",
        category: "Rituals",
        ws_col: Some("workspace_id"),
        select: "id,title,category,frequency,streak,updated_at",
        detail_select: "*",
        order: "updated_at.desc",
        search_cols: &["title", "category"],
        editable_fields: &["title", "category"],
        deletable: true,
    },
    TableSpec {
        name: "tags",
        label: "Tags",
        category: "Core",
        ws_col: Some("workspace_id"),
        select: "id,name,color,description,created_at",
        detail_select: "*",
        order: "created_at.desc",
        search_cols: &["name", "description"],
        editable_fields: &["name", "color", "description"],
        deletable: true,
    },
    TableSpec {
        name: "workspaces",
        label: "Workspaces",
        category: "System",
        ws_col: None,
        select: "id,identifier,name,slug,created_at,updated_at",
        detail_select: "id,identifier,internal_id,name,slug,icon,icon_bg,icon_color,created_at,updated_at",
        order: "created_at.asc",
        search_cols: &["name", "slug", "identifier"],
        editable_fields: &[],
        deletable: false,
    },
    TableSpec {
        name: "accounts",
        label: "Accounts",
        category: "System",
        ws_col: None,
        select: "id,name,username,email,role,created_at",
        detail_select: "id,identifier,name,username,email,avatar_url,role,created_at,updated_at",
        order: "created_at.desc",
        search_cols: &["name", "username", "email"],
        editable_fields: &[],
        deletable: false,
    },
];

fn find_table_spec(name: &str) -> Option<&'static TableSpec> {
    let clean = name.trim();
    TABLE_SPECS.iter().find(|t| t.name == clean)
}

fn sanitize_ilike_term(raw: &str) -> String {
    raw.trim()
        .chars()
        .filter(|c| !matches!(c, '(' | ')' | ',' | '*' | '"' | '\\'))
        .take(80)
        .collect()
}

fn resolve_workspace_filter<'a>(
    state: &AppState,
    query_ws: Option<&'a str>,
) -> Option<String> {
    if let Some(raw) = query_ws {
        let t = raw.trim();
        if t == "__all__" {
            return None;
        }
        if !t.is_empty() {
            return Some(t.to_string());
        }
    }
    state
        .sb
        .get_config()
        .default_workspace_id
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn workspace_project_ids(sb: &SupabaseClient, workspace_id: &str) -> Result<Vec<String>, String> {
    let rows = sb.rest_get(&format!(
        "projects?workspace_id=eq.{}&select=id&limit=500",
        url_encode(workspace_id)
    ))?;
    Ok(rows
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|r| r["id"].as_str().map(String::from))
                .collect()
        })
        .unwrap_or_default())
}

fn format_in_clause(ids: &[String]) -> String {
    let joined: Vec<String> = ids
        .iter()
        .map(|id| format!("\"{}\"", id.replace('\\', "\\\\").replace('"', "\\\"")))
        .collect();
    format!("({})", joined.join(","))
}

pub fn handle_db_overview(state: &AppState, query: &HashMap<String, String>) -> HttpReply {
    let cfg = state.sb.get_config();
    let configured = cfg.supabase_configured();

    let table_meta: Vec<Value> = TABLE_SPECS
        .iter()
        .map(|t| {
            json!({
                "name": t.name,
                "label": t.label,
                "category": t.category,
                "deletable": t.deletable,
                "editableFields": t.editable_fields,
                "count": Value::Null,
                "available": false,
            })
        })
        .collect();

    let pure_offline = cfg.local_offline_mode
        || (cfg.supabase_url.trim().is_empty() && cfg.supabase_secret_key.trim().is_empty());

    if pure_offline {
        state.sb.set_last_error(None);
        return HttpReply::ok(json!({
            "ok": true,
            "configured": configured,
            "offlineMode": true,
            "latencyMs": Value::Null,
            "activeWorkspaceId": cfg.default_workspace_id,
            "workspaces": [],
            "tables": table_meta,
            "bucket": {
                "name": cfg.supabase_bucket,
                "available": false,
            },
            "queuePending": state.queue.pending_len(),
            "error": if configured {
                "Local offline mode is enabled. Disable offline mode to query Supabase."
            } else {
                "Offline mode is active (Supabase URL and Secret Key are empty)."
            }
        }));
    }

    let started = Instant::now();
    let workspaces_res = state
        .sb
        .rest_get_fast("workspaces?select=id,identifier,name,slug&order=created_at.asc&limit=50");
    let latency_ms = started.elapsed().as_millis() as u64;
    let is_quick = query.get("quick").map(String::as_str) == Some("1");

    let workspaces = match workspaces_res {
        Ok(Value::Array(arr)) => arr,
        Ok(_) => Vec::new(),
        Err(err) => {
            return HttpReply::ok(json!({
                "ok": false,
                "full": !is_quick,
                "configured": configured,
                "offlineMode": false,
                "latencyMs": latency_ms,
                "activeWorkspaceId": cfg.default_workspace_id,
                "workspaces": [],
                "tables": table_meta,
                "bucket": {
                    "name": cfg.supabase_bucket,
                    "available": false,
                },
                "queuePending": state.queue.pending_len(),
                "error": err,
            }));
        }
    };

    let explicit_all = query.get("workspaceId").map(String::as_str) == Some("__all__");
    let ws_filter = if explicit_all {
        None
    } else {
        resolve_workspace_filter(state, query.get("workspaceId").map(String::as_str)).or_else(|| {
            workspaces
                .first()
                .and_then(|w| w["id"].as_str())
                .map(String::from)
        })
    };

    if is_quick {
        return HttpReply::ok(json!({
            "ok": true,
            "full": false,
            "configured": configured,
            "offlineMode": false,
            "latencyMs": latency_ms,
            "activeWorkspaceId": ws_filter,
            "workspaces": workspaces,
            "tables": table_meta,
            "bucket": {
                "name": cfg.supabase_bucket,
                "available": true,
            },
            "queuePending": state.queue.pending_len(),
            "error": Value::Null,
        }));
    }

    let project_ids = if let Some(ref ws) = ws_filter {
        workspace_project_ids(&state.sb, ws).unwrap_or_default()
    } else {
        Vec::new()
    };

    let (tables, bucket_res) = std::thread::scope(|scope| {
        let bucket_handle = scope.spawn(|| state.sb.storage_bucket_info());
        let table_handles: Vec<_> = TABLE_SPECS
            .iter()
            .map(|spec| {
                let ws_ref = &ws_filter;
                let pids_ref = &project_ids;
                scope.spawn(move || {
                    let mut qs = format!("{}?select=id&limit=1", spec.name);
                    if let (Some(ws_col), Some(ref ws)) = (spec.ws_col, ws_ref) {
                        qs.push_str(&format!("&{}=eq.{}", ws_col, url_encode(ws)));
                    } else if spec.name == "project_milestones" && ws_ref.is_some() {
                        if pids_ref.is_empty() {
                            return json!({
                                "name": spec.name,
                                "label": spec.label,
                                "category": spec.category,
                                "deletable": spec.deletable,
                                "editableFields": spec.editable_fields,
                                "count": 0,
                                "available": true,
                            });
                        }
                        qs.push_str(&format!(
                            "&project_id=in.{}",
                            url_encode(&format_in_clause(pids_ref))
                        ));
                    }

                    match state.sb.rest_get_with_count(&qs) {
                        Ok((rows, exact_count)) => {
                            let fallback_count = rows.as_array().map(|a| a.len() as u64).unwrap_or(0);
                            json!({
                                "name": spec.name,
                                "label": spec.label,
                                "category": spec.category,
                                "deletable": spec.deletable,
                                "editableFields": spec.editable_fields,
                                "count": exact_count.unwrap_or(fallback_count),
                                "available": true,
                            })
                        }
                        Err(_) => {
                            json!({
                                "name": spec.name,
                                "label": spec.label,
                                "category": spec.category,
                                "deletable": spec.deletable,
                                "editableFields": spec.editable_fields,
                                "count": Value::Null,
                                "available": false,
                            })
                        }
                    }
                })
            })
            .collect();

        let tables: Vec<Value> = table_handles
            .into_iter()
            .filter_map(|h| h.join().ok())
            .collect();
        let bucket_res = bucket_handle
            .join()
            .unwrap_or_else(|_| Err("Bucket probe panicked".to_string()));
        (tables, bucket_res)
    });

    let bucket_info = match bucket_res {
        Ok(b) => json!({
            "name": cfg.supabase_bucket,
            "available": true,
            "public": b["public"].as_bool().unwrap_or(true),
            "fileSizeLimit": b["file_size_limit"],
        }),
        Err(err) => json!({
            "name": cfg.supabase_bucket,
            "available": false,
            "error": err,
        }),
    };

    HttpReply::ok(json!({
        "ok": true,
        "full": true,
        "configured": configured,
        "offlineMode": false,
        "latencyMs": latency_ms,
        "activeWorkspaceId": ws_filter,
        "workspaces": workspaces,
        "tables": tables,
        "bucket": bucket_info,
        "queuePending": state.queue.pending_len(),
        "error": Value::Null,
    }))
}

pub fn handle_db_rows_get(state: &AppState, query: &HashMap<String, String>) -> HttpReply {
    if state.sb.is_offline_mode() {
        return HttpReply::err(409, "Local offline mode is active");
    }
    let table_name = query.get("table").map(String::as_str).unwrap_or("projects");
    let Some(spec) = find_table_spec(table_name) else {
        return HttpReply::err(400, format!("Unsupported table: {}", table_name));
    };

    let limit = query
        .get("limit")
        .and_then(|s| s.parse::<usize>().ok())
        .unwrap_or(25)
        .clamp(5, 100);
    let offset = query
        .get("offset")
        .and_then(|s| s.parse::<usize>().ok())
        .unwrap_or(0);
    let ws_filter = resolve_workspace_filter(state, query.get("workspaceId").map(String::as_str));

    let mut qs = format!(
        "{}?select={}&order={}&limit={}&offset={}",
        spec.name, spec.select, spec.order, limit, offset
    );

    if let (Some(ws_col), Some(ref ws)) = (spec.ws_col, &ws_filter) {
        qs.push_str(&format!("&{}=eq.{}", ws_col, url_encode(ws)));
    } else if spec.name == "project_milestones" {
        if let Some(ref ws) = ws_filter {
            let pids = workspace_project_ids(&state.sb, ws).unwrap_or_default();
            if pids.is_empty() {
                return HttpReply::ok(json!({
                    "ok": true,
                    "table": spec.name,
                    "label": spec.label,
                    "deletable": spec.deletable,
                    "editableFields": spec.editable_fields,
                    "total": 0,
                    "limit": limit,
                    "offset": offset,
                    "rows": [],
                }));
            }
            qs.push_str(&format!("&project_id=in.{}", url_encode(&format_in_clause(&pids))));
        }
    }

    if let Some(status) = query.get("status").map(|s| s.trim()).filter(|s| !s.is_empty() && *s != "__all__") {
        if matches!(spec.name, "projects" | "issues" | "clients" | "node_runs" | "project_updates") {
            qs.push_str(&format!("&status=eq.{}", url_encode(status)));
        }
    }

    if let Some(search) = query.get("search").map(|s| sanitize_ilike_term(s)).filter(|s| !s.is_empty()) {
        if !spec.search_cols.is_empty() {
            let or_parts: Vec<String> = spec
                .search_cols
                .iter()
                .map(|c| format!("{}.ilike.*{}*", c, search))
                .collect();
            let or_expr = format!("({})", or_parts.join(","));
            qs.push_str(&format!("&or={}", url_encode(&or_expr)));
        }
    }

    match state.sb.rest_get_with_count(&qs) {
        Ok((rows, total)) => {
            let arr = rows.as_array().cloned().unwrap_or_default();
            let total_count = total.unwrap_or(arr.len() as u64);
            HttpReply::ok(json!({
                "ok": true,
                "table": spec.name,
                "label": spec.label,
                "deletable": spec.deletable,
                "editableFields": spec.editable_fields,
                "total": total_count,
                "limit": limit,
                "offset": offset,
                "rows": arr,
            }))
        }
        Err(err) => HttpReply::err(502, err),
    }
}

pub fn handle_db_row_detail(state: &AppState, query: &HashMap<String, String>) -> HttpReply {
    if state.sb.is_offline_mode() {
        return HttpReply::err(409, "Local offline mode is active");
    }
    let table_name = query.get("table").map(String::as_str).unwrap_or("");
    let id = query.get("id").map(|s| s.trim()).unwrap_or("");
    let Some(spec) = find_table_spec(table_name) else {
        return HttpReply::err(400, "Unsupported table");
    };
    if id.is_empty() {
        return HttpReply::err(400, "Missing id parameter");
    }
    match state.sb.rest_get(&format!(
        "{}?id=eq.{}&select={}&limit=1",
        spec.name,
        url_encode(id),
        spec.detail_select
    )) {
        Ok(rows) => {
            let Some(row) = rows.as_array().and_then(|a| a.first()).cloned() else {
                return HttpReply::err(404, "Record not found");
            };
            HttpReply::ok(json!({
                "ok": true,
                "table": spec.name,
                "label": spec.label,
                "editableFields": spec.editable_fields,
                "deletable": spec.deletable,
                "row": row,
            }))
        }
        Err(err) => HttpReply::err(502, err),
    }
}

pub fn handle_db_row_patch(state: &AppState, body: &[u8]) -> HttpReply {
    if state.sb.is_offline_mode() {
        return HttpReply::err(409, "Local offline mode is active");
    }
    let payload: Value = match serde_json::from_slice::<Value>(body) {
        Ok(v) if v.is_object() => v,
        _ => return HttpReply::err(400, "Invalid JSON payload"),
    };
    let table_name = payload["table"].as_str().unwrap_or("");
    let id = payload["id"].as_str().map(str::trim).unwrap_or("");
    let Some(spec) = find_table_spec(table_name) else {
        return HttpReply::err(400, "Unsupported table");
    };
    if id.is_empty() {
        return HttpReply::err(400, "Record ID is required");
    }
    if spec.editable_fields.is_empty() {
        return HttpReply::err(403, "Table is read-only from the console");
    }
    let Some(patch_obj) = payload["patch"].as_object() else {
        return HttpReply::err(400, "Missing patch object");
    };

    let mut clean = Map::new();
    for (k, v) in patch_obj {
        if spec.editable_fields.contains(&k.as_str()) {
            clean.insert(k.clone(), v.clone());
        }
    }
    if clean.is_empty() {
        return HttpReply::err(400, "No valid editable fields in patch");
    }
    if matches!(spec.name, "projects" | "issues" | "project_milestones" | "clients" | "nodes" | "habits") {
        clean.insert("updated_at".into(), json!(now_iso_utc()));
    }
    if spec.name == "issues" {
        if let Some(st) = clean.get("status").and_then(|v| v.as_str()) {
            clean.insert(
                "completed_at".into(),
                if st == "done" { json!(now_iso_utc()) } else { Value::Null },
            );
        }
    }

    match state.sb.rest_patch(
        &format!("{}?id=eq.{}", spec.name, url_encode(id)),
        &Value::Object(clean),
    ) {
        Ok(res) => {
            state.sb.clear_all_caches();
            state.sb.log("INFO", &format!("Updated {} record {} from local Web UI", spec.name, id));
            let row = res.as_array().and_then(|a| a.first()).cloned().unwrap_or(Value::Null);
            HttpReply::ok(json!({ "ok": true, "row": row }))
        }
        Err(err) => HttpReply::err(502, err),
    }
}

pub fn handle_db_row_delete(state: &AppState, query: &HashMap<String, String>) -> HttpReply {
    if state.sb.is_offline_mode() {
        return HttpReply::err(409, "Local offline mode is active");
    }
    let table_name = query.get("table").map(String::as_str).unwrap_or("");
    let id = query.get("id").map(|s| s.trim()).unwrap_or("");
    let Some(spec) = find_table_spec(table_name) else {
        return HttpReply::err(400, "Unsupported table");
    };
    if !spec.deletable {
        return HttpReply::err(403, format!("Direct deletion is not permitted on {}", spec.name));
    }
    if id.is_empty() {
        return HttpReply::err(400, "Missing id parameter");
    }
    match state.sb.rest_delete(&format!("{}?id=eq.{}", spec.name, url_encode(id))) {
        Ok(_) => {
            state.sb.clear_all_caches();
            state.sb.log("WARN", &format!("Deleted {} record {} from local Web UI", spec.name, id));
            HttpReply::ok(json!({ "ok": true, "deletedId": id }))
        }
        Err(err) => HttpReply::err(502, err),
    }
}

pub fn handle_db_backup(state: &AppState, query: &HashMap<String, String>) -> HttpReply {
    let cfg = state.sb.get_config();
    let ws_filter = resolve_workspace_filter(state, query.get("workspaceId").map(String::as_str));

    if cfg.is_offline_mode() {
        return HttpReply::ok(json!({
            "exportedAt": now_iso_utc(),
            "mode": "offline",
            "workspaceId": ws_filter,
            "queuePending": state.queue.pending_len(),
            "queueItems": state.queue.snapshot(500),
        }));
    }

    let Some(ws_id) = ws_filter else {
        return HttpReply::err(400, "Select a workspace before exporting a backup");
    };

    let fetch_ws_table = |table: &str, col: &str, limit: usize| -> Value {
        state
            .sb
            .rest_get(&format!(
                "{}?{}=eq.{}&select=*&limit={}",
                table,
                col,
                url_encode(&ws_id),
                limit
            ))
            .unwrap_or_else(|_| json!([]))
    };

    let workspaces = fetch_ws_table("workspaces", "id", 1);
    let projects = fetch_ws_table("projects", "workspace_id", 200);
    let issues = fetch_ws_table("issues", "workspace_id", 1000);
    let clients = fetch_ws_table("clients", "workspace_id", 500);
    let nodes = fetch_ws_table("nodes", "workspace_id", 200);
    let tags = fetch_ws_table("tags", "workspace_id", 500);
    let habits = fetch_ws_table("habits", "workspace_id", 200);
    let cost_entries = fetch_ws_table("cost_entries", "workspace_id", 1000);

    let project_ids: Vec<String> = projects
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|p| p["id"].as_str().map(String::from))
                .collect()
        })
        .unwrap_or_default();

    let milestones = if project_ids.is_empty() {
        json!([])
    } else {
        state
            .sb
            .rest_get(&format!(
                "project_milestones?project_id=in.{}&select=*&limit=1000",
                url_encode(&format_in_clause(&project_ids))
            ))
            .unwrap_or_else(|_| json!([]))
    };

    let project_links = if project_ids.is_empty() {
        json!([])
    } else {
        state
            .sb
            .rest_get(&format!(
                "project_links?project_id=in.{}&select=*&limit=500",
                url_encode(&format_in_clause(&project_ids))
            ))
            .unwrap_or_else(|_| json!([]))
    };

    HttpReply::ok(json!({
        "schema": "chrono-connector-backup-v1",
        "exportedAt": now_iso_utc(),
        "workspaceId": ws_id,
        "workspace": workspaces.as_array().and_then(|a| a.first()).cloned().unwrap_or(Value::Null),
        "projects": projects,
        "projectMilestones": milestones,
        "projectLinks": project_links,
        "issues": issues,
        "clients": clients,
        "nodes": nodes,
        "costEntries": cost_entries,
        "tags": tags,
        "habits": habits,
        "localQueue": state.queue.snapshot(500),
    }))
}

pub fn infer_media_mime(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .as_deref()
    {
        Some("webp") => "image/webp",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("gif") => "image/gif",
        _ => "application/octet-stream",
    }
}

fn system_time_iso(time: SystemTime) -> Option<String> {
    let secs = time.duration_since(UNIX_EPOCH).ok()?.as_secs() as i64;
    let days = secs.div_euclid(86_400);
    let rem = secs.rem_euclid(86_400);
    let hour = rem / 3_600;
    let minute = (rem % 3_600) / 60;
    let second = rem % 60;

    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = y + if m <= 2 { 1 } else { 0 };
    Some(format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.000Z",
        year, m, d, hour, minute, second
    ))
}

pub fn local_media_base_dir(base_dir_raw: &str) -> PathBuf {
    if base_dir_raw.trim().is_empty() {
        connector_data_dir().join("media")
    } else {
        expand_user_path(base_dir_raw)
    }
}

pub fn resolve_local_media_segments(
    base_dir_raw: &str,
    segments: &[String],
    allow_empty: bool,
) -> Result<(PathBuf, PathBuf, String), String> {
    if !allow_empty && segments.is_empty() {
        return Err("Missing media path".to_string());
    }
    let mut target = local_media_base_dir(base_dir_raw);
    let base_dir = target.clone();

    for seg in segments {
        if seg.is_empty()
            || seg == "."
            || seg == ".."
            || seg.contains('/')
            || seg.contains('\\')
            || seg.contains(':')
            || seg.contains('\0')
        {
            return Err("Invalid media path segment".to_string());
        }
        target.push(seg);
    }

    if base_dir.exists() {
        let canon_base = fs::canonicalize(&base_dir)
            .map_err(|e| format!("Invalid local media directory: {}", e))?;
        if target.exists() {
            let canon_target = fs::canonicalize(&target)
                .map_err(|e| format!("Invalid local media path: {}", e))?;
            if !canon_target.starts_with(&canon_base) {
                return Err("Media path escapes local media directory".to_string());
            }
        } else if let Some(mut anc) = target.parent() {
            while !anc.exists() {
                match anc.parent() {
                    Some(p) => anc = p,
                    None => break,
                }
            }
            if anc.exists() {
                let canon_anc = fs::canonicalize(anc)
                    .map_err(|e| format!("Invalid local media ancestor: {}", e))?;
                if !canon_anc.starts_with(&canon_base) {
                    return Err("Media path escapes local media directory".to_string());
                }
            }
        }
    }

    Ok((base_dir, target, segments.join("/")))
}

fn parse_rel_media_segments(raw_path: &str) -> Result<Vec<String>, String> {
    if raw_path.contains('\0') {
        return Err("Invalid media path".to_string());
    }
    let mut segments = Vec::new();
    for part in raw_path.split(['/', '\\']) {
        let trimmed = part.trim();
        if trimmed.is_empty() {
            continue;
        }
        if trimmed == "." || trimmed == ".." || trimmed.contains(':') {
            return Err("Path traversal is not allowed".to_string());
        }
        segments.push(trimmed.to_string());
    }
    Ok(segments)
}

fn build_local_media_public_url(segments: &[String]) -> String {
    let encoded: Vec<String> = segments.iter().map(|s| url_encode(s)).collect();
    format!("/media/{}", encoded.join("/"))
}

pub fn handle_storage_list(state: &AppState, query: &HashMap<String, String>) -> HttpReply {
    let cfg = state.sb.get_config();
    let prefix = query
        .get("prefix")
        .map(|s| s.trim().trim_start_matches('/').to_string())
        .unwrap_or_default();
    let limit = query
        .get("limit")
        .and_then(|s| s.parse::<usize>().ok())
        .unwrap_or(100)
        .clamp(1, 200);
    let offset = query
        .get("offset")
        .and_then(|s| s.parse::<usize>().ok())
        .unwrap_or(0);

    if cfg.media_backend == "local" {
        let prefix_segments = match parse_rel_media_segments(&prefix) {
            Ok(s) => s,
            Err(e) => return HttpReply::err(400, e),
        };
        let (base_dir, target_dir, rel_prefix) =
            match resolve_local_media_segments(&cfg.local_media_dir, &prefix_segments, true) {
                Ok(res) => res,
                Err(e) => return HttpReply::err(400, e),
            };

        if !target_dir.exists() {
            return HttpReply::ok(json!({
                "ok": true,
                "backend": "local",
                "bucket": "local",
                "localDir": base_dir.to_string_lossy(),
                "prefix": rel_prefix,
                "items": [],
            }));
        }
        if !target_dir.is_dir() {
            return HttpReply::err(400, "Requested media prefix is not a directory");
        }

        let canon_base = match fs::canonicalize(&base_dir) {
            Ok(c) => c,
            Err(e) => return HttpReply::err(500, format!("Failed reading local media dir: {}", e)),
        };

        let entries = match fs::read_dir(&target_dir) {
            Ok(rd) => rd,
            Err(e) => return HttpReply::err(500, format!("Failed listing local media dir: {}", e)),
        };

        let mut rows: Vec<(bool, u64, String, Value)> = Vec::new();
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with(".chrono_probe") {
                continue;
            }
            let entry_path = entry.path();
            let Ok(canon_entry) = fs::canonicalize(&entry_path) else {
                continue;
            };
            if !canon_entry.starts_with(&canon_base) {
                continue;
            }
            let Ok(meta) = fs::metadata(&canon_entry) else {
                continue;
            };
            let is_folder = meta.is_dir();
            let mut item_segments = prefix_segments.clone();
            item_segments.push(name.clone());
            let full_path = item_segments.join("/");
            let public_url = if is_folder {
                Value::Null
            } else {
                json!(build_local_media_public_url(&item_segments))
            };
            let modified = meta.modified().ok();
            let mtime_secs = modified
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_secs())
                .unwrap_or(0);
            let updated_at = modified
                .and_then(system_time_iso)
                .map(Value::String)
                .unwrap_or(Value::Null);
            let created_at = meta
                .created()
                .ok()
                .and_then(system_time_iso)
                .map(Value::String)
                .unwrap_or(Value::Null);

            rows.push((
                is_folder,
                mtime_secs,
                name.to_ascii_lowercase(),
                json!({
                    "name": name,
                    "path": full_path,
                    "isFolder": is_folder,
                    "id": if is_folder { Value::Null } else { json!(full_path) },
                    "updatedAt": updated_at,
                    "createdAt": created_at,
                    "size": if is_folder { Value::Null } else { json!(meta.len()) },
                    "mimeType": if is_folder { Value::Null } else { json!(infer_media_mime(&canon_entry)) },
                    "publicUrl": public_url,
                }),
            ));
        }

        rows.sort_by(|a, b| {
            b.0.cmp(&a.0)
                .then_with(|| b.1.cmp(&a.1))
                .then_with(|| a.2.cmp(&b.2))
        });

        let items: Vec<Value> = rows
            .into_iter()
            .skip(offset)
            .take(limit)
            .map(|r| r.3)
            .collect();

        return HttpReply::ok(json!({
            "ok": true,
            "backend": "local",
            "bucket": "local",
            "localDir": base_dir.to_string_lossy(),
            "prefix": rel_prefix,
            "items": items,
        }));
    }

    if cfg.media_backend == "remote" && (cfg.media_provider == "r2" || cfg.media_provider == "s3") {
        let Some(s3_cfg) = cfg.build_s3_config() else {
            return HttpReply::err(
                400,
                "S3/R2 endpoint, bucket, accessKeyId, and secretAccessKey must all be configured",
            );
        };
        return match crate::s3::list_s3_objects(&s3_cfg, &prefix, limit) {
            Ok(objs) => {
                let items: Vec<Value> = objs
                    .into_iter()
                    .skip(offset)
                    .map(|obj| {
                        let name = obj
                            .key
                            .rsplit('/')
                            .next()
                            .unwrap_or(&obj.key)
                            .to_string();
                        let public_url = if crate::s3::has_custom_public_url(&s3_cfg) {
                            crate::s3::build_s3_public_url(&s3_cfg, &obj.key)
                        } else {
                            format!("/media/{}", obj.key.trim_start_matches('/'))
                        };
                        json!({
                            "name": name,
                            "path": obj.key,
                            "isFolder": false,
                            "id": obj.key,
                            "updatedAt": obj.last_modified,
                            "createdAt": obj.last_modified,
                            "size": obj.size,
                            "mimeType": Value::Null,
                            "publicUrl": public_url,
                        })
                    })
                    .collect();
                HttpReply::ok(json!({
                    "ok": true,
                    "backend": "s3",
                    "provider": cfg.media_provider,
                    "bucket": s3_cfg.bucket,
                    "prefix": prefix,
                    "items": items,
                }))
            }
            Err(err) => HttpReply::err(502, err),
        };
    }

    if state.sb.is_offline_mode() {
        return HttpReply::err(409, "Local offline mode is active");
    }

    match state.sb.storage_list_objects(&prefix, limit, offset) {
        Ok(Value::Array(items)) => {
            let enriched: Vec<Value> = items
                .into_iter()
                .map(|item| {
                    let name = item["name"].as_str().unwrap_or("");
                    let is_folder = item["id"].is_null();
                    let full_path = if prefix.is_empty() {
                        name.to_string()
                    } else {
                        format!("{}/{}", prefix.trim_end_matches('/'), name)
                    };
                    let public_url = if is_folder {
                        Value::Null
                    } else {
                        json!(state.sb.build_media_url(&full_path))
                    };
                    json!({
                        "name": name,
                        "path": full_path,
                        "isFolder": is_folder,
                        "id": item["id"],
                        "updatedAt": item["updated_at"],
                        "createdAt": item["created_at"],
                        "size": item["metadata"]["size"],
                        "mimeType": item["metadata"]["mimetype"],
                        "publicUrl": public_url,
                    })
                })
                .collect();
            HttpReply::ok(json!({
                "ok": true,
                "bucket": cfg.supabase_bucket,
                "prefix": prefix,
                "items": enriched,
            }))
        }
        Ok(other) => HttpReply::ok(json!({
            "ok": true,
            "bucket": cfg.supabase_bucket,
            "prefix": prefix,
            "items": other,
        })),
        Err(err) => HttpReply::err(502, err),
    }
}

pub fn handle_storage_delete(state: &AppState, query: &HashMap<String, String>) -> HttpReply {
    let cfg = state.sb.get_config();
    let path = query.get("path").map(|s| s.trim()).unwrap_or("");
    if path.is_empty() {
        return HttpReply::err(400, "Missing path parameter");
    }

    if cfg.media_backend == "local" {
        let segments = match parse_rel_media_segments(path) {
            Ok(s) => s,
            Err(e) => return HttpReply::err(400, e),
        };
        let (base_dir, target_path, rel_path) =
            match resolve_local_media_segments(&cfg.local_media_dir, &segments, false) {
                Ok(res) => res,
                Err(e) => return HttpReply::err(400, e),
            };
        if !base_dir.exists() || !target_path.exists() {
            return HttpReply::err(404, "Local media file not found");
        }
        let Ok(canon_base) = fs::canonicalize(&base_dir) else {
            return HttpReply::err(500, "Failed resolving local media directory");
        };
        let Ok(canon_target) = fs::canonicalize(&target_path) else {
            return HttpReply::err(404, "Local media file not found");
        };
        if !canon_target.starts_with(&canon_base) || canon_target == canon_base {
            return HttpReply::err(403, "Invalid media path");
        }
        if canon_target.is_dir() {
            return HttpReply::err(400, "Cannot delete a directory");
        }
        return match fs::remove_file(&canon_target) {
            Ok(_) => {
                state.sb.log(
                    "WARN",
                    &format!("Deleted local media object {} from local Web UI", rel_path),
                );
                HttpReply::ok(json!({ "ok": true, "deletedPath": rel_path }))
            }
            Err(e) => HttpReply::err(500, format!("Failed deleting local media file: {}", e)),
        };
    }

    if cfg.media_backend == "remote" && (cfg.media_provider == "r2" || cfg.media_provider == "s3") {
        let Some(s3_cfg) = cfg.build_s3_config() else {
            return HttpReply::err(
                400,
                "S3/R2 endpoint, bucket, accessKeyId, and secretAccessKey must all be configured",
            );
        };
        return match crate::s3::delete_s3_object(&s3_cfg, path) {
            Ok(_) => {
                state.sb.log("WARN", &format!("Deleted S3 storage object {} from local Web UI", path));
                HttpReply::ok(json!({ "ok": true, "deletedPath": path }))
            }
            Err(err) => HttpReply::err(502, err),
        };
    }

    if state.sb.is_offline_mode() {
        return HttpReply::err(409, "Local offline mode is active");
    }
    match state.sb.storage_delete_object(path) {
        Ok(_) => {
            state.sb.log("WARN", &format!("Deleted storage object {} from local Web UI", path));
            HttpReply::ok(json!({ "ok": true, "deletedPath": path }))
        }
        Err(err) => HttpReply::err(502, err),
    }
}

pub fn handle_storage_upload(
    state: &AppState,
    content_type: &str,
    body: &[u8],
) -> HttpReply {
    let cfg = state.sb.get_config();
    if cfg.media_backend != "local" && state.sb.is_offline_mode() {
        return HttpReply::err(409, "Local offline mode is active");
    }
    let parsed = match parse_multipart_form_data(content_type, body) {
        Ok(p) => p,
        Err(e) => return HttpReply::err(400, e),
    };
    let Some(raw_bytes) = parsed.file_bytes else {
        return HttpReply::err(400, "Select an image file");
    };
    let filename = parsed.filename.unwrap_or_else(|| "asset".to_string());
    let kind = MediaKind::parse(parsed.fields.get("kind").map(String::as_str));
    let max_bytes = (cfg.media_max_upload_mb.max(1) as usize) * 1024 * 1024;
    if raw_bytes.len() > max_bytes {
        return HttpReply::err(
            413,
            format!("File exceeds configured {} MB limit", cfg.media_max_upload_mb.max(1)),
        );
    }

    let opts = MediaOptimizeOptions {
        cover_max_width: cfg.media_cover_max_width,
        cover_max_height: cfg.media_cover_max_height,
        icon_max_size: cfg.media_icon_max_size,
        max_upload_mb: cfg.media_max_upload_mb,
        always_webp: cfg.media_always_webp,
        svg_sanitize: cfg.media_svg_sanitize,
    };
    let optimized = match optimize_media_bytes(&raw_bytes, parsed.mime_type.as_deref(), kind, &opts) {
        Ok(opt) => opt,
        Err(e) => return HttpReply::err(422, e),
    };

    let ws_raw = parsed
        .fields
        .get("workspaceId")
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or_else(|| cfg.default_workspace_id.clone())
        .unwrap_or_else(|| "shared".to_string());
    let ws_segment: String = {
        let cleaned: String = ws_raw
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || c == '_' || c == '-' { c } else { '_' })
            .take(64)
            .collect();
        if cleaned.is_empty() {
            "shared".to_string()
        } else {
            cleaned
        }
    };
    let stem = sanitize_filename_stem(&filename);
    let final_filename = format!("{}-{}.{}", stem, unique_stamp(), optimized.extension);

    if cfg.media_backend == "local" {
        let segments = vec![
            ws_segment,
            kind.as_str().to_string(),
            final_filename.clone(),
        ];
        let (base_dir, dest_path, rel_path) =
            match resolve_local_media_segments(&cfg.local_media_dir, &segments, false) {
                Ok(res) => res,
                Err(e) => return HttpReply::err(400, e),
            };
        if let Err(e) = fs::create_dir_all(&base_dir) {
            return HttpReply::err(500, format!("Failed creating local media dir: {}", e));
        }
        if let Some(parent) = dest_path.parent() {
            if let Err(e) = fs::create_dir_all(parent) {
                return HttpReply::err(500, format!("Failed creating media folder: {}", e));
            }
            if let (Ok(cb), Ok(cp)) = (fs::canonicalize(&base_dir), fs::canonicalize(parent)) {
                if !cp.starts_with(&cb) {
                    return HttpReply::err(403, "Media path escapes local media directory");
                }
            }
        }
        if let Err(e) = fs::write(&dest_path, &optimized.bytes) {
            return HttpReply::err(500, format!("Failed writing local media file: {}", e));
        }
        let public_url = build_local_media_public_url(&segments);
        state
            .sb
            .log("INFO", &format!("Saved local media {} via local Web UI", rel_path));

        return HttpReply::ok(json!({
            "ok": true,
            "success": true,
            "backend": "local",
            "media": {
                "url": public_url,
                "path": rel_path,
                "filename": final_filename,
                "mimeType": optimized.content_type,
                "size": optimized.optimized_size,
                "originalSize": optimized.original_size,
                "width": optimized.width,
                "height": optimized.height,
                "savingsPct": optimized.savings_pct,
            }
        }));
    }

    let storage_path = format!("{}/{}/{}", ws_segment, kind.as_str(), final_filename);

    if cfg.media_backend == "remote" && (cfg.media_provider == "r2" || cfg.media_provider == "s3") {
        let Some(s3_cfg) = cfg.build_s3_config() else {
            return HttpReply::err(
                400,
                "S3/R2 endpoint, bucket, accessKeyId, and secretAccessKey must all be configured",
            );
        };
        let public_url = match crate::s3::put_s3_object(
            &s3_cfg,
            &storage_path,
            &optimized.content_type,
            &optimized.bytes,
        ) {
            Ok(url) => url,
            Err(e) => return HttpReply::err(502, e),
        };
        state.sb.log("INFO", &format!("Uploaded S3/R2 media {} via local Web UI", storage_path));
        return HttpReply::ok(json!({
            "ok": true,
            "backend": "s3",
            "media": {
                "url": public_url,
                "path": storage_path,
                "filename": final_filename,
                "mimeType": optimized.content_type,
                "size": optimized.optimized_size,
                "originalSize": optimized.original_size,
                "width": optimized.width,
                "height": optimized.height,
                "savingsPct": optimized.savings_pct,
            }
        }));
    }

    if let Err(e) = state
        .sb
        .upload_storage_object(&storage_path, &optimized.content_type, &optimized.bytes)
    {
        return HttpReply::err(502, e);
    }
    let public_url = state.sb.build_media_url(&storage_path);
    let _ = flush_queue_now(state, false);
    state.sb.log("INFO", &format!("Uploaded media {} via local Web UI", storage_path));

    HttpReply::ok(json!({
        "ok": true,
        "media": {
            "url": public_url,
            "path": storage_path,
            "filename": final_filename,
            "mimeType": optimized.content_type,
            "size": optimized.optimized_size,
            "originalSize": optimized.original_size,
            "width": optimized.width,
            "height": optimized.height,
            "savingsPct": optimized.savings_pct,
        }
    }))
}
