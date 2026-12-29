//! Messages on a stream: four bytes that say how long one is, then its JSON.

use iroh::endpoint::{RecvStream, SendStream};
use serde::Serialize;
use serde::de::DeserializeOwned;
use thiserror::Error;

/// A message with pictures in it is a few megabytes.
pub const LONGEST_FRAME: usize = 32 * 1024 * 1024;

#[derive(Debug, Error)]
pub enum FrameError {
    /// The other end has gone, or the network has.
    #[error("the line is gone: {0}")]
    Gone(String),
    #[error("a message of {0} bytes is too long")]
    TooLong(usize),
    #[error("the message cannot be read: {0}")]
    Unreadable(#[from] serde_json::Error),
}

pub async fn write_frame(
    stream: &mut SendStream,
    message: &(impl Serialize + ?Sized),
) -> Result<(), FrameError> {
    let body = serde_json::to_vec(message)?;
    let length = u32::try_from(body.len())
        .ok()
        .filter(|_| body.len() <= LONGEST_FRAME)
        .ok_or(FrameError::TooLong(body.len()))?;
    stream
        .write_all(&length.to_be_bytes())
        .await
        .map_err(gone)?;
    stream.write_all(&body).await.map_err(gone)
}

/// The next message, if it is no longer than `longest`. One that is given up
/// half way leaves the stream unusable: a waiting reader must not be dropped
/// for another task and asked again.
pub async fn read_frame<T: DeserializeOwned>(
    stream: &mut RecvStream,
    longest: usize,
) -> Result<T, FrameError> {
    let mut length = [0; 4];
    stream.read_exact(&mut length).await.map_err(gone)?;
    let length = usize::try_from(u32::from_be_bytes(length)).unwrap_or(usize::MAX);
    // Before anything is set aside for it.
    if length > longest {
        return Err(FrameError::TooLong(length));
    }
    let mut body = vec![0; length];
    stream.read_exact(&mut body).await.map_err(gone)?;
    Ok(serde_json::from_slice(&body)?)
}

fn gone(why: impl std::fmt::Display) -> FrameError {
    FrameError::Gone(why.to_string())
}
