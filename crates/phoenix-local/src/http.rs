//! Just enough HTTP/1.1 to talk to a model server on this computer.
//!
//! It connects to 127.0.0.1 and to nothing else: a caller names a port,
//! never an address. No proxy setting is read, no redirect is followed and
//! nothing a server claims about a size is believed before it arrives.

use std::net::Ipv4Addr;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;

const HEAD_LIMIT: usize = 16 * 1024;
const HEADER_COUNT: usize = 64;
const READ_SIZE: usize = 8 * 1024;
/// More than the line with a chunk's size ever needs.
const CHUNK_LINE_LIMIT: usize = 64;
const CHUNK_END: &[u8] = b"\r\n";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum HttpError {
    /// Nothing listens at the port.
    Unreachable,
    /// The connection ended before the answer did.
    Cut,
    /// Not an answer this client can read.
    Malformed,
    TooLarge,
}

pub(crate) struct Response {
    pub status: u16,
    stream: TcpStream,
    /// Read from the connection and not handed out yet.
    buffer: Vec<u8>,
    body: Body,
}

/// How much of the body is still to come.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Body {
    Length(u64),
    ChunkStart,
    Chunk(u64),
    ChunkEnd,
    UntilClose,
    Ended,
}

pub(crate) async fn get(port: u16, path: &str) -> Result<Response, HttpError> {
    let head = format!("GET {path} HTTP/1.1\r\n{}\r\n", shared_headers(port));
    exchange(port, head.as_bytes()).await
}

pub(crate) async fn post_json(port: u16, path: &str, json: &str) -> Result<Response, HttpError> {
    let request = format!(
        "POST {path} HTTP/1.1\r\n{}Content-Type: application/json\r\nContent-Length: {}\r\n\r\n{json}",
        shared_headers(port),
        json.len(),
    );
    exchange(port, request.as_bytes()).await
}

fn shared_headers(port: u16) -> String {
    format!(
        "Host: {}:{port}\r\nConnection: close\r\n",
        Ipv4Addr::LOCALHOST
    )
}

async fn exchange(port: u16, request: &[u8]) -> Result<Response, HttpError> {
    let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, port))
        .await
        .map_err(|_| HttpError::Unreachable)?;
    stream
        .write_all(request)
        .await
        .map_err(|_| HttpError::Cut)?;
    let mut buffer = Vec::new();
    loop {
        if let Some((status, body, used)) = read_head(&buffer)? {
            buffer.drain(..used);
            // An interim answer only announces the real one.
            if (100..200).contains(&status) {
                continue;
            }
            return Ok(Response {
                status,
                stream,
                buffer,
                body,
            });
        }
        if buffer.len() > HEAD_LIMIT {
            return Err(HttpError::TooLarge);
        }
        if fill(&mut stream, &mut buffer).await? == 0 {
            return Err(HttpError::Cut);
        }
    }
}

/// The status, how the body is framed and the length of the head; `None`
/// while the head is not complete.
fn read_head(buffer: &[u8]) -> Result<Option<(u16, Body, usize)>, HttpError> {
    let mut headers = [httparse::EMPTY_HEADER; HEADER_COUNT];
    let mut response = httparse::Response::new(&mut headers);
    let parsed = response.parse(buffer).map_err(|_| HttpError::Malformed)?;
    let httparse::Status::Complete(used) = parsed else {
        return Ok(None);
    };
    let status = response.code.ok_or(HttpError::Malformed)?;
    Ok(Some((status, framing(response.headers)?, used)))
}

