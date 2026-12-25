//! How bright the computer's own screen is, and how full its battery.

use crate::desktop::function;
use crate::microphone::{Object, ThreadInCom, told};
use std::ffi::c_void;
use std::io;
use std::ptr;
use windows_sys::Win32::Foundation::{SysAllocString, SysFreeString};
use windows_sys::Win32::System::Com::{
    CLSCTX_INPROC_SERVER, CoCreateInstance, CoSetProxyBlanket, RPC_C_AUTHN_LEVEL_CALL,
    RPC_C_IMP_LEVEL_IMPERSONATE,
};
use windows_sys::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
use windows_sys::core::{BSTR, GUID, HRESULT};

// The system tells of a screen of its own only through what it keeps for
// those who look after computers (WMI); the screen's driver may not listen to
// anybody else.
const LOCATOR: GUID = GUID::from_u128(0x4590f811_1d3a_11d0_891f_00aa004b2e24);
const LOCATOR_INTERFACE: GUID = GUID::from_u128(0xdc12a687_737f_11cf_884d_00aa004b2e24);
const PLACE: &str = r"root\WMI";
const TOLD_OF: &str = "SELECT * FROM WmiMonitorBrightness WHERE Active = TRUE";
const TOLD_TO: &str = "SELECT * FROM WmiMonitorBrightnessMethods WHERE Active = TRUE";
const METHODS: &str = "WmiMonitorBrightnessMethods";
const SET: &str = "WmiSetBrightness";

// The places of the functions in the tables of their interfaces, which the
// system never changes.
const CONNECT: usize = 3;
const NEXT: usize = 4;
const GET: usize = 4;
const PUT: usize = 5;
const GET_OBJECT: usize = 6;
const SPAWN: usize = 15;
const GET_METHOD: usize = 19;
const ASK: usize = 20;
const DO: usize = 24;

/// How the system signs whoever asks it: as the user of this computer.
const SIGNED_AS_USER: u32 = 10;
/// The answers are read once, from first to last, as they come.
const ONCE_AS_THEY_COME: i32 = 0x30;
/// In milliseconds; it answers in a few.
const ANSWERS_WITHIN: i32 = 2_000;

const IS_TEXT: u16 = 8;
const IS_BYTE: u16 = 17;
const IS_NUMBER: u16 = 3;

/// A value as the system hands it over; the kind says what stands in it.
#[repr(C)]
#[derive(Default)]
struct Value {
    kind: u16,
    kept: [u16; 3],
    what: u64,
    more: u64,
}

impl Drop for Value {
    fn drop(&mut self) {
        if self.kind == IS_TEXT {
            // SAFETY: the system wrote a text of its own there, for us to
            // give back.
            #[allow(unsafe_code)]
            unsafe {
                SysFreeString(self.what as BSTR);
            }
        }
    }
}

/// A text as the system wants it, given back once.
struct Text(BSTR);

impl Text {
    fn of(text: &str) -> Self {
        let units: Vec<u16> = text.encode_utf16().chain([0]).collect();
        // SAFETY: the text ends in a zero and outlives the call.
        #[allow(unsafe_code)]
        Self(unsafe { SysAllocString(units.as_ptr()) })
    }
}

impl Drop for Text {
    fn drop(&mut self) {
        // SAFETY: it is ours, or null.
        #[allow(unsafe_code)]
        unsafe {
            SysFreeString(self.0);
        }
    }
}

/// Where the system tells of its screens. The thread has entered COM.
fn screens() -> io::Result<Object> {
    type Connect = unsafe extern "system" fn(
        *mut c_void,
        BSTR,
        BSTR,
        BSTR,
        BSTR,
        i32,
        BSTR,
        *mut c_void,
        *mut *mut c_void,
    ) -> HRESULT;
    let nobody = ptr::null();
    let place = Text::of(PLACE);
    let mut locator = Object(ptr::null_mut());
    let mut screens = Object(ptr::null_mut());
    // SAFETY: the place in the table is that of this function, each object
    // was made by the call before it, and every place that is written is
    // valid.
    #[allow(unsafe_code)]
    unsafe {
        told(CoCreateInstance(
            &LOCATOR,
            ptr::null_mut(),
            CLSCTX_INPROC_SERVER,
            &LOCATOR_INTERFACE,
            &raw mut locator.0,
        ))?;
        let connect: Connect = function(locator.0, CONNECT);
        told(connect(
            locator.0,
            place.0,
            nobody,
            nobody,
            nobody,
            0,
            nobody,
            ptr::null_mut(),
            &raw mut screens.0,
        ))?;
        told(CoSetProxyBlanket(
            screens.0,
            SIGNED_AS_USER,
            0,
            ptr::null(),
            RPC_C_AUTHN_LEVEL_CALL,
            RPC_C_IMP_LEVEL_IMPERSONATE,
            ptr::null(),
            0,
        ))?;
    }
    Ok(screens)
}

