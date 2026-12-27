//! The user's microphone, and what the computer plays: each as one channel of
//! 16 000 samples a second.

use crate::desktop::{function, release};
use std::ffi::c_void;
use std::io;
use std::ptr;
use windows_sys::Win32::Foundation::{E_ACCESSDENIED, ERROR_NOT_FOUND};
use windows_sys::Win32::Media::Audio::{
    AUDCLNT_BUFFERFLAGS_SILENT, AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM,
    AUDCLNT_STREAMFLAGS_LOOPBACK, AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY, WAVE_FORMAT_PCM,
    WAVEFORMATEX, eCapture, eConsole, eRender,
};
use windows_sys::Win32::System::Com::{
    CLSCTX_ALL, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx,
    CoTaskMemFree, CoUninitialize,
};
use windows_sys::core::{GUID, HRESULT};

const RATE: u32 = 16_000;
const BYTES: u16 = 2;
/// What the system keeps for us, in its steps of 100 nanoseconds.
const KEEPS: i64 = 5_000_000;

const DEVICES: GUID = GUID::from_u128(0xbcde0395_e52f_467c_8e3d_c4579291692e);
const DEVICES_INTERFACE: GUID = GUID::from_u128(0xa95664d2_9614_4f35_a746_de8db63617e6);
const STREAM_INTERFACE: GUID = GUID::from_u128(0x726778cd_f60a_4eda_82de_e47610cd78aa);
const CAPTURE_INTERFACE: GUID = GUID::from_u128(0xc8adbd64_e71e_48a0_a4de_185c395cd317);

// The places of the functions in the tables of their interfaces, which the
// system never changes.
const DEFAULT_DEVICE: usize = 4;
const ACTIVATE: usize = 3;
const GET_ID: usize = 5;
const INITIALIZE: usize = 3;
const START: usize = 10;
const STOP: usize = 11;
const GET_SERVICE: usize = 14;
const SET_PROPERTIES: usize = 16;
const GET_BUFFER: usize = 3;
const RELEASE_BUFFER: usize = 4;
const NEXT_PACKET: usize = 5;

/// The sound as it is. What the system does to it for the ears of people cuts
/// words up: of the same sentences a model got seven letters in a hundred
/// wrong without that, and sixty-nine with it.
const UNTOUCHED: i32 = 1;

#[repr(C)]
struct Properties {
    size: u32,
    is_offloaded: i32,
    category: i32,
    options: i32,
}

/// It is given back when it is dropped. The system shows the user that it is
/// in use meanwhile.
pub struct Microphone {
    stream: Stream,
    /// Which one it is, as the system names it.
    id: Vec<u16>,
}

/// What all programs together play on the loudspeaker the user has set.
pub struct Loudspeaker(Stream);

impl Microphone {
    /// The one the user has set as theirs. `PermissionDenied` when they do
    /// not let programs have it, `NotFound` when there is none.
    pub fn open() -> io::Result<Self> {
        let _thread = ThreadInCom::enter();
        // Asked for first: when the user sets another one in between, that is
        // seen the next time they are compared.
        let id = id_of(&users_device(eCapture)?)?;
        let stream = Stream::open(eCapture, 0)?;
        Ok(Self { stream, id })
    }

    /// Whether the user has set another one meanwhile. This one goes on
    /// giving its sound, or its silence, all the same.
    pub fn is_another_set(&self) -> bool {
        users_device(eCapture)
            .and_then(|device| id_of(&device))
            .is_ok_and(|id| id != self.id)
    }

    /// Hands on what was heard since the last time, with the moment each
    /// part began in steps of 100 nanoseconds; does not wait. An error when
    /// it is gone, after which it is opened anew.
    pub fn read(&mut self, take: impl FnMut(u64, &[i16])) -> io::Result<()> {
        self.stream.read(take)
    }
}

impl Loudspeaker {
    pub fn open() -> io::Result<Self> {
        Stream::open(eRender, AUDCLNT_STREAMFLAGS_LOOPBACK).map(Self)
    }

    /// As with a microphone; nothing at all while nothing is played.
    pub fn read(&mut self, take: impl FnMut(u64, &[i16])) -> io::Result<()> {
        self.0.read(take)
    }
}

struct Stream {
    stream: Object,
    capture: Object,
    _thread: ThreadInCom,
}

/// A system object that is given back once.
pub(crate) struct Object(pub(crate) *mut c_void);

