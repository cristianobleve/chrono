use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::io::Read;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const MAX_S3_GET_BYTES: u64 = 50 * 1024 * 1024;

#[derive(Clone, Debug)]
pub struct S3DownloadedObject {
    pub content_type: Option<String>,
    pub bytes: Vec<u8>,
}

#[derive(Clone, Debug)]
pub struct S3ClientConfig {
    pub endpoint: String,
    pub region: String,
    pub bucket: String,
    pub access_key_id: String,
    pub secret_access_key: String,
    pub public_url: String,
    pub timeout_secs: u64,
}

#[derive(Clone, Debug)]
pub struct S3ListedObject {
    pub key: String,
    pub last_modified: Option<String>,
    pub size: Option<u64>,
}

fn sha256_hex(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex_encode(&hasher.finalize())
}

fn hex_encode(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for &b in bytes {
        out.push(HEX[(b >> 4) as usize] as char);
        out.push(HEX[(b & 0x0f) as usize] as char);
    }
    out
}

fn hmac_sha256(key: &[u8], data: &[u8]) -> [u8; 32] {
    let mut key_block = [0u8; 64];
    if key.len() > 64 {
        let mut h = Sha256::new();
        h.update(key);
        let digest = h.finalize();
        key_block[..32].copy_from_slice(&digest);
    } else {
        key_block[..key.len()].copy_from_slice(key);
    }

    let mut ipad = [0x36u8; 64];
    let mut opad = [0x5cu8; 64];
    for i in 0..64 {
        ipad[i] ^= key_block[i];
        opad[i] ^= key_block[i];
    }

    let mut inner = Sha256::new();
    inner.update(ipad);
    inner.update(data);
    let inner_hash = inner.finalize();

    let mut outer = Sha256::new();
    outer.update(opad);
    outer.update(inner_hash);
    let outer_hash = outer.finalize();

    let mut out = [0u8; 32];
    out.copy_from_slice(&outer_hash);
    out
}

fn unix_secs_to_amz_datetime(secs: u64) -> (String, String) {
    let days = (secs / 86_400) as i64;
    let sod = secs % 86_400;
    let hour = sod / 3_600;
    let min = (sod % 3_600) / 60;
    let sec = sod % 60;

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

    let date_stamp = format!("{:04}{:02}{:02}", year, m, d);
    let amz_date = format!("{}T{:02}{:02}{:02}Z", date_stamp, hour, min, sec);
    (date_stamp, amz_date)
}

fn encode_rfc3986(input: &str, encode_slash: bool) -> String {
    let mut out = String::with_capacity(input.len());
    for &b in input.as_bytes() {
        let is_unreserved = b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~');
        if is_unreserved || (!encode_slash && b == b'/') {
            out.push(b as char);
        } else {
            out.push('%');
            out.push(char::from_digit(((b >> 4) & 0xf) as u32, 16).unwrap().to_ascii_uppercase());
            out.push(char::from_digit((b & 0xf) as u32, 16).unwrap().to_ascii_uppercase());
        }
    }
    out
}

struct ParsedEndpoint {
    scheme: String,
    host: String,
    base_path: String,
}

fn parse_endpoint(raw: &str) -> Result<ParsedEndpoint, String> {
    let trimmed = raw.trim().trim_end_matches('/');
    let (scheme, rest) = if let Some(r) = trimmed.strip_prefix("https://") {
        ("https", r)
    } else if let Some(r) = trimmed.strip_prefix("http://") {
        ("http", r)
    } else {
        return Err("S3 endpoint must start with https:// or http://".to_string());
    };

    let (host, base_path) = match rest.find('/') {
        Some(idx) => {
            let h = rest[..idx].trim();
            let p = rest[idx..].trim_end_matches('/');
            (h, p.to_string())
        }
        None => (rest.trim(), String::new()),
    };

    if host.is_empty() {
        return Err("S3 endpoint host cannot be empty".to_string());
    }

    Ok(ParsedEndpoint {
        scheme: scheme.to_string(),
        host: host.to_string(),
        base_path,
    })
}

fn build_canonical_path(base_path: &str, bucket: &str, object_key: Option<&str>) -> String {
    let mut parts: Vec<String> = Vec::new();
    for seg in base_path.split('/').filter(|s| !s.is_empty()) {
        parts.push(encode_rfc3986(seg, true));
    }
    parts.push(encode_rfc3986(bucket.trim_matches('/'), true));
    if let Some(key) = object_key {
        let clean = key.trim_start_matches('/');
        if !clean.is_empty() {
            parts.push(encode_rfc3986(clean, false));
        }
    }
    format!("/{}", parts.join("/"))
}

