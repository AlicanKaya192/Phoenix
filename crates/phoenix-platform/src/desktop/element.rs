//! What stands at a point of the screen, as programs tell it to screen
//! readers (UI Automation).

use super::{Area, TruePixels};
use std::ffi::c_void;
use std::ptr;
use std::sync::{Mutex, PoisonError, mpsc};
use std::thread;
use std::time::Duration;
use windows_sys::Win32::Foundation::{HWND, POINT, RECT, SysFreeString, SysStringLen};
use windows_sys::Win32::System::Com::{
    CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoUninitialize,
};
use windows_sys::core::{BOOL, BSTR, GUID, HRESULT};

const AUTOMATION: GUID = GUID::from_u128(0xff48dba4_60ef_4201_aa87_54103eef594e);
const AUTOMATION_INTERFACE: GUID = GUID::from_u128(0x30cbe57d_d9d0_452a_ab13_7ac5ac4825ee);

// The places of the functions in the tables of their interfaces, which the
// system never changes.
const RELEASE: usize = 2;
const ELEMENT_FROM_HANDLE: usize = 6;
const ELEMENT_FROM_POINT: usize = 7;
const GET_FOCUSED_ELEMENT: usize = 8;
const CREATE_PROPERTY_CONDITION: usize = 23;
const FIND_ALL: usize = 6;
const CURRENT_CONTROL_TYPE: usize = 21;
const CURRENT_NAME: usize = 23;
const CURRENT_IS_PASSWORD: usize = 35;
const CURRENT_BOUNDING_RECTANGLE: usize = 43;
const ARRAY_LENGTH: usize = 3;
const ARRAY_ELEMENT: usize = 4;

/// `UIA_IsPasswordPropertyId`.
const IS_PASSWORD: i32 = 30_019;
/// `TreeScope_Subtree`.
const WHOLE_TREE: i32 = 7;
/// A program with a very large page may take long to tell of all of it.
const TELLS_WITHIN: Duration = Duration::from_secs(4);
const MOST_FIELDS: i32 = 64;

/// The system's value of any kind (`VARIANT`), here only yes or no.
#[repr(C)]
#[derive(Clone, Copy)]
struct Truth {
    kind: u16,
    reserved: [u16; 3],
    value: i16,
    rest: [u16; 7],
}

impl Truth {
    const YES: Self = Self {
        // `VT_BOOL` and `VARIANT_TRUE`.
        kind: 11,
        reserved: [0; 3],
        value: -1,
        rest: [0; 7],
    };
}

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

/// Where the window hides what is typed, on the screen. `None` when its
/// program does not tell in time; it is asked from a thread of its own, for
/// a program that hangs would hold up the caller as well.
pub fn hidden_fields(window: isize) -> Option<Vec<Area>> {
    let (tell, told) = mpsc::channel();
    thread::spawn(move || {
        let _pixels = TruePixels::on_this_thread();
        let _ = tell.send(ask_for_hidden_fields(window));
    });
    told.recv_timeout(TELLS_WITHIN).ok().flatten()
}

fn ask_for_hidden_fields(window: isize) -> Option<Vec<Area>> {
    type FromHandle = unsafe extern "system" fn(*mut c_void, HWND, *mut *mut c_void) -> HRESULT;
    type Condition =
        unsafe extern "system" fn(*mut c_void, i32, Truth, *mut *mut c_void) -> HRESULT;
    type FindAll =
        unsafe extern "system" fn(*mut c_void, i32, *mut c_void, *mut *mut c_void) -> HRESULT;
    let find = |automation: *mut c_void| {
        let mut root = ptr::null_mut();
        let mut condition = ptr::null_mut();
        let mut found = ptr::null_mut();
        // SAFETY: see `with_automation`; the places in the tables are those
        // of these functions, and each object is released once.
        #[allow(unsafe_code)]
        unsafe {
            let from_handle: FromHandle = function(automation, ELEMENT_FROM_HANDLE);
            let make: Condition = function(automation, CREATE_PROPERTY_CONDITION);
            let ready = from_handle(automation, window as HWND, &raw mut root) >= 0
                && !root.is_null()
                && make(automation, IS_PASSWORD, Truth::YES, &raw mut condition) >= 0
                && !condition.is_null();
            let fields = ready.then(|| {
                let find_all: FindAll = function(root, FIND_ALL);
                let done = find_all(root, WHOLE_TREE, condition, &raw mut found) >= 0;
                (done && !found.is_null()).then(|| areas(found))
            });
            release(found);
            release(condition);
            release(root);
            fields.flatten()
        }
    };
    with_automation(find)
}

/// # Safety
/// `found` is an `IUIAutomationElementArray`.
#[allow(unsafe_code)]
unsafe fn areas(found: *mut c_void) -> Vec<Area> {
    type Length = unsafe extern "system" fn(*mut c_void, *mut i32) -> HRESULT;
    type Get = unsafe extern "system" fn(*mut c_void, i32, *mut *mut c_void) -> HRESULT;
    type Rectangle = unsafe extern "system" fn(*mut c_void, *mut RECT) -> HRESULT;
    let mut length = 0;
    let mut areas = Vec::new();
    // SAFETY: as in `ask_for_hidden_fields`; every place that is written is
    // valid.
    unsafe {
        let get_length: Length = function(found, ARRAY_LENGTH);
        let get: Get = function(found, ARRAY_ELEMENT);
        get_length(found, &raw mut length);
        for at in 0..length.min(MOST_FIELDS) {
            let mut element = ptr::null_mut();
            if get(found, at, &raw mut element) < 0 || element.is_null() {
                continue;
            }
            let mut place = RECT::default();
            let rectangle: Rectangle = function(element, CURRENT_BOUNDING_RECTANGLE);
            let told = rectangle(element, &raw mut place) >= 0;
            release(element);
            areas.extend(told.then(|| Area::of(&place)).flatten());
        }
    }
    areas
}

fn ask(find: impl FnOnce(*mut c_void, *mut *mut c_void) -> HRESULT) -> Option<Element> {
    with_automation(|automation| {
        let mut element = ptr::null_mut();
        let found = find(automation, &raw mut element) >= 0 && !element.is_null();
        // SAFETY: the element is the one that was found; it is released once.
        #[allow(unsafe_code)]
        unsafe {
            let told = found.then(|| read(element)).flatten();
            release(element);
            told
        }
    })
}

/// While two threads ask at once, the system tells one of them of a failure
/// though the window is there.
static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());

/// Hands `use_it` the system's own object for asking programs.
fn with_automation<T>(use_it: impl FnOnce(*mut c_void) -> Option<T>) -> Option<T> {
    let _turn = ONE_AT_A_TIME.lock().unwrap_or_else(PoisonError::into_inner);
    let mut automation = ptr::null_mut();
    // SAFETY: the system is told of this thread first and left last, if it
    // took it. The object is released once, after its last use.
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
        let told = (made >= 0 && !automation.is_null())
            .then(|| use_it(automation))
            .flatten();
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
