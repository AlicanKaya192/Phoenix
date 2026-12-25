//! The players of music and films that run, as the system's own media panel
//! knows them. The keys for players would not do: what they call "pause" lets
//! a player go on that stands still.

use crate::desktop::function;
use crate::microphone::{Object, ThreadInCom, told};
use std::ffi::c_void;
use std::io;
use std::ptr;
use std::thread;
use std::time::{Duration, Instant};
use windows_sys::core::{GUID, HRESULT};

const MANAGER: &str = "Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager";
const MANAGERS_INTERFACE: GUID = GUID::from_u128(0x2050c4ee_11a0_57de_aed7_c97c70338245);
const WORK_INTERFACE: GUID = GUID::from_u128(0x00000036_0000_0000_c000_000000000046);

// The places of the functions in the tables of their interfaces, which the
// system never changes.
const AS_ANOTHER: usize = 0;
const REQUEST_MANAGER: usize = 6;
const CURRENT_PLAYER: usize = 6;
const PLAYERS: usize = 7;
const PLAYER_AT: usize = 6;
const COUNT: usize = 7;
const WHAT_IT_DOES: usize = 9;
const PLAY: usize = 10;
const PAUSE: usize = 11;
const NEXT: usize = 16;
const PREVIOUS: usize = 17;
const STATE: usize = 7;
const WORK_STATE: usize = 7;
const WORK_RESULT: usize = 8;

const PLAYS: i32 = 4;
const WORKS_STILL: i32 = 0;
const WORKED: i32 = 1;
/// A player that hangs is not waited for.
const ANSWERS_WITHIN: Duration = Duration::from_secs(2);
const BETWEEN_LOOKS: Duration = Duration::from_millis(5);

#[link(
    name = "api-ms-win-core-winrt-l1-1-0.dll",
    kind = "raw-dylib",
    modifiers = "+verbatim"
)]
#[allow(unsafe_code)]
unsafe extern "system" {
    fn RoGetActivationFactory(
        class: *mut c_void,
        interface: *const GUID,
        factory: *mut *mut c_void,
    ) -> HRESULT;
}

