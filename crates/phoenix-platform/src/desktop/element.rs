//! What stands at a point of the screen, as programs tell it to screen
//! readers (UI Automation).

use super::TruePixels;
use std::ffi::c_void;
use std::ptr;
use windows_sys::Win32::Foundation::{POINT, SysFreeString, SysStringLen};
use windows_sys::Win32::System::Com::{
    CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoUninitialize,
};
use windows_sys::core::{BOOL, BSTR, GUID, HRESULT};

const AUTOMATION: GUID = GUID::from_u128(0xff48dba4_60ef_4201_aa87_54103eef594e);
const AUTOMATION_INTERFACE: GUID = GUID::from_u128(0x30cbe57d_d9d0_452a_ab13_7ac5ac4825ee);

// The places of the functions in the tables of their interfaces, which the
// system never changes.
const RELEASE: usize = 2;
const ELEMENT_FROM_POINT: usize = 7;
const GET_FOCUSED_ELEMENT: usize = 8;
const CURRENT_CONTROL_TYPE: usize = 21;
const CURRENT_NAME: usize = 23;
const CURRENT_IS_PASSWORD: usize = 35;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Element {
    /// What a screen reader would say; may be empty.
    pub name: String,
    /// The number the system gives the kind (`UIA_ButtonControlTypeId`…).
    pub kind: i32,
    /// What is typed there is hidden.
    pub is_password: bool,
}

/// `None` when nothing there tells of itself.
pub fn element_at(x: i32, y: i32) -> Option<Element> {
    let _pixels = TruePixels::on_this_thread();
    ask(|automation, found| {
        type FromPoint = unsafe extern "system" fn(*mut c_void, POINT, *mut *mut c_void) -> HRESULT;
        // SAFETY: see `ask`; the place in the table is that of this function.
        #[allow(unsafe_code)]
        unsafe {
            let from_point: FromPoint = function(automation, ELEMENT_FROM_POINT);
            from_point(automation, POINT { x, y }, found)
        }
    })
}

/// The element the keys go to.
pub fn focused_element() -> Option<Element> {
    ask(|automation, found| {
        type Focused = unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> HRESULT;
        // SAFETY: as above.
        #[allow(unsafe_code)]
        unsafe {
            let focused: Focused = function(automation, GET_FOCUSED_ELEMENT);
            focused(automation, found)
        }
    })
}

fn ask(find: impl FnOnce(*mut c_void, *mut *mut c_void) -> HRESULT) -> Option<Element> {
    let mut automation = ptr::null_mut();
    let mut element = ptr::null_mut();
    // SAFETY: the system is told of this thread first and left last, if it
    // took it. Both objects are the system's own; each is released once,
    // and every pointer that is written is a valid place.
    #[allow(unsafe_code)]
    unsafe {
        let entered = CoInitializeEx(ptr::null(), COINIT_MULTITHREADED as u32) >= 0;
        let made = CoCreateInstance(
            &AUTOMATION,
            ptr::null_mut(),
            CLSCTX_INPROC_SERVER,
            &AUTOMATION_INTERFACE,
            &raw mut automation,
        );
        let found = made >= 0
            && !automation.is_null()
            && find(automation, &raw mut element) >= 0
            && !element.is_null();
        let told = found.then(|| read(element)).flatten();
        release(element);
        release(automation);
        if entered {
            CoUninitialize();
        }
        told
    }
}

/// `None` when it cannot be told whether the element hides what is typed.
///
/// # Safety
/// `element` is an `IUIAutomationElement`.
#[allow(unsafe_code)]
unsafe fn read(element: *mut c_void) -> Option<Element> {
    type GetText = unsafe extern "system" fn(*mut c_void, *mut BSTR) -> HRESULT;
    type GetNumber = unsafe extern "system" fn(*mut c_void, *mut i32) -> HRESULT;
    let mut name: BSTR = ptr::null();
    let mut kind = 0;
    let mut is_password: BOOL = 0;
    // SAFETY: the places in the table are those of these functions, each
    // place that is written is valid, and the text is freed once.
    unsafe {
        let get_name: GetText = function(element, CURRENT_NAME);
        let get_kind: GetNumber = function(element, CURRENT_CONTROL_TYPE);
        let get_password: GetNumber = function(element, CURRENT_IS_PASSWORD);
        get_name(element, &raw mut name);
        get_kind(element, &raw mut kind);
        let told = get_password(element, &raw mut is_password) >= 0;
        let text = if name.is_null() {
            String::new()
        } else {
            let length = SysStringLen(name) as usize;
            String::from_utf16_lossy(std::slice::from_raw_parts(name, length))
        };
        SysFreeString(name);
        told.then_some(Element {
            name: text,
            kind,
            is_password: is_password != 0,
        })
    }
}

/// The function at `place` in the table of `object`.
///
/// # Safety
/// `object` is an interface with a function of type `F` at that place.
#[allow(unsafe_code)]
unsafe fn function<F: Copy>(object: *mut c_void, place: usize) -> F {
    const { assert!(size_of::<F>() == size_of::<*const c_void>()) };
    // SAFETY: an interface points to its table of functions, which is at
    // least that long as the caller says.
    unsafe {
        let table = *object.cast::<*const *const c_void>();
        table.add(place).cast::<F>().read()
    }
}

/// Gives a system object back.
///
/// # Safety
/// `object` is null or an interface that nobody uses afterwards.
#[allow(unsafe_code)]
pub(super) unsafe fn release(object: *mut c_void) {
    type Release = unsafe extern "system" fn(*mut c_void) -> u32;
    if !object.is_null() {
        // SAFETY: every interface has `Release` at this place.
        unsafe {
            let release: Release = function(object, RELEASE);
            release(object);
        }
    }
}
