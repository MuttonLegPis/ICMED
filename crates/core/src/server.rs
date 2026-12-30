//! The Worker as the PC sees it: `POST /auth/login`, `POST /sync/push` and `GET /sync/pull`.

use std::{fmt, net::IpAddr, time::Duration};

use reqwest::{
    Url,
    blocking::{Client, RequestBuilder},
    redirect::Policy,
};
use serde::{Deserialize, de::DeserializeOwned};
use serde_json::{Value, json};

use crate::{
    CoreError,
    model::{Change, PullPage, PushResult},
};

const LOGIN_TIMEOUT: Duration = Duration::from_secs(5);
const SYNC_TIMEOUT: Duration = Duration::from_secs(30);
const CHECK_TIMEOUT: Duration = Duration::from_secs(3);
// What Windows itself asks to see whether it is online, so the PC contacts nobody new, and it
// still answers when the sync server's host is down. Plain http on purpose: nothing is sent, the
// answer only picks a word on screen, and a wrong PC clock cannot break it.
const CHECK_URL: &str = "http://www.msftconnecttest.com/connecttest.txt";

/// A password or token. Debug prints nothing of it.
#[derive(Clone, Deserialize)]
pub struct Secret(String);

impl Secret {
    pub fn new(value: impl Into<String>) -> Self {
        Self(value.into())
    }

