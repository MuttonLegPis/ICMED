//! The Worker as the PC sees it: `POST /auth/login` and `GET /sync/pull`.

use std::{fmt, net::IpAddr, time::Duration};

use reqwest::{
    Url,
    blocking::{Client, RequestBuilder},
    redirect::Policy,
};
use serde::{Deserialize, de::DeserializeOwned};

use crate::{CoreError, model::PullPage};

const LOGIN_TIMEOUT: Duration = Duration::from_secs(5);
const PULL_TIMEOUT: Duration = Duration::from_secs(30);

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
}

/// Blocking calls: never make them, or create the client, on an async runtime thread.
pub trait ServerApi: Send + Sync {
    fn login(&self, username: &str, password: &str) -> Result<LoginOk, ServerError>;
    fn pull(&self, token: &str, since: i64) -> Result<PullPage, ServerError>;
}

pub struct HttpServerApi {
    client: Client,
    base_url: String,
}

impl HttpServerApi {
    /// Only https, except a loopback address in development.
    pub fn new(base_url: &str) -> Result<Self, CoreError> {
        Ok(Self {
            client: Client::new(),
            base_url: base_url.to_owned(),
        })
    }
}

impl ServerApi for HttpServerApi {
    fn login(&self, _username: &str, _password: &str) -> Result<LoginOk, ServerError> {
        Err(ServerError::Failed)
    }

    fn pull(&self, _token: &str, _since: i64) -> Result<PullPage, ServerError> {
        Err(ServerError::Failed)
    }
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

    use serde_json::{Value, json};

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
        assert!(request.starts_with("POST /auth/login HTTP/1.1"), "{request}");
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
        assert!(request.starts_with("get /sync/pull?since=7 http/1.1"), "{request}");
        assert!(request.contains("authorization: bearer tok\r\n"), "{request}");
    }

    #[test]
    fn only_the_workers_own_401_means_a_wrong_password() {
        let workers = login_error("401 Unauthorized", r#"{"error":"invalid_credentials"}"#);
        assert_eq!(workers, Some(ServerError::InvalidCredentials));
        for body in ["<html>Please sign in to the Wi-Fi</html>", r#"{"error":"unauthorized"}"#, ""] {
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
            assert_eq!(login_error(status, body), Some(ServerError::Failed), "{status}");
        }
    }

    #[test]
    fn a_pull_answered_with_401_is_unauthorized() {
        let (api, _received) = answer("401 Unauthorized", r#"{"error":"unauthorized"}"#);
        assert_eq!(api.pull("old", 0).err(), Some(ServerError::Unauthorized));
    }

    #[test]
    fn a_closed_port_and_a_silent_server_are_unreachable() {
        let closed = TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap();
        let closed = HttpServerApi::new(&format!("http://{closed}")).unwrap();
        let silent = stub(None).0;
        for api in [closed, silent] {
            let started = Instant::now();
            assert_eq!(api.login("vasna", "pw").err(), Some(ServerError::Unreachable));
            assert!(started.elapsed() < Duration::from_secs(8), "{:?}", started.elapsed());
        }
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