fn build_signed_headers(
    cfg: &S3ClientConfig,
    method: &str,
    canonical_uri: &str,
    query_params: &BTreeMap<&str, String>,
    payload_bytes: &[u8],
    epoch_secs: u64,
) -> Result<(String, String, String, String), String> {
    let endpoint = parse_endpoint(&cfg.endpoint)?;
    let (date_stamp, amz_date) = unix_secs_to_amz_datetime(epoch_secs);
    let payload_hash = sha256_hex(payload_bytes);

    let canonical_query = query_params
        .iter()
        .map(|(k, v)| format!("{}={}", encode_rfc3986(k, true), encode_rfc3986(v, true)))
        .collect::<Vec<_>>()
        .join("&");

    let canonical_headers = format!(
        "host:{}\nx-amz-content-sha256:{}\nx-amz-date:{}\n",
        endpoint.host, payload_hash, amz_date
    );
    let signed_headers = "host;x-amz-content-sha256;x-amz-date";

    let canonical_request = format!(
        "{}\n{}\n{}\n{}\n{}\n{}",
        method.to_ascii_uppercase(),
        canonical_uri,
        canonical_query,
        canonical_headers,
        signed_headers,
        payload_hash
    );

    let region = if cfg.region.trim().is_empty() {
        "auto"
    } else {
        cfg.region.trim()
    };
    let scope = format!("{}/{}/s3/aws4_request", date_stamp, region);
    let string_to_sign = format!(
        "AWS4-HMAC-SHA256\n{}\n{}\n{}",
        amz_date,
        scope,
        sha256_hex(canonical_request.as_bytes())
    );

    let k_secret = format!("AWS4{}", cfg.secret_access_key.trim());
    let k_date = hmac_sha256(k_secret.as_bytes(), date_stamp.as_bytes());
    let k_region = hmac_sha256(&k_date, region.as_bytes());
    let k_service = hmac_sha256(&k_region, b"s3");
    let k_signing = hmac_sha256(&k_service, b"aws4_request");
    let signature = hex_encode(&hmac_sha256(&k_signing, string_to_sign.as_bytes()));

    let authorization = format!(
        "AWS4-HMAC-SHA256 Credential={}/{}, SignedHeaders={}, Signature={}",
        cfg.access_key_id.trim(),
        scope,
        signed_headers,
        signature
    );

    let full_url = if canonical_query.is_empty() {
        format!("{}://{}{}", endpoint.scheme, endpoint.host, canonical_uri)
    } else {
        format!(
            "{}://{}{}?{}",
            endpoint.scheme, endpoint.host, canonical_uri, canonical_query
        )
    };

    Ok((full_url, authorization, amz_date, payload_hash))
}

fn build_agent(timeout_secs: u64) -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(timeout_secs.clamp(3, 60)))
        .timeout(Duration::from_secs(timeout_secs.clamp(5, 120)))
        .build()
}

pub fn has_custom_public_url(cfg: &S3ClientConfig) -> bool {
    !cfg.public_url.trim().is_empty()
}

pub fn build_s3_public_url(cfg: &S3ClientConfig, object_key: &str) -> String {
    let clean_key = encode_rfc3986(object_key.trim_start_matches('/'), false);
    let custom_public = cfg.public_url.trim().trim_end_matches('/');
    if !custom_public.is_empty() {
        return format!("{}/{}", custom_public, clean_key);
    }
    let endpoint = cfg.endpoint.trim().trim_end_matches('/');
    let bucket = encode_rfc3986(cfg.bucket.trim_matches('/'), true);
    format!("{}/{}/{}", endpoint, bucket, clean_key)
}