    pub fn expose(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for Secret {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("Secret(..)")
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct LoginOk {
    pub token: Secret,
    pub expires_at: String,
    pub server_time: String,
    pub user: ServerUser,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ServerUser {
    pub id: String,
    pub username: String,
    pub clinic_id: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum ServerError {
    #[error("the server refused the ID or password")]
    InvalidCredentials,
    #[error("the server refused the token")]
    Unauthorized,
    #[error("the server locked the account for a while")]
    LockedOut,
    #[error("the server cannot be reached")]
    Unreachable,
    #[error("the server gave an unusable answer")]
    Failed,
    #[error("the server refused the records")]
    Refused,
}

/// Blocking calls: never make them, or create the client, on an async runtime thread.
pub trait ServerApi: Send + Sync {
    fn login(&self, username: &str, password: &str) -> Result<LoginOk, ServerError>;
    fn pull(&self, token: &str, since: i64) -> Result<PullPage, ServerError>;
    fn push(&self, token: &str, changes: &[Change]) -> Result<PushResult, ServerError>;
    /// Whether anything but the sync server answers. Sends nothing but the request itself.
    fn internet_works(&self) -> bool;
}

pub struct HttpServerApi {
    client: Client,
    base_url: String,
    check_url: String,
}

impl HttpServerApi {
    /// Only https, except a loopback address in development.
    pub fn new(base_url: &str) -> Result<Self, CoreError> {
        let url = Url::parse(base_url).map_err(|_| CoreError::InvalidServerUrl)?;
        let loopback = url.host_str().is_some_and(|host| {
            let ip = host.trim_matches(['[', ']']).parse::<IpAddr>();
            host == "localhost" || ip.is_ok_and(|ip| ip.is_loopback())
        });
        if !(url.scheme() == "https" || url.scheme() == "http" && loopback) {
            return Err(CoreError::InvalidServerUrl);
        }
        let mut builder = Client::builder().redirect(Policy::none());
        // A proxy from the environment must not see a plain-http development request.
        if loopback {
            builder = builder.no_proxy();
        }
        Ok(Self {
            client: builder.build().map_err(|_| CoreError::Internal)?,
            base_url: base_url.trim_end_matches('/').to_owned(),
            check_url: CHECK_URL.into(),
        })
    }
}

impl ServerApi for HttpServerApi {
    fn login(&self, username: &str, password: &str) -> Result<LoginOk, ServerError> {
        let request = self
            .client
            .post(format!("{}/auth/login", self.base_url))
            .timeout(LOGIN_TIMEOUT)
            .json(&json!({"username": username, "password": password}));
        let (status, body) = send(request)?;
        // The body must be the Worker's own, so a proxy page on clinic Wi-Fi can never
        // invalidate a password or report a lockout.
        match status {
            200 => parse(&body),
            401 if is_error(&body, "invalid_credentials") => Err(ServerError::InvalidCredentials),
            429 if is_error(&body, "locked") => Err(ServerError::LockedOut),
            _ => Err(ServerError::Failed),
        }
    }

    fn pull(&self, token: &str, since: i64) -> Result<PullPage, ServerError> {
        let request = self
            .client
            .get(format!("{}/sync/pull?since={since}", self.base_url))
            .bearer_auth(token)
            .timeout(SYNC_TIMEOUT);
        let (status, body) = send(request)?;
        match status {
            200 => parse(&body),
            401 => Err(ServerError::Unauthorized),
            _ => Err(ServerError::Failed),
        }
    }

    fn push(&self, token: &str, changes: &[Change]) -> Result<PushResult, ServerError> {
        let request = self
            .client
            .post(format!("{}/sync/push", self.base_url))
            .bearer_auth(token)
            .timeout(SYNC_TIMEOUT)
            .json(&json!({"changes": changes}));
        let (status, body) = send(request)?;
        // Only the Worker's own body, so that a proxy page can never blame a record.
        match status {
            200 => parse(&body),
            401 => Err(ServerError::Unauthorized),
            400 if is_error(&body, "invalid_request") => Err(ServerError::Refused),
            409 if is_error(&body, "constraint_violation") => Err(ServerError::Refused),
            413 if is_error(&body, "too_large") => Err(ServerError::Refused),
            _ => Err(ServerError::Failed),
        }
    }

    fn internet_works(&self) -> bool {
        let request = self.client.get(&self.check_url).timeout(CHECK_TIMEOUT);
        // The text, so that a Wi-Fi sign-in page is not taken for the internet.
        send(request).is_ok_and(|(status, body)| status == 200 && body == b"Microsoft Connect Test")
    }
}

/// Only an HTTP answer can be a server fault: whatever stops one from arriving is `Unreachable`.
fn send(request: RequestBuilder) -> Result<(u16, Vec<u8>), ServerError> {
    let transport = |_| ServerError::Unreachable;
    let response = request.send().map_err(transport)?;
    let status = response.status().as_u16();
    Ok((status, response.bytes().map_err(transport)?.to_vec()))
}

fn parse<T: DeserializeOwned>(body: &[u8]) -> Result<T, ServerError> {
    serde_json::from_slice(body).map_err(|_| ServerError::Failed)
}

fn is_error(body: &[u8], code: &str) -> bool {
    serde_json::from_slice::<Value>(body).is_ok_and(|body| body["error"] == code)
}

#[cfg(test)]
mod tests {
    use std::{
        io::{Read, Write},
        net::{TcpListener, TcpStream},
        sync::mpsc,
        thread,
        time::Instant,
    };

    use super::*;

    const LOGIN_BODY: &str = r#"{"token":"secret-token-123","expires_at":"2026-12-28T18:00:00.000Z",
        "server_time":"2026-12-28T06:00:00.000Z","user":{"id":"u1","username":"vasna",
        "clinic_id":"vasna","updated_at":"2026-12-27T10:00:00.000Z"}}"#;

    fn read_request(stream: &mut TcpStream) -> String {
        let mut request = Vec::new();
        let mut chunk = [0u8; 1024];
        loop {
            let read = stream.read(&mut chunk).unwrap();
            request.extend_from_slice(&chunk[..read]);
            let text = String::from_utf8_lossy(&request);
            if let Some((head, body)) = text.split_once("\r\n\r\n") {
                let length = head
                    .lines()
                    .filter_map(|line| line.split_once(':'))
                    .find(|(name, _)| name.eq_ignore_ascii_case("content-length"))
                    .map_or(0, |(_, value)| value.trim().parse().unwrap());
                if body.len() >= length || read == 0 {
                    return text.into_owned();
                }
            }
        }
    }

    /// Answers one request, or never answers if there is no response.
    fn stub(response: Option<String>) -> (HttpServerApi, mpsc::Receiver<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}", listener.local_addr().unwrap());
        let (send, received) = mpsc::channel();
        thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let request = read_request(&mut stream);
            let _ = send.send(request);
            match response {
                Some(response) => stream.write_all(response.as_bytes()).unwrap(),
                None => thread::sleep(Duration::from_secs(60)),
            }
        });
        (HttpServerApi::new(&url).unwrap(), received)
    }

    fn answer(status: &str, body: &str) -> (HttpServerApi, mpsc::Receiver<String>) {
        stub(Some(format!(
            "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        )))
    }

    /// The internet check pointed at the stub.
    fn check_at(response: Option<String>) -> (HttpServerApi, mpsc::Receiver<String>) {
        let (mut api, received) = stub(response);
        api.check_url = format!("{}/connecttest.txt", api.base_url);
        (api, received)
    }

    fn reply(status: &str, body: &str) -> Option<String> {
        Some(format!(
            "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        ))
    }

    fn login_error(status: &str, body: &str) -> Option<ServerError> {
        answer(status, body).0.login("vasna", "pw").err()
    }

    #[test]
    fn a_200_login_parses_and_sends_the_credentials() {
        let (api, received) = answer("200 OK", LOGIN_BODY);
        let login = api.login("vasna", "pass word").unwrap();
        assert_eq!(login.token.expose(), "secret-token-123");
        assert_eq!(login.user.clinic_id, "vasna");
        let request = received.recv().unwrap();
        assert!(
            request.starts_with("POST /auth/login HTTP/1.1"),
            "{request}"
        );
        let body = request.split_once("\r\n\r\n").unwrap().1;
        let body: Value = serde_json::from_str(body).unwrap();
        assert_eq!(body, json!({"username": "vasna", "password": "pass word"}));
    }

    #[test]
    fn a_200_pull_parses_and_sends_the_cursor_and_token() {
        let page = r#"{"changes":[],"cursor":9,"has_more":false,"server_time":"t"}"#;
        let (api, received) = answer("200 OK", page);
        assert_eq!(api.pull("tok", 7).unwrap().cursor, 9);
        let request = received.recv().unwrap().to_lowercase();
        assert!(
            request.starts_with("get /sync/pull?since=7 http/1.1"),
            "{request}"
        );
        assert!(
            request.contains("authorization: bearer tok\r\n"),
            "{request}"
        );
    }

    fn visit_change() -> Change {
        let row = json!({"table": "visits", "seq": 5, "row": {"id": "v", "clinic_id": "vasna",
            "updated_at": "2026-12-27T10:00:00.000Z", "deleted_at": null, "trash_group_id": null,
            "case_file_id": "c", "visit_date": "2026-12-27T10:00:00.000Z", "complain": "a",
            "treatment": null, "footnote": null}});
        serde_json::from_value(row).unwrap()
    }

    #[test]
    fn a_push_sends_the_workers_columns_and_the_token() {
        let common = "id clinic_id updated_at deleted_at trash_group_id";
        // worker/src/schema.ts, which refuses any other or missing field.
        let tables = [
            (
                "patients",
                "patient_code full_name phone age age_recorded_on gender address",
            ),
            ("case_files", "patient_id opened_date"),
            (
                "visits",
                "case_file_id visit_date complain treatment footnote",
            ),
        ];
        let changes: Vec<Change> = tables
            .iter()
            .map(|(table, own)| {
                let mut row = serde_json::Map::new();
                for name in common.split(' ').chain(own.split(' ')) {
                    row.insert(
                        name.into(),
                        if name == "age" {
                            Value::Null
                        } else {
                            "x".into()
                        },
                    );
                }
                serde_json::from_value(json!({"table": table, "seq": 3, "row": row})).unwrap()
            })
            .collect();
        let (api, received) = answer("200 OK", r#"{"accepted":[],"rejected":[]}"#);
        api.push("tok", &changes).unwrap();
        let request = received.recv().unwrap();
        assert!(request.starts_with("POST /sync/push HTTP/1.1"), "{request}");
        assert!(
            request
                .to_lowercase()
                .contains("authorization: bearer tok\r\n"),
            "{request}"
        );
        let body = request.split_once("\r\n\r\n").unwrap().1;
        let body: Value = serde_json::from_str(body).unwrap();
        assert_eq!(body.as_object().unwrap().len(), 1, "{body}");
        let sent = body["changes"].as_array().unwrap();
        assert_eq!(sent.len(), 3);
        for (change, (table, own)) in sent.iter().zip(tables) {
            assert_eq!(change["table"], table);
            assert_eq!(change.as_object().unwrap().len(), 2, "{change}");
            let mut names: Vec<&str> = change["row"]
                .as_object()
                .unwrap()
                .keys()
                .map(String::as_str)
                .collect();
            let mut wanted: Vec<&str> = common.split(' ').chain(own.split(' ')).collect();
            names.sort_unstable();
            wanted.sort_unstable();
            assert_eq!(names, wanted, "{table}");
        }
    }

    #[test]
    fn a_push_answer_names_what_was_accepted_and_gives_back_what_was_not() {
        let row = serde_json::to_value(visit_change()).unwrap()["row"].clone();
        let body = json!({"accepted": [{"table": "patients", "id": "p"}],
            "rejected": [{"table": "visits", "id": "v", "row": row}], "server_time": "t"});
        let (api, _received) = answer("200 OK", &body.to_string());
        let result = api.push("tok", &[visit_change()]).unwrap();
        assert_eq!(result.accepted.len(), 1);
        assert_eq!(result.accepted[0].table, "patients");
        assert_eq!(result.accepted[0].id, "p");
        assert!(matches!(
            result.rejected.as_slice(),
            [Change::Visits { row, .. }] if row.id == "v"
        ));
    }

    #[test]
    fn a_push_answered_with_401_or_500_keeps_its_meaning() {
        for (status, expected) in [
            ("401 Unauthorized", ServerError::Unauthorized),
            ("500 Internal Server Error", ServerError::Failed),
        ] {
            let (api, _received) = answer(status, r#"{"error":"x"}"#);
            assert_eq!(api.push("tok", &[]).err(), Some(expected), "{status}");
        }
    }

    #[test]
    fn only_the_workers_own_refusal_of_a_push_is_refused() {
        for (status, code) in [
            ("400 Bad Request", "invalid_request"),
            ("409 Conflict", "constraint_violation"),
            ("413 Payload Too Large", "too_large"),
        ] {
            let workers = json!({"error": code}).to_string();
            for (body, expected) in [
                (workers.as_str(), ServerError::Refused),
                (
                    "<html>Please sign in to the Wi-Fi</html>",
                    ServerError::Failed,
                ),
                (r#"{"error":"x"}"#, ServerError::Failed),
                ("", ServerError::Failed),
            ] {
                let (api, _received) = answer(status, body);
                assert_eq!(
                    api.push("tok", &[]).err(),
                    Some(expected),
                    "{status} {body}"
                );
            }
        }
    }

    #[test]
    fn only_the_workers_own_401_means_a_wrong_password() {
        let workers = login_error("401 Unauthorized", r#"{"error":"invalid_credentials"}"#);
        assert_eq!(workers, Some(ServerError::InvalidCredentials));
        for body in [
            "<html>Please sign in to the Wi-Fi</html>",
            r#"{"error":"unauthorized"}"#,
            "",
        ] {
            let other = login_error("401 Unauthorized", body);
            assert_eq!(other, Some(ServerError::Failed), "{body}");
        }
    }

    #[test]
    fn only_the_workers_own_429_is_a_lockout() {
        let locked = r#"{"error":"locked","retry_after_seconds":900}"#;
        let workers = login_error("429 Too Many Requests", locked);
        assert_eq!(workers, Some(ServerError::LockedOut));
        let other = login_error("429 Too Many Requests", "rate limited");
        assert_eq!(other, Some(ServerError::Failed));
    }

    #[test]
    fn server_faults_redirects_and_unexpected_answers_are_failures() {
        for (status, body) in [
            ("500 Internal Server Error", r#"{"error":"server_error"}"#),
            ("503 Service Unavailable", ""),
            ("302 Found\r\nLocation: http://127.0.0.1:9/", ""),
            ("200 OK", "<html>welcome</html>"),
            ("200 OK", r#"{"token":"t"}"#),
        ] {
            assert_eq!(
                login_error(status, body),
                Some(ServerError::Failed),
                "{status}"
            );
        }
    }

    #[test]
    fn a_pull_answered_with_401_is_unauthorized() {
        let (api, _received) = answer("401 Unauthorized", r#"{"error":"unauthorized"}"#);
        assert_eq!(api.pull("old", 0).err(), Some(ServerError::Unauthorized));
    }

    #[test]
    fn a_closed_port_and_a_silent_server_are_unreachable() {
        let closed = TcpListener::bind("127.0.0.1:0")
            .unwrap()
            .local_addr()
            .unwrap();
        let closed = HttpServerApi::new(&format!("http://{closed}")).unwrap();
        let silent = stub(None).0;
        for api in [closed, silent] {
            let started = Instant::now();
            assert_eq!(
                api.login("vasna", "pw").err(),
                Some(ServerError::Unreachable)
            );
            assert!(
                started.elapsed() < Duration::from_secs(8),
                "{:?}",
                started.elapsed()
            );
        }
    }

    #[test]
    fn a_connection_that_breaks_is_unreachable() {
        // Closed with no answer, and closed in the middle of one.
        for answer in [
            "",
            "HTTP/1.1 200 OK\r\nContent-Length: 100\r\n\r\n{\"changes\"",
        ] {
            let (api, _received) = stub(Some(answer.into()));
            assert_eq!(
                api.pull("tok", 0).err(),
                Some(ServerError::Unreachable),
                "{answer:?}"
            );
        }
    }

    #[test]
    fn only_the_exact_text_with_a_200_means_the_internet_works() {
        let text = "Microsoft Connect Test";
        let (api, received) = check_at(reply("200 OK", text));
        assert!(api.internet_works());
        let request = received.recv().unwrap().to_lowercase();
        assert!(
            request.starts_with("get /connecttest.txt http/1.1\r\n"),
            "{request}"
        );
        for absent in ["authorization", "cookie", "?", "content-length"] {
            assert!(!request.contains(absent), "{absent}: {request}");
        }
        assert!(request.ends_with("\r\n\r\n"), "{request}");

        let redirect = "302 Found\r\nLocation: http://127.0.0.1:9/";
        for (status, body) in [
            ("200 OK", "<html>Please sign in to the Wi-Fi</html>"),
            (redirect, text),
            ("500 Internal Server Error", text),
        ] {
            let (api, _received) = check_at(reply(status, body));
            assert!(!api.internet_works(), "{status} {body}");
        }
    }

    #[test]
    fn a_closed_port_and_a_silent_check_server_mean_no_internet() {
        let closed = TcpListener::bind("127.0.0.1:0")
            .unwrap()
            .local_addr()
            .unwrap();
        let mut refused = HttpServerApi::new(&format!("http://{closed}")).unwrap();
        refused.check_url = format!("http://{closed}/connecttest.txt");
        for api in [refused, check_at(None).0] {
            let started = Instant::now();
            assert!(!api.internet_works());
            assert!(
                started.elapsed() < Duration::from_secs(5),
                "{:?}",
                started.elapsed()
            );
        }
    }

    #[test]
    fn the_app_asks_the_address_windows_asks() {
        let api = HttpServerApi::new("https://icmed-api.example.workers.dev").unwrap();
        assert_eq!(
            api.check_url,
            "http://www.msftconnecttest.com/connecttest.txt"
        );
    }

    #[test]
    fn plain_http_is_refused_unless_it_is_loopback() {
        for url in [
            "http://example.com",
            "http://192.168.1.5:8787",
            "http://localhost.example.com",
            "ftp://127.0.0.1",
            "example.com",
        ] {
            let code = HttpServerApi::new(url).err().map(|e| e.code());
            assert_eq!(code, Some("invalid_server_url"), "{url}");
        }
        for url in [
            "https://icmed-api.example.workers.dev",
            "http://localhost:8787",
            "http://127.0.0.1:8787/",
            "http://[::1]:8787",
        ] {
            assert!(HttpServerApi::new(url).is_ok(), "{url}");
        }
    }

    #[test]
    fn debug_output_never_shows_the_token() {
        let login: LoginOk = serde_json::from_str(LOGIN_BODY).unwrap();
        let text = format!("{login:?}");
        assert!(text.contains("vasna"), "{text}");
        assert!(!text.contains("secret-token-123"), "{text}");
    }
}