/// The first the system tells of; there is one where the screen is built in.
fn first(screens: &Object, question: &str) -> io::Result<Object> {
    type Ask = unsafe extern "system" fn(
        *mut c_void,
        BSTR,
        BSTR,
        i32,
        *mut c_void,
        *mut *mut c_void,
    ) -> HRESULT;
    type Next =
        unsafe extern "system" fn(*mut c_void, i32, u32, *mut *mut c_void, *mut u32) -> HRESULT;
    let (language, question) = (Text::of("WQL"), Text::of(question));
    let mut answers = Object(ptr::null_mut());
    let mut answer = Object(ptr::null_mut());
    let mut count = 0;
    // SAFETY: as above; one is asked for, and room is there for one.
    #[allow(unsafe_code)]
    unsafe {
        let ask: Ask = function(screens.0, ASK);
        told(ask(
            screens.0,
            language.0,
            question.0,
            ONCE_AS_THEY_COME,
            ptr::null_mut(),
            &raw mut answers.0,
        ))?;
        let next: Next = function(answers.0, NEXT);
        told(next(
            answers.0,
            ANSWERS_WITHIN,
            1,
            &raw mut answer.0,
            &raw mut count,
        ))?;
    }
    if count == 0 {
        return Err(io::ErrorKind::NotFound.into());
    }
    Ok(answer)
}

fn value_of(object: &Object, name: &str) -> io::Result<Value> {
    type Get = unsafe extern "system" fn(
        *mut c_void,
        *const u16,
        i32,
        *mut Value,
        *mut i32,
        *mut i32,
    ) -> HRESULT;
    let name = Text::of(name);
    let mut value = Value::default();
    // SAFETY: as above.
    #[allow(unsafe_code)]
    unsafe {
        let get: Get = function(object.0, GET);
        let nowhere = ptr::null_mut();
        told(get(object.0, name.0, 0, &raw mut value, nowhere, nowhere))?;
    }
    Ok(value)
}

fn put(object: &Object, name: &str, kind: u16, what: u8) -> io::Result<()> {
    type Put =
        unsafe extern "system" fn(*mut c_void, *const u16, i32, *const Value, i32) -> HRESULT;
    let name = Text::of(name);
    let value = Value {
        kind,
        what: u64::from(what),
        ..Value::default()
    };
    // SAFETY: as above.
    #[allow(unsafe_code)]
    unsafe {
        let put: Put = function(object.0, PUT);
        told(put(object.0, name.0, 0, &raw const value, 0))
    }
}

/// What the method wants to be told, with nothing filled in.
fn wishes(screens: &Object) -> io::Result<Object> {
    type GetObject = unsafe extern "system" fn(
        *mut c_void,
        BSTR,
        i32,
        *mut c_void,
        *mut *mut c_void,
        *mut *mut c_void,
    ) -> HRESULT;
    type GetMethod = unsafe extern "system" fn(
        *mut c_void,
        *const u16,
        i32,
        *mut *mut c_void,
        *mut *mut c_void,
    ) -> HRESULT;
    type Spawn = unsafe extern "system" fn(*mut c_void, i32, *mut *mut c_void) -> HRESULT;
    let (methods, set) = (Text::of(METHODS), Text::of(SET));
    let mut kind = Object(ptr::null_mut());
    let mut form = Object(ptr::null_mut());
    let mut wishes = Object(ptr::null_mut());
    // SAFETY: as above.
    #[allow(unsafe_code)]
    unsafe {
        let get_object: GetObject = function(screens.0, GET_OBJECT);
        told(get_object(
            screens.0,
            methods.0,
            0,
            ptr::null_mut(),
            &raw mut kind.0,
            ptr::null_mut(),
        ))?;
        let get_method: GetMethod = function(kind.0, GET_METHOD);
        told(get_method(
            kind.0,
            set.0,
            0,
            &raw mut form.0,
            ptr::null_mut(),
        ))?;
        let spawn: Spawn = function(form.0, SPAWN);
        told(spawn(form.0, 0, &raw mut wishes.0))?;
    }
    Ok(wishes)
}

