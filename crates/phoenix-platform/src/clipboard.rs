//! What the user copied, and putting a text there for them to paste.

use std::io;
use std::ptr;
use std::slice;
use std::thread;
use std::time::Duration;
use windows_sys::Win32::Foundation::{GlobalFree, HANDLE};
use windows_sys::Win32::System::DataExchange::{
    CloseClipboard, EmptyClipboard, GetClipboardData, GetClipboardSequenceNumber,
    IsClipboardFormatAvailable, OpenClipboard, RegisterClipboardFormatW, SetClipboardData,
};
use windows_sys::Win32::System::Memory::{
    GMEM_MOVEABLE, GlobalAlloc, GlobalLock, GlobalSize, GlobalUnlock,
};

/// The system's number for text, which it never changes.
const TEXT: u32 = 13;
/// What a program puts beside a copy that nobody is to keep, such as a
/// password; the first two by being there, the last by holding a zero.
const NOT_FOR_WATCHERS: &str = "ExcludeClipboardContentFromMonitorProcessing";
const IGNORED_BY_VIEWERS: &str = "Clipboard Viewer Ignore";
const MAY_BE_KEPT: &str = "CanIncludeInClipboardHistory";
/// Another program may just be at it.
const TRIES: u32 = 5;
const BETWEEN_TRIES: Duration = Duration::from_millis(20);

/// Goes up with every copy, whoever makes it.
pub fn copies_so_far() -> u32 {
    // SAFETY: the call takes nothing.
    #[allow(unsafe_code)]
    unsafe {
        GetClipboardSequenceNumber()
    }
}

/// The text that was copied last. `None` for something else, and for what the
/// program it comes from wants nobody to keep.
pub fn copied_text() -> io::Result<Option<String>> {
    let open = Open::now()?;
    if !is_there(TEXT) || is_private(&open)? {
        return Ok(None);
    }
    open.read(TEXT, |bytes| {
        let units: Vec<u16> = bytes
            .as_chunks()
            .0
            .iter()
            .map(|pair| u16::from_le_bytes(*pair))
            .take_while(|unit| *unit != 0)
            .collect();
        String::from_utf16_lossy(&units)
    })
    .map(|text| Some(text).filter(|text| !text.is_empty()))
}

/// Puts `text` there in the place of what was.
pub fn copy_text(text: &str) -> io::Result<()> {
    let bytes: Vec<u8> = text
        .encode_utf16()
        .chain([0])
        .flat_map(u16::to_le_bytes)
        .collect();
    let _open = Open::now()?;
    // SAFETY: the memory is as long as what is written into it, and is the
    // system's from the moment it takes it; otherwise it is given back here.
    #[allow(unsafe_code)]
    unsafe {
        let memory = GlobalAlloc(GMEM_MOVEABLE, bytes.len());
        if memory.is_null() {
            return Err(io::Error::last_os_error());
        }
        let place = GlobalLock(memory).cast::<u8>();
        if place.is_null() {
            let failure = io::Error::last_os_error();
            GlobalFree(memory);
            return Err(failure);
        }
        ptr::copy_nonoverlapping(bytes.as_ptr(), place, bytes.len());
        GlobalUnlock(memory);
        if EmptyClipboard() == 0 || SetClipboardData(TEXT, memory).is_null() {
            let failure = io::Error::last_os_error();
            GlobalFree(memory);
            return Err(failure);
        }
    }
    Ok(())
}

/// The clipboard, held open; nobody else gets at it meanwhile.
struct Open;

impl Open {
    fn now() -> io::Result<Self> {
        for _ in 0..TRIES {
            // SAFETY: no window has to own it.
            #[allow(unsafe_code)]
            let is_open = unsafe { OpenClipboard(ptr::null_mut()) } != 0;
            if is_open {
                return Ok(Self);
            }
            thread::sleep(BETWEEN_TRIES);
        }
        Err(io::Error::last_os_error())
    }

    /// Hands what is kept in `format` to `look`.
    fn read<T>(&self, format: u32, look: impl FnOnce(&[u8]) -> T) -> io::Result<T> {
        // SAFETY: the clipboard is open, so the memory stays as it is while
        // it is locked; it is looked at only as far as the system says.
        #[allow(unsafe_code)]
        unsafe {
            let memory: HANDLE = GetClipboardData(format);
            if memory.is_null() {
                return Err(io::Error::last_os_error());
            }
            let place = GlobalLock(memory).cast::<u8>();
            if place.is_null() {
                return Err(io::Error::last_os_error());
            }
            let seen = look(slice::from_raw_parts(place, GlobalSize(memory)));
            GlobalUnlock(memory);
            Ok(seen)
        }
    }
}

impl Drop for Open {
    fn drop(&mut self) {
        // SAFETY: this thread opened it.
        #[allow(unsafe_code)]
        unsafe {
            CloseClipboard()
        };
    }
}

fn is_private(open: &Open) -> io::Result<bool> {
    if is_there(named(NOT_FOR_WATCHERS)) || is_there(named(IGNORED_BY_VIEWERS)) {
        return Ok(true);
    }
    let may_be_kept = named(MAY_BE_KEPT);
    if !is_there(may_be_kept) {
        return Ok(false);
    }
    open.read(may_be_kept, |bytes| {
        bytes.iter().take(4).all(|byte| *byte == 0)
    })
}

fn named(name: &str) -> u32 {
    let name: Vec<u16> = name.encode_utf16().chain([0]).collect();
    // SAFETY: the name ends in a zero and outlives the call.
    #[allow(unsafe_code)]
    unsafe {
        RegisterClipboardFormatW(name.as_ptr())
    }
}

fn is_there(format: u32) -> bool {
    // SAFETY: the call takes a number.
    #[allow(unsafe_code)]
    unsafe {
        IsClipboardFormatAvailable(format) != 0
    }
}
