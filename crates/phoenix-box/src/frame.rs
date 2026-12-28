//! Many streams over one: each piece says whose it is and what it is.
//! `box.mjs` speaks the same.

use std::io;
use tokio::io::{AsyncRead, AsyncReadExt};

const HEADER: usize = 9;
/// Node reads a socket in pieces far smaller than this.
const LONGEST: u32 = 16 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Open,
    Data,
    /// This side has no more to say; the other may.
    End,
    Close,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Frame {
    pub stream: u32,
    pub kind: Kind,
    pub data: Vec<u8>,
}

impl Frame {
    pub fn new(stream: u32, kind: Kind) -> Self {
        Self::with(stream, kind, Vec::new())
    }

    pub fn with(stream: u32, kind: Kind, data: Vec<u8>) -> Self {
        Self { stream, kind, data }
    }

    pub fn to_bytes(&self) -> Vec<u8> {
        let kind = match self.kind {
            Kind::Open => 0,
            Kind::Data => 1,
            Kind::End => 2,
            Kind::Close => 3,
        };
        let length = u32::try_from(self.data.len()).expect("a piece is short");
        let mut bytes = Vec::with_capacity(HEADER + self.data.len());
        bytes.extend(self.stream.to_be_bytes());
        bytes.push(kind);
        bytes.extend(length.to_be_bytes());
        bytes.extend(&self.data);
        bytes
    }
}

/// The next piece; `None` at the end. A program in the container that writes
/// into the stream by itself makes it unreadable, which ends the container.
pub async fn read(from: &mut (impl AsyncRead + Unpin)) -> io::Result<Option<Frame>> {
    let stream = match from.read_u32().await {
        Ok(stream) => stream,
        Err(error) if error.kind() == io::ErrorKind::UnexpectedEof => return Ok(None),
        Err(error) => return Err(error),
    };
    let kind = match from.read_u8().await? {
        0 => Kind::Open,
        1 => Kind::Data,
        2 => Kind::End,
        3 => Kind::Close,
        _ => return Err(io::ErrorKind::InvalidData.into()),
    };
    let length = from.read_u32().await?;
    if length > LONGEST {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let mut data = vec![0; length as usize];
    from.read_exact(&mut data).await?;
    Ok(Some(Frame { stream, kind, data }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn pieces_are_read_as_they_were_written() {
        let pieces = [
            Frame::new(0, Kind::Open),
            Frame::with(7, Kind::Data, b"merhaba\n".to_vec()),
            Frame::new(7, Kind::End),
            Frame::new(u32::MAX, Kind::Close),
        ];
        let written: Vec<u8> = pieces.iter().flat_map(Frame::to_bytes).collect();
        let mut from = written.as_slice();

        for piece in pieces {
            assert_eq!(read(&mut from).await.expect("readable"), Some(piece));
        }
        assert_eq!(read(&mut from).await.expect("the end"), None);
    }

    #[tokio::test]
    async fn what_is_no_piece_is_an_error() {
        let unknown_kind = [0, 0, 0, 1, 9, 0, 0, 0, 0];
        let too_long = [0, 0, 0, 1, 1, 0xff, 0, 0, 0];
        for bytes in [unknown_kind, too_long] {
            let read = read(&mut bytes.as_slice()).await;
            assert_eq!(
                read.expect_err("not a piece").kind(),
                io::ErrorKind::InvalidData
            );
        }
    }
}