pub fn get_s3_object(
    cfg: &S3ClientConfig,
    object_key: &str,
    head_only: bool,
) -> Result<Option<S3DownloadedObject>, String> {
    let endpoint = parse_endpoint(&cfg.endpoint)?;
    let canonical_uri = build_canonical_path(&endpoint.base_path, &cfg.bucket, Some(object_key));
    let epoch_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let query = BTreeMap::new();
    let method = if head_only { "HEAD" } else { "GET" };
    let (url, auth, amz_date, payload_hash) =
        build_signed_headers(cfg, method, &canonical_uri, &query, &[], epoch_secs)?;

    let agent = build_agent(cfg.timeout_secs);
    let req = if head_only {
        agent.head(&url)
    } else {
        agent.get(&url)
    }
    .set("Host", &endpoint.host)
    .set("x-amz-date", &amz_date)
    .set("x-amz-content-sha256", &payload_hash)
    .set("Authorization", &auth);

    match req.call() {
        Ok(resp) => {
            let content_type = resp
                .header("content-type")
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty());
            if head_only {
                return Ok(Some(S3DownloadedObject {
                    content_type,
                    bytes: Vec::new(),
                }));
            }
            let mut buf = Vec::new();
            resp.into_reader()
                .take(MAX_S3_GET_BYTES)
                .read_to_end(&mut buf)
                .map_err(|e| format!("Failed reading S3 GET body: {}", e))?;
            Ok(Some(S3DownloadedObject {
                content_type,
                bytes: buf,
            }))
        }
        Err(ureq::Error::Status(404, _)) => Ok(None),
        Err(ureq::Error::Status(code, resp)) => {
            let body = resp.into_string().unwrap_or_default();
            let detail = body.chars().take(240).collect::<String>();
            Err(format!("S3 {} failed HTTP {}: {}", method, code, detail))
        }
        Err(err) => Err(format!("S3 {} transport error: {}", method, err)),
    }
}

pub fn put_s3_object(
    cfg: &S3ClientConfig,
    object_key: &str,
    content_type: &str,
    bytes: &[u8],
) -> Result<String, String> {
    let endpoint = parse_endpoint(&cfg.endpoint)?;
    let canonical_uri = build_canonical_path(&endpoint.base_path, &cfg.bucket, Some(object_key));
    let epoch_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let query = BTreeMap::new();
    let (url, auth, amz_date, payload_hash) =
        build_signed_headers(cfg, "PUT", &canonical_uri, &query, bytes, epoch_secs)?;

    let agent = build_agent(cfg.timeout_secs);
    let req = agent
        .put(&url)
        .set("Host", &endpoint.host)
        .set("x-amz-date", &amz_date)
        .set("x-amz-content-sha256", &payload_hash)
        .set("Authorization", &auth)
        .set("Content-Type", content_type);

    match req.send_bytes(bytes) {
        Ok(_) => Ok(build_s3_public_url(cfg, object_key)),
        Err(ureq::Error::Status(code, resp)) => {
            let body = resp.into_string().unwrap_or_default();
            let detail = body.chars().take(240).collect::<String>();
            Err(format!("S3 PUT failed HTTP {}: {}", code, detail))
        }
        Err(err) => Err(format!("S3 PUT transport error: {}", err)),
    }
}

pub fn delete_s3_object(cfg: &S3ClientConfig, object_key: &str) -> Result<(), String> {
    let endpoint = parse_endpoint(&cfg.endpoint)?;
    let canonical_uri = build_canonical_path(&endpoint.base_path, &cfg.bucket, Some(object_key));
    let epoch_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let query = BTreeMap::new();
    let (url, auth, amz_date, payload_hash) =
        build_signed_headers(cfg, "DELETE", &canonical_uri, &query, &[], epoch_secs)?;

    let agent = build_agent(cfg.timeout_secs);
    let req = agent
        .delete(&url)
        .set("Host", &endpoint.host)
        .set("x-amz-date", &amz_date)
        .set("x-amz-content-sha256", &payload_hash)
        .set("Authorization", &auth);

    match req.call() {
        Ok(_) => Ok(()),
        Err(ureq::Error::Status(404, _)) => Ok(()),
        Err(ureq::Error::Status(code, resp)) => {
            let body = resp.into_string().unwrap_or_default();
            let detail = body.chars().take(240).collect::<String>();
            Err(format!("S3 DELETE failed HTTP {}: {}", code, detail))
        }
        Err(err) => Err(format!("S3 DELETE transport error: {}", err)),
    }
}