fn framing(headers: &[httparse::Header<'_>]) -> Result<Body, HttpError> {
    let value = |name: &str| {
        headers
            .iter()
            .find(|header| header.name.eq_ignore_ascii_case(name))
            .map(|header| std::str::from_utf8(header.value).map(str::trim))
            .transpose()
            .map_err(|_| HttpError::Malformed)
    };
    if value("content-encoding")?.is_some_and(|coding| !coding.eq_ignore_ascii_case("identity")) {
        return Err(HttpError::Malformed);
    }
    if let Some(coding) = value("transfer-encoding")? {
        return if coding.eq_ignore_ascii_case("chunked") {
            Ok(Body::ChunkStart)
        } else {
            Err(HttpError::Malformed)
        };
    }
    match value("content-length")? {
        Some(length) => length
            .parse()
            .map(Body::Length)
            .map_err(|_| HttpError::Malformed),
        None => Ok(Body::UntilClose),
    }
}

async fn fill(stream: &mut TcpStream, buffer: &mut Vec<u8>) -> Result<usize, HttpError> {
    let mut read = [0; READ_SIZE];
    let count = stream.read(&mut read).await.map_err(|_| HttpError::Cut)?;
    buffer.extend_from_slice(&read[..count]);
    Ok(count)
}

impl Response {
    /// The next piece of the body as it arrives; `None` at its proper end.
    pub async fn piece(&mut self) -> Result<Option<Vec<u8>>, HttpError> {
        loop {
            match self.body {
                Body::Ended | Body::Length(0) => return Ok(None),
                Body::Length(left) => {
                    let piece = self.up_to(left).await?;
                    self.body = Body::Length(left - piece.len() as u64);
                    return Ok(Some(piece));
                }
                Body::Chunk(0) => self.body = Body::ChunkEnd,
                Body::Chunk(left) => {
                    let piece = self.up_to(left).await?;
                    self.body = Body::Chunk(left - piece.len() as u64);
                    return Ok(Some(piece));
                }
                Body::ChunkEnd => {
                    while self.buffer.len() < CHUNK_END.len() {
                        self.more().await?;
                    }
                    if !self.buffer.starts_with(CHUNK_END) {
                        return Err(HttpError::Malformed);
                    }
                    self.buffer.drain(..CHUNK_END.len());
                    self.body = Body::ChunkStart;
                }
                Body::ChunkStart => match httparse::parse_chunk_size(&self.buffer) {
                    // What may follow the last chunk says nothing we use.
                    Ok(httparse::Status::Complete((_, 0))) => self.body = Body::Ended,
                    Ok(httparse::Status::Complete((used, size))) => {
                        self.buffer.drain(..used);
                        self.body = Body::Chunk(size);
                    }
                    Ok(httparse::Status::Partial) if self.buffer.len() <= CHUNK_LINE_LIMIT => {
                        self.more().await?;
                    }
                    _ => return Err(HttpError::Malformed),
                },
                Body::UntilClose => {
                    if self.buffer.is_empty()
                        && fill(&mut self.stream, &mut self.buffer).await? == 0
                    {
                        self.body = Body::Ended;
                        return Ok(None);
                    }
                    return Ok(Some(std::mem::take(&mut self.buffer)));
                }
            }
        }
    }

    /// The whole body, refused as soon as it is longer than `limit` bytes.
    pub async fn whole(mut self, limit: usize) -> Result<Vec<u8>, HttpError> {
        let mut whole = Vec::new();
        while let Some(piece) = self.piece().await? {
            if whole.len() + piece.len() > limit {
                return Err(HttpError::TooLarge);
            }
            whole.extend_from_slice(&piece);
        }
        Ok(whole)
    }

    /// At least one byte that has arrived, and at most `left`.
    async fn up_to(&mut self, left: u64) -> Result<Vec<u8>, HttpError> {
        if self.buffer.is_empty() {
            self.more().await?;
        }
        let count = usize::try_from(left)
            .unwrap_or(usize::MAX)
            .min(self.buffer.len());
        Ok(self.buffer.drain(..count).collect())
    }

    async fn more(&mut self) -> Result<(), HttpError> {
        match fill(&mut self.stream, &mut self.buffer).await? {
            0 => Err(HttpError::Cut),
            _ => Ok(()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use phoenix_testkit::ModelServer;

    const LIMIT: usize = 1024;

    async fn body_of(answer: &[&str]) -> Result<Vec<u8>, HttpError> {
        let server = ModelServer::sending(answer);
        get(server.port, "/").await?.whole(LIMIT).await
    }

    #[tokio::test]
    async fn body_is_read_however_its_chunks_are_cut_on_the_way() {
        let body = body_of(&[
            "HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n4\r\nmer",
            "h\r",
            "\n",
            "3;x=1\r\naba\r\n0",
            "\r\n\r\n",
        ])
        .await;

        assert_eq!(body, Ok(b"merhaba".to_vec()));
    }

    #[tokio::test]
    async fn body_ends_where_its_length_says() {
        let body = body_of(&["HTTP/1.1 200 OK\r\ncontent-length: 3\r\n\r\nab", "cdef"]).await;
        assert_eq!(body, Ok(b"abc".to_vec()));
    }

    #[tokio::test]
    async fn body_without_a_length_ends_with_the_connection() {
        let body = body_of(&["HTTP/1.1 200 OK\r\n\r\nab", "cd"]).await;
        assert_eq!(body, Ok(b"abcd".to_vec()));
    }

    #[tokio::test]
    async fn connection_that_ends_too_early_is_told_apart_from_the_end() {
        for answer in [
            &["HTTP/1.1 200 OK\r\nContent-Length: 10\r\n\r\nabc"][..],
            &["HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n5\r\nab"],
            &["HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n2\r\nab\r\n"],
            &["HTTP/1.1 200 OK\r\nContent-"],
        ] {
            let server = ModelServer::sending(answer);
            let read = async { get(server.port, "/").await?.whole(LIMIT).await };
            assert_eq!(read.await, Err(HttpError::Cut), "{answer:?}");
        }
    }

    #[tokio::test]
    async fn answer_that_is_not_plain_http_is_refused() {
        for answer in [
            &["220 mail ready\r\n\r\n"][..],
            &["HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\nzz\r\nab"],
            &["HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n2\r\nabcd"],
            &["HTTP/1.1 200 OK\r\nTransfer-Encoding: gzip\r\n\r\nab"],
            &["HTTP/1.1 200 OK\r\nContent-Encoding: gzip\r\n\r\nab"],
            &["HTTP/1.1 200 OK\r\nContent-Length: -1\r\n\r\nab"],
        ] {
            let server = ModelServer::sending(answer);
            let read = async { get(server.port, "/").await?.whole(LIMIT).await };
            assert_eq!(read.await, Err(HttpError::Malformed), "{answer:?}");
        }
    }

    #[tokio::test]
    async fn long_body_and_long_head_are_not_read_to_their_end() {
        let long = "a".repeat(LIMIT + 1);
        let body = body_of(&["HTTP/1.1 200 OK\r\n\r\n", &long]).await;
        let filler = format!("X-A: {}\r\n", "b".repeat(HEAD_LIMIT));
        let head = body_of(&["HTTP/1.1 200 OK\r\n", &filler, &filler]).await;

        assert_eq!(body, Err(HttpError::TooLarge));
        assert_eq!(head, Err(HttpError::TooLarge));
    }

    #[tokio::test]
    async fn interim_answer_is_passed_over() {
        let body = body_of(&[
            "HTTP/1.1 100 Continue\r\n\r\nHTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nab",
        ])
        .await;
        assert_eq!(body, Ok(b"ab".to_vec()));
    }

    #[tokio::test]
    async fn request_names_only_this_computer_and_carries_its_body() {
        let server = ModelServer::sending(&["HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n"]);

        post_json(server.port, "/v1/x", r#"{"a":"ığ"}"#)
            .await
            .expect("the server answers");

        let request = server.requests().remove(0);
        assert!(request.starts_with("POST /v1/x HTTP/1.1\r\n"), "{request}");
        assert!(request.contains(&format!("Host: 127.0.0.1:{}\r\n", server.port)));
        assert!(request.contains("Content-Length: 12\r\n"), "{request}");
        assert!(request.ends_with("\r\n\r\n{\"a\":\"ığ\"}"), "{request}");
    }
}