impl Drop for Object {
    fn drop(&mut self) {
        // SAFETY: it is null or was handed to us, and nobody uses it later.
        #[allow(unsafe_code)]
        unsafe {
            release(self.0);
        }
    }
}

pub(crate) struct ThreadInCom(bool);

impl ThreadInCom {
    pub(crate) fn enter() -> Self {
        // SAFETY: it is left again when this is dropped, on the same thread:
        // the pointers beside it keep the whole from going to another.
        #[allow(unsafe_code)]
        let entered = unsafe { CoInitializeEx(ptr::null(), COINIT_MULTITHREADED as u32) };
        Self(entered >= 0)
    }
}

impl Drop for ThreadInCom {
    fn drop(&mut self) {
        if self.0 {
            // SAFETY: see `enter`.
            #[allow(unsafe_code)]
            unsafe {
                CoUninitialize();
            }
        }
    }
}

/// The user's own microphone or loudspeaker, the one they have set. The thread
/// has entered COM.
fn users_device(direction: i32) -> io::Result<Object> {
    type DefaultDevice =
        unsafe extern "system" fn(*mut c_void, i32, i32, *mut *mut c_void) -> HRESULT;
    let mut devices = Object(ptr::null_mut());
    let mut device = Object(ptr::null_mut());
    // SAFETY: the place in the table is that of this function, the object was
    // made by the call before it, and every place that is written is valid.
    #[allow(unsafe_code)]
    unsafe {
        told(CoCreateInstance(
            &DEVICES,
            ptr::null_mut(),
            CLSCTX_INPROC_SERVER,
            &DEVICES_INTERFACE,
            &raw mut devices.0,
        ))?;
        let default_device: DefaultDevice = function(devices.0, DEFAULT_DEVICE);
        told(default_device(
            devices.0,
            direction,
            eConsole,
            &raw mut device.0,
        ))?;
    }
    Ok(device)
}

/// The system's name of a device, which no other one has.
fn id_of(device: &Object) -> io::Result<Vec<u16>> {
    type GetId = unsafe extern "system" fn(*mut c_void, *mut *mut u16) -> HRESULT;
    let mut text = ptr::null_mut();
    // SAFETY: as above; the text ends with a zero, and is ours to give back
    // once it is read.
    #[allow(unsafe_code)]
    unsafe {
        let get_id: GetId = function(device.0, GET_ID);
        told(get_id(device.0, &raw mut text))?;
        let length = (0..).take_while(|at| *text.add(*at) != 0).count();
        let id = std::slice::from_raw_parts(text, length).to_vec();
        CoTaskMemFree(text.cast());
        Ok(id)
    }
}

/// What the user's own microphone or loudspeaker can do under that interface.
/// The thread has entered COM.
pub(crate) fn of_the_users_device(direction: i32, interface: &GUID) -> io::Result<Object> {
    type Activate = unsafe extern "system" fn(
        *mut c_void,
        *const GUID,
        u32,
        *const c_void,
        *mut *mut c_void,
    ) -> HRESULT;
    let device = users_device(direction)?;
    let mut wanted = Object(ptr::null_mut());
    // SAFETY: the place in the table is that of this function, and what is
    // written is valid.
    #[allow(unsafe_code)]
    unsafe {
        let activate: Activate = function(device.0, ACTIVATE);
        told(activate(
            device.0,
            interface,
            CLSCTX_ALL,
            ptr::null(),
            &raw mut wanted.0,
        ))?;
    }
    Ok(wanted)
}