/// In hundredths of the brightest. An error where the screen cannot be told.
pub fn brightness() -> io::Result<u8> {
    let _thread = ThreadInCom::enter();
    let screen = first(&screens()?, TOLD_OF)?;
    let value = value_of(&screen, "CurrentBrightness")?;
    if value.kind != IS_BYTE {
        return Err(io::Error::other("the screen did not say how bright it is"));
    }
    Ok(value.what.to_le_bytes()[0])
}

pub fn set_brightness(percent: u8) -> io::Result<()> {
    type Do = unsafe extern "system" fn(
        *mut c_void,
        BSTR,
        BSTR,
        i32,
        *mut c_void,
        *mut c_void,
        *mut *mut c_void,
        *mut *mut c_void,
    ) -> HRESULT;
    let _thread = ThreadInCom::enter();
    let screens = screens()?;
    let screen = value_of(&first(&screens, TOLD_TO)?, "__PATH")?;
    if screen.kind != IS_TEXT {
        return Err(io::Error::other("the screen has no name"));
    }
    let wishes = wishes(&screens)?;
    put(&wishes, "Timeout", IS_NUMBER, 0)?;
    put(&wishes, "Brightness", IS_BYTE, percent.min(100))?;
    let set = Text::of(SET);
    // SAFETY: as above; the name is a text, which was looked at.
    #[allow(unsafe_code)]
    unsafe {
        let run: Do = function(screens.0, DO);
        told(run(
            screens.0,
            screen.what as BSTR,
            set.0,
            0,
            ptr::null_mut(),
            wishes.0,
            ptr::null_mut(),
            ptr::null_mut(),
        ))
    }
}

/// How full the battery is, in hundredths, and whether the computer is at the
/// plug. `None` where there is no battery.
pub fn battery() -> io::Result<Option<(u8, bool)>> {
    const UNKNOWN: u8 = 255;
    const NO_BATTERY: u8 = 128;
    const AT_THE_PLUG: u8 = 1;
    let mut status = SYSTEM_POWER_STATUS::default();
    // SAFETY: the place that is written is valid.
    #[allow(unsafe_code)]
    let told = unsafe { GetSystemPowerStatus(&raw mut status) };
    if told == 0 {
        return Err(io::Error::last_os_error());
    }
    let is_there = status.BatteryLifePercent != UNKNOWN && status.BatteryFlag & NO_BATTERY == 0;
    Ok(is_there.then_some((
        status.BatteryLifePercent,
        status.ACLineStatus == AT_THE_PLUG,
    )))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_told_of_screen_and_battery_is_a_part_of_a_hundred() {
        // A computer without a screen of its own tells so.
        if let Ok(percent) = brightness() {
            assert!(percent <= 100);
        }
        if let Some((percent, _)) = battery().expect("the system knows") {
            assert!(percent <= 100);
        }
    }

    /// Changes the screen for a moment, so only by hand.
    #[test]
    #[ignore = "changes how bright the screen is"]
    fn screen_becomes_as_bright_as_it_was_told_and_goes_back() {
        const TAKES: std::time::Duration = std::time::Duration::from_millis(300);
        let before = brightness().expect("it has a screen of its own");
        let other = if before > 50 {
            before - 20
        } else {
            before + 20
        };
        let began = std::time::Instant::now();
        set_brightness(other).expect("it is set");
        eprintln!("set in {:?}", began.elapsed());
        std::thread::sleep(TAKES);
        let now = brightness();
        set_brightness(before).expect("it goes back");
        std::thread::sleep(TAKES);
        assert_eq!(now.expect("it says"), other);
        assert_eq!(brightness().expect("it says"), before);
    }
}