pub fn list_s3_objects(
    cfg: &S3ClientConfig,
    prefix: &str,
    limit: usize,
) -> Result<Vec<S3ListedObject>, String> {
    let endpoint = parse_endpoint(&cfg.endpoint)?;
    let canonical_uri = build_canonical_path(&endpoint.base_path, &cfg.bucket, None);
    let epoch_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let mut query = BTreeMap::new();
    query.insert("list-type", "2".to_string());
    query.insert("max-keys", limit.clamp(1, 500).to_string());
    let clean_prefix = prefix.trim().trim_start_matches('/').to_string();
    if !clean_prefix.is_empty() {
        query.insert("prefix", clean_prefix);
    }

    let (url, auth, amz_date, payload_hash) =
        build_signed_headers(cfg, "GET", &canonical_uri, &query, &[], epoch_secs)?;

    let agent = build_agent(cfg.timeout_secs);
    let req = agent
        .get(&url)
        .set("Host", &endpoint.host)
        .set("x-amz-date", &amz_date)
        .set("x-amz-content-sha256", &payload_hash)
        .set("Authorization", &auth);

    match req.call() {
        Ok(resp) => {
            let xml = resp.into_string().unwrap_or_default();
            Ok(parse_list_objects_xml(&xml))
        }
        Err(ureq::Error::Status(code, resp)) => {
            let body = resp.into_string().unwrap_or_default();
            let detail = body.chars().take(240).collect::<String>();
            Err(format!("S3 LIST failed HTTP {}: {}", code, detail))
        }
        Err(err) => Err(format!("S3 LIST transport error: {}", err)),
    }
}

fn extract_xml_tag(block: &str, tag: &str) -> Option<String> {
    let open = format!("<{}>", tag);
    let close = format!("</{}>", tag);
    let start = block.find(&open)? + open.len();
    let rest = &block[start..];
    let end = rest.find(&close)?;
    Some(
        rest[..end]
            .replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", "\"")
            .replace("&apos;", "'"),
    )
}

pub fn parse_list_objects_xml(xml: &str) -> Vec<S3ListedObject> {
    let mut items = Vec::new();
    let mut cursor = xml;
    while let Some(start) = cursor.find("<Contents>") {
        let after_open = &cursor[start + "<Contents>".len()..];
        let Some(end) = after_open.find("</Contents>") else {
            break;
        };
        let block = &after_open[..end];
        if let Some(key) = extract_xml_tag(block, "Key") {
            let last_modified = extract_xml_tag(block, "LastModified");
            let size = extract_xml_tag(block, "Size").and_then(|v| v.trim().parse::<u64>().ok());
            items.push(S3ListedObject {
                key,
                last_modified,
                size,
            });
        }
        cursor = &after_open[end + "</Contents>".len()..];
    }
    items
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unix_timestamp_formats_utc_correctly() {
        let (date_stamp, amz_date) = unix_secs_to_amz_datetime(1_700_000_000);
        assert_eq!(date_stamp, "20231114");
        assert_eq!(amz_date, "20231114T221320Z");
    }

    #[test]
    fn sigv4_signature_is_deterministic() {
        let cfg = S3ClientConfig {
            endpoint: "https://example.r2.cloudflarestorage.com".to_string(),
            region: "auto".to_string(),
            bucket: "chrono-media".to_string(),
            access_key_id: "AKIAEXAMPLE".to_string(),
            secret_access_key: "secret-example".to_string(),
            public_url: "https://img.example.com".to_string(),
            timeout_secs: 15,
        };
        let query = BTreeMap::new();
        let (url, auth, amz_date, payload_hash) = build_signed_headers(
            &cfg,
            "PUT",
            "/chrono-media/workspaces/ws-1/cover.webp",
            &query,
            b"webp-bytes",
            1_700_000_000,
        )
        .expect("signed headers");

        assert_eq!(
            url,
            "https://example.r2.cloudflarestorage.com/chrono-media/workspaces/ws-1/cover.webp"
        );
        assert_eq!(amz_date, "20231114T221320Z");
        assert!(auth.starts_with(
            "AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE/20231114/auto/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature="
        ));
        assert_eq!(payload_hash.len(), 64);
    }

    #[test]
    fn parse_list_objects_extracts_keys() {
        let xml = r#"<?xml version="1.0" encoding="UTF-8"?>
        <ListBucketResult>
          <Contents><Key>covers/a.webp</Key><LastModified>2026-01-01T10:00:00.000Z</LastModified><Size>1234</Size></Contents>
          <Contents><Key>icons/b.webp</Key><LastModified>2026-01-02T11:00:00.000Z</LastModified><Size>512</Size></Contents>
        </ListBucketResult>"#;
        let out = parse_list_objects_xml(xml);
        assert_eq!(out.len(), 2);
        assert_eq!(out[0].key, "covers/a.webp");
        assert_eq!(out[0].size, Some(1234));
        assert_eq!(out[1].key, "icons/b.webp");
    }
}