impl Stream {
    fn open(direction: i32, flags: u32) -> io::Result<Self> {
        type Initialize = unsafe extern "system" fn(
            *mut c_void,
            i32,
            u32,
            i64,
            i64,
            *const WAVEFORMATEX,
            *const GUID,
        ) -> HRESULT;
        type GetService =
            unsafe extern "system" fn(*mut c_void, *const GUID, *mut *mut c_void) -> HRESULT;
        type Plain = unsafe extern "system" fn(*mut c_void) -> HRESULT;
        type SetProperties = unsafe extern "system" fn(*mut c_void, *const Properties) -> HRESULT;
        let thread = ThreadInCom::enter();
        let format = WAVEFORMATEX {
            wFormatTag: WAVE_FORMAT_PCM as u16,
            nChannels: 1,
            nSamplesPerSec: RATE,
            nAvgBytesPerSec: RATE * u32::from(BYTES),
            nBlockAlign: BYTES,
            wBitsPerSample: BYTES * 8,
            cbSize: 0,
        };
        let stream = of_the_users_device(direction, &STREAM_INTERFACE)?;
        let mut capture = Object(ptr::null_mut());
        // SAFETY: the places in the tables are those of these functions, each
        // object was made by the call before it, and every place that is
        // written is valid.
        #[allow(unsafe_code)]
        unsafe {
            let set_properties: SetProperties = function(stream.0, SET_PROPERTIES);
            let untouched = Properties {
                size: size_of::<Properties>() as u32,
                is_offloaded: 0,
                category: 0,
                options: UNTOUCHED,
            };
            if direction == eCapture {
                // Where the device knows no such thing, it is taken as it comes.
                set_properties(stream.0, &raw const untouched);
            }
            let initialize: Initialize = function(stream.0, INITIALIZE);
            told(initialize(
                stream.0,
                AUDCLNT_SHAREMODE_SHARED,
                flags
                    | AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM
                    | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY,
                KEEPS,
                0,
                &raw const format,
                ptr::null(),
            ))?;
            let get_service: GetService = function(stream.0, GET_SERVICE);
            told(get_service(
                stream.0,
                &CAPTURE_INTERFACE,
                &raw mut capture.0,
            ))?;
            let start: Plain = function(stream.0, START);
            told(start(stream.0))?;
        }
        Ok(Self {
            stream,
            capture,
            _thread: thread,
        })
    }

    fn read(&mut self, mut take: impl FnMut(u64, &[i16])) -> io::Result<()> {
        type NextPacket = unsafe extern "system" fn(*mut c_void, *mut u32) -> HRESULT;
        type GetBuffer = unsafe extern "system" fn(
            *mut c_void,
            *mut *mut u8,
            *mut u32,
            *mut u32,
            *mut u64,
            *mut u64,
        ) -> HRESULT;
        type ReleaseBuffer = unsafe extern "system" fn(*mut c_void, u32) -> HRESULT;
        loop {
            let (mut waiting, mut count, mut flags, mut began) = (0, 0, 0, 0);
            let sound: Vec<i16>;
            let mut data = ptr::null_mut();
            // SAFETY: as in `open`; the data is `count` samples of the format
            // that was asked for and is read before it is given back.
            #[allow(unsafe_code)]
            unsafe {
                let next_packet: NextPacket = function(self.capture.0, NEXT_PACKET);
                told(next_packet(self.capture.0, &raw mut waiting))?;
                if waiting == 0 {
                    return Ok(());
                }
                let get_buffer: GetBuffer = function(self.capture.0, GET_BUFFER);
                told(get_buffer(
                    self.capture.0,
                    &raw mut data,
                    &raw mut count,
                    &raw mut flags,
                    ptr::null_mut(),
                    &raw mut began,
                ))?;
                let length = count as usize;
                if flags & AUDCLNT_BUFFERFLAGS_SILENT as u32 != 0 || data.is_null() {
                    sound = vec![0; length];
                } else {
                    let samples = data.cast::<i16>();
                    sound = (0..length)
                        .map(|at| samples.add(at).read_unaligned())
                        .collect();
                }
                let release_buffer: ReleaseBuffer = function(self.capture.0, RELEASE_BUFFER);
                told(release_buffer(self.capture.0, count))?;
            }
            take(began, &sound);
        }
    }
}

impl Drop for Stream {
    fn drop(&mut self) {
        type Plain = unsafe extern "system" fn(*mut c_void) -> HRESULT;
        // SAFETY: as in `open`.
        #[allow(unsafe_code)]
        unsafe {
            let stop: Plain = function(self.stream.0, STOP);
            stop(self.stream.0);
        }
    }
}

pub(crate) fn told(answer: HRESULT) -> io::Result<()> {
    /// `HRESULT_FROM_WIN32(ERROR_NOT_FOUND)`.
    const NOT_FOUND: HRESULT = (0x8007_0000 | ERROR_NOT_FOUND).cast_signed();
    match answer {
        0.. => Ok(()),
        E_ACCESSDENIED => Err(io::ErrorKind::PermissionDenied.into()),
        NOT_FOUND => Err(io::ErrorKind::NotFound.into()),
        other => Err(io::Error::other(format!("the system says {other:#x}"))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn microphone_knows_when_the_user_has_set_another_one() {
        // A computer without one has nothing to compare.
        let Ok(mut microphone) = Microphone::open() else {
            return;
        };
        assert!(!microphone.id.is_empty());
        assert!(!microphone.is_another_set());
        microphone.id.push(0);
        assert!(microphone.is_another_set());
    }
}
