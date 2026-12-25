//! How loud the computer plays.

use crate::desktop::function;
use crate::microphone::{Object, ThreadInCom, of_the_users_device, told};
use std::ffi::c_void;
use std::io;
use std::ptr;
use windows_sys::Win32::Media::Audio::eRender;
use windows_sys::core::{GUID, HRESULT};

const VOLUME_INTERFACE: GUID = GUID::from_u128(0x5cdf2c82_841e_4546_9722_0cf74078229a);

// The places of the functions in the tables of their interfaces, which the
// system never changes.
const SET_LEVEL: usize = 7;
const GET_DECIBELS: usize = 8;
const GET_LEVEL: usize = 9;
const SET_MUTE: usize = 14;
const GET_MUTE: usize = 15;

/// How loud the loudspeaker is set, from 0 to 1, and whether it is muted.
pub fn loudness() -> io::Result<(f32, bool)> {
    type GetLevel = unsafe extern "system" fn(*mut c_void, *mut f32) -> HRESULT;
    type GetMute = unsafe extern "system" fn(*mut c_void, *mut i32) -> HRESULT;
    let _thread = ThreadInCom::enter();
    let volume = of_the_users_device(eRender, &VOLUME_INTERFACE)?;
    let (mut level, mut muted) = (0.0, 0);
    // SAFETY: the places in the table are those of these functions, and both
    // places that are written are valid.
    #[allow(unsafe_code)]
    unsafe {
        let get_level: GetLevel = function(volume.0, GET_LEVEL);
        told(get_level(volume.0, &raw mut level))?;
        let get_mute: GetMute = function(volume.0, GET_MUTE);
        told(get_mute(volume.0, &raw mut muted))?;
    }
    Ok((level, muted != 0))
}

/// By how much the loudspeaker makes what is played louder; 0.1 is a tenth of
/// it. `None` while it is muted. What `Loudspeaker` hands on knows nothing of
/// that.
pub fn amplification() -> io::Result<Option<f32>> {
    type GetDecibels = unsafe extern "system" fn(*mut c_void, *mut f32) -> HRESULT;
    type GetMute = unsafe extern "system" fn(*mut c_void, *mut i32) -> HRESULT;
    let _thread = ThreadInCom::enter();
    let volume = of_the_users_device(eRender, &VOLUME_INTERFACE)?;
    let (mut decibels, mut muted) = (0.0, 0);
    // SAFETY: as above.
    #[allow(unsafe_code)]
    unsafe {
        let get_decibels: GetDecibels = function(volume.0, GET_DECIBELS);
        told(get_decibels(volume.0, &raw mut decibels))?;
        let get_mute: GetMute = function(volume.0, GET_MUTE);
        told(get_mute(volume.0, &raw mut muted))?;
    }
    Ok((muted == 0).then(|| 10_f32.powf(decibels / 20.0)))
}

pub fn set_loudness(level: f32) -> io::Result<()> {
    type SetLevel = unsafe extern "system" fn(*mut c_void, f32, *const GUID) -> HRESULT;
    let _thread = ThreadInCom::enter();
    let volume: Object = of_the_users_device(eRender, &VOLUME_INTERFACE)?;
    // SAFETY: as above; who changes it may be left out.
    #[allow(unsafe_code)]
    unsafe {
        let set_level: SetLevel = function(volume.0, SET_LEVEL);
        told(set_level(volume.0, level.clamp(0.0, 1.0), ptr::null()))
    }
}

pub fn set_muted(is_muted: bool) -> io::Result<()> {
    type SetMute = unsafe extern "system" fn(*mut c_void, i32, *const GUID) -> HRESULT;
    let _thread = ThreadInCom::enter();
    let volume = of_the_users_device(eRender, &VOLUME_INTERFACE)?;
    // SAFETY: as above.
    #[allow(unsafe_code)]
    unsafe {
        let set_mute: SetMute = function(volume.0, SET_MUTE);
        told(set_mute(volume.0, i32::from(is_muted), ptr::null()))
    }
}
