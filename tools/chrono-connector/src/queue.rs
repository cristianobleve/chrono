use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct QueuedActivityEvent {
    pub workspace_id: String,
    pub project_id: Option<String>,
    pub issue_id: Option<String>,
    pub user_id: String,
    pub entity_type: Option<String>,
    pub entity_id: Option<String>,
    pub action: String,
    pub details: Option<String>,
    pub source: String,
    pub metadata: Value,
    pub count: u32,
}

pub struct ActivityQueue {
    inner: Mutex<Vec<QueuedActivityEvent>>,
    persist_path: PathBuf,
    pub total_queued: AtomicU64,
    pub total_coalesced: AtomicU64,
    pub total_flushed: AtomicU64,
    pub total_dropped: AtomicU64,
}

impl ActivityQueue {
    pub fn load_or_new(persist_path: PathBuf, offline_persist: bool) -> Self {
        let initial: Vec<QueuedActivityEvent> = if offline_persist {
            fs::read_to_string(&persist_path)
                .ok()
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_default()
        } else {
            Vec::new()
        };

        Self {
            inner: Mutex::new(initial),
            persist_path,
            total_queued: AtomicU64::new(0),
            total_coalesced: AtomicU64::new(0),
            total_flushed: AtomicU64::new(0),
            total_dropped: AtomicU64::new(0),
        }
    }

    pub fn push_coalesced(
        &self,
        mut event: QueuedActivityEvent,
        coalesce_actions: &[String],
        max_queue_size: usize,
        persist: bool,
    ) -> usize {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        self.total_queued.fetch_add(1, Ordering::Relaxed);

        let is_coalesceable = coalesce_actions.iter().any(|a| a == &event.action);
        if is_coalesceable {
            if let Some(existing) = guard.iter_mut().find(|item| {
                item.workspace_id == event.workspace_id
                    && item.project_id == event.project_id
                    && item.action == event.action
            }) {
                existing.count = existing.count.saturating_add(event.count.max(1));
                existing.details = event.details;
                if let (Some(dst), Some(src)) =
                    (existing.metadata.as_object_mut(), event.metadata.as_object())
                {
                    for (k, v) in src {
                        dst.insert(k.clone(), v.clone());
                    }
                    dst.insert("coalescedEvents".to_string(), json!(existing.count));
                } else {
                    existing.metadata = event.metadata;
                }
                self.total_coalesced.fetch_add(1, Ordering::Relaxed);
                let len = guard.len();
                if persist {
                    self.save_locked(&guard);
                }
                return len;
            }
        }

        if event.count == 0 {
            event.count = 1;
        }
        let cap = max_queue_size.max(10);
        if guard.len() >= cap {
            guard.remove(0);
            self.total_dropped.fetch_add(1, Ordering::Relaxed);
        }
        guard.push(event);
        let len = guard.len();
        if persist {
            self.save_locked(&guard);
        }
        len
    }

    pub fn take_batch(&self, max_batch: usize, persist: bool) -> Vec<QueuedActivityEvent> {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        if guard.is_empty() {
            return Vec::new();
        }
        let take_n = max_batch.max(1).min(guard.len());
        let batch: Vec<QueuedActivityEvent> = guard.drain(..take_n).collect();
        if persist {
            self.save_locked(&guard);
        }
        batch
    }

    pub fn restore_front(&self, mut failed: Vec<QueuedActivityEvent>, max_queue_size: usize, persist: bool) {
        if failed.is_empty() {
            return;
        }
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        failed.extend(guard.drain(..));
        let cap = max_queue_size.max(10);
        if failed.len() > cap {
            failed.truncate(cap);
        }
        *guard = failed;
        if persist {
            self.save_locked(&guard);
        }
    }

    pub fn clear(&self, persist: bool) -> usize {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        let n = guard.len();
        guard.clear();
        if persist {
            self.save_locked(&guard);
        }
        n
    }

    pub fn mark_flushed(&self, n: usize) {
        self.total_flushed.fetch_add(n as u64, Ordering::Relaxed);
    }

    pub fn pending_len(&self) -> usize {
        let guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        guard.len()
    }

    pub fn snapshot(&self, limit: usize) -> Vec<QueuedActivityEvent> {
        let guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        guard.iter().take(limit).cloned().collect()
    }

    fn save_locked(&self, items: &[QueuedActivityEvent]) {
        if let Some(parent) = self.persist_path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if items.is_empty() {
            let _ = fs::write(&self.persist_path, "[]");
            return;
        }
        if let Ok(json_bytes) = serde_json::to_string(items) {
            let _ = fs::write(&self.persist_path, json_bytes);
        }
    }
}