#[link(
    name = "api-ms-win-core-winrt-string-l1-1-0.dll",
    kind = "raw-dylib",
    modifiers = "+verbatim"
)]
#[allow(unsafe_code)]
unsafe extern "system" {
    fn WindowsCreateString(text: *const u16, length: u32, made: *mut *mut c_void) -> HRESULT;
    fn WindowsDeleteString(text: *mut c_void) -> HRESULT;
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Media {
    Play,
    Pause,
    Next,
    Previous,
}

/// Tells the player so; `false` when there is none that could do it, or none
/// that plays where one is to stop.
pub fn media(wish: Media) -> io::Result<bool> {
    let _thread = ThreadInCom::enter();
    let manager = manager()?;
    let current = given(&manager, CURRENT_PLAYER)?;
    let playing = playing(&manager)?;
    match wish {
        Media::Pause => {
            let mut has_stopped = false;
            for player in &playing {
                has_stopped |= has_done(player, PAUSE)?;
            }
            Ok(has_stopped)
        }
        // What plays need not begin.
        Media::Play if !playing.is_empty() => Ok(true),
        Media::Play => current.map_or(Ok(false), |it| has_done(&it, PLAY)),
        Media::Next | Media::Previous => {
            let place = if wish == Media::Next { NEXT } else { PREVIOUS };
            let player = playing.into_iter().next().or(current);
            player.map_or(Ok(false), |it| has_done(&it, place))
        }
    }
}

fn manager() -> io::Result<Object> {
    let name: Vec<u16> = MANAGER.encode_utf16().collect();
    let mut class = ptr::null_mut();
    let mut managers = Object(ptr::null_mut());
    // SAFETY: the text is as long as is said, the class is given back once,
    // and every place that is written is valid.
    #[allow(unsafe_code)]
    unsafe {
        told(WindowsCreateString(
            name.as_ptr(),
            name.len() as u32,
            &raw mut class,
        ))?;
        let made = RoGetActivationFactory(class, &MANAGERS_INTERFACE, &raw mut managers.0);
        WindowsDeleteString(class);
        told(made)?;
    }
    let work = given(&managers, REQUEST_MANAGER)?.ok_or(io::ErrorKind::NotFound)?;
    wait_for(&work)?;
    given(&work, WORK_RESULT)?.ok_or_else(|| io::ErrorKind::NotFound.into())
}

fn playing(manager: &Object) -> io::Result<Vec<Object>> {
    type Count = unsafe extern "system" fn(*mut c_void, *mut u32) -> HRESULT;
    type PlayerAt = unsafe extern "system" fn(*mut c_void, u32, *mut *mut c_void) -> HRESULT;
    let Some(all) = given(manager, PLAYERS)? else {
        return Ok(Vec::new());
    };
    let mut count = 0;
    // SAFETY: the place in the table is that of this function.
    #[allow(unsafe_code)]
    unsafe {
        let count_of: Count = function(all.0, COUNT);
        told(count_of(all.0, &raw mut count))?;
    }
    let mut playing = Vec::new();
    for at in 0..count {
        let mut player = Object(ptr::null_mut());
        // SAFETY: as above; one that has gone since is told as an error.
        #[allow(unsafe_code)]
        let gave = unsafe {
            let player_at: PlayerAt = function(all.0, PLAYER_AT);
            player_at(all.0, at, &raw mut player.0)
        };
        if gave >= 0 && !player.0.is_null() && plays(&player)? {
            playing.push(player);
        }
    }
    Ok(playing)
}

fn plays(player: &Object) -> io::Result<bool> {
    let does = given(player, WHAT_IT_DOES)?;
    does.map_or(Ok(false), |it| Ok(number(&it, STATE)? == PLAYS))
}

/// Has the player do what stands at that place; whether it did.
fn has_done(player: &Object, place: usize) -> io::Result<bool> {
    type Result = unsafe extern "system" fn(*mut c_void, *mut u8) -> HRESULT;
    let Some(work) = given(player, place)? else {
        return Ok(false);
    };
    wait_for(&work)?;
    let mut has_done = 0;
    // SAFETY: the work is done, and its result is a yes or a no.
    #[allow(unsafe_code)]
    unsafe {
        let result: Result = function(work.0, WORK_RESULT);
        told(result(work.0, &raw mut has_done))?;
    }
    Ok(has_done != 0)
}

fn wait_for(work: &Object) -> io::Result<()> {
    type AsAnother =
        unsafe extern "system" fn(*mut c_void, *const GUID, *mut *mut c_void) -> HRESULT;
    let mut progress = Object(ptr::null_mut());
    // SAFETY: every interface has this function at this place.
    #[allow(unsafe_code)]
    unsafe {
        let as_another: AsAnother = function(work.0, AS_ANOTHER);
        told(as_another(work.0, &WORK_INTERFACE, &raw mut progress.0))?;
    }
    let since = Instant::now();
    loop {
        match number(&progress, WORK_STATE)? {
            WORKED => return Ok(()),
            WORKS_STILL if since.elapsed() < ANSWERS_WITHIN => thread::sleep(BETWEEN_LOOKS),
            WORKS_STILL => return Err(io::ErrorKind::TimedOut.into()),
            _ => return Err(io::Error::other("the player could not do it")),
        }
    }
}

/// The object that the function at that place gives; it takes nothing.
fn given(object: &Object, place: usize) -> io::Result<Option<Object>> {
    type Give = unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> HRESULT;
    let mut it = Object(ptr::null_mut());
    // SAFETY: whoever calls this names a place with such a function.
    #[allow(unsafe_code)]
    unsafe {
        let give: Give = function(object.0, place);
        told(give(object.0, &raw mut it.0))?;
    }
    Ok((!it.0.is_null()).then_some(it))
}

/// The number that the function at that place gives; it takes nothing.
fn number(object: &Object, place: usize) -> io::Result<i32> {
    type Give = unsafe extern "system" fn(*mut c_void, *mut i32) -> HRESULT;
    let mut it = 0;
    // SAFETY: as above.
    #[allow(unsafe_code)]
    unsafe {
        let give: Give = function(object.0, place);
        told(give(object.0, &raw mut it))?;
    }
    Ok(it)
}
