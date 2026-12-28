//! What stands at a point of the screen, as programs tell it to screen
//! readers (UI Automation).

use super::{Area, TruePixels};
use std::ffi::c_void;
use std::ptr;
use std::sync::{Mutex, PoisonError, mpsc};
use std::thread;
use std::time::{Duration, Instant};
use windows_sys::Win32::Foundation::{HWND, POINT, RECT, SysFreeString, SysStringLen};
use windows_sys::Win32::System::Com::{
    CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoUninitialize,
};
use windows_sys::core::{BOOL, BSTR, GUID, HRESULT};

const AUTOMATION: GUID = GUID::from_u128(0xff48dba4_60ef_4201_aa87_54103eef594e);
const AUTOMATION_INTERFACE: GUID = GUID::from_u128(0x30cbe57d_d9d0_452a_ab13_7ac5ac4825ee);

// The places of the functions in the tables of their interfaces, which the
// system never changes.
const KEEP: usize = 1;
const RELEASE: usize = 2;
const ELEMENT_FROM_HANDLE: usize = 6;
const ELEMENT_FROM_POINT: usize = 7;
const GET_FOCUSED_ELEMENT: usize = 8;
const CONTROL_VIEW_WALKER: usize = 14;
const CREATE_CACHE_REQUEST: usize = 20;
const CREATE_TRUE_CONDITION: usize = 21;
const FIND_ALL: usize = 6;
const FIND_ALL_BUILD_CACHE: usize = 8;
const ADD_PROPERTY: usize = 3;
const PARENT_ELEMENT: usize = 3;
const CURRENT_CONTROL_TYPE: usize = 21;
const CURRENT_NAME: usize = 23;
const CURRENT_IS_PASSWORD: usize = 35;
const CURRENT_BOUNDING_RECTANGLE: usize = 43;
const CACHED_CONTROL_TYPE: usize = 53;
const CACHED_NAME: usize = 55;
const CACHED_IS_PASSWORD: usize = 67;
const CACHED_IS_OFFSCREEN: usize = 70;
const CACHED_BOUNDING_RECTANGLE: usize = 75;
const ARRAY_LENGTH: usize = 3;
const ARRAY_ELEMENT: usize = 4;

/// `UIA_IsPasswordPropertyId`.
const IS_PASSWORD: i32 = 30_019;
/// `UIA_IsOffscreenPropertyId`.
const IS_OFFSCREEN: i32 = 30_022;
/// What is told of each part at once: where it is, its kind, its name,
/// whether it hides what is typed, and whether it is out of sight.
const TOLD: [i32; 5] = [30_001, 30_003, 30_005, IS_PASSWORD, IS_OFFSCREEN];
/// `TreeScope_Children`.
const CHILDREN: i32 = 2;
/// `TreeScope_Subtree`.
const WHOLE_TREE: i32 = 7;
/// A program with a very large page may take long to tell of all of it.
const TELLS_WITHIN: Duration = Duration::from_secs(4);
/// For what lies outside the window, from the beginning.
const OUTSIDE_WITHIN: Duration = Duration::from_millis(250);
const MOST_NAMED: usize = 1_500;
/// The most parts of a window that are asked for the one at a point, and how
/// long they are asked.
const MOST_PARTS: i32 = 1_500;
const PARTS_TELL_WITHIN: Duration = Duration::from_millis(700);

// `UIA_…ControlTypeId`: what holds other parts, and what only adorns one.
const WINDOW: i32 = 50_032;
const HOLDERS: [i32; 4] = [50_025, 50_026, WINDOW, 50_033];
/// How far above its picture a button may be.
const MOST_STEPS_UP: usize = 3;
const IMAGE: i32 = 50_006;
const TEXT: i32 = 50_020;
const ADORNS: [i32; 2] = [IMAGE, TEXT];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Element {
    /// What a screen reader would say; may be empty.
    pub name: String,
    /// The number the system gives the kind (`UIA_ButtonControlTypeId`…).
    pub kind: i32,
    /// What is typed there is hidden.
    pub is_password: bool,
}

impl Element {
    /// It holds other parts, and does nothing itself.
    pub fn is_holder(&self) -> bool {
        HOLDERS.contains(&self.kind)
    }

    pub fn is_window(&self) -> bool {
        self.kind == WINDOW
    }
}

/// So often a point is asked about until two answers are the same.
const MOST_ASKED: usize = 4;

/// `None` when nothing there tells of itself.
///
/// Browsers, and programs made with one, answer the first time with what they
/// guess stands there, and with what does from the second time on.
pub fn element_at(x: i32, y: i32) -> Option<Element> {
    let mut last = answer_at(x, y);
    for _ in 1..MOST_ASKED {
        let now = answer_at(x, y);
        if now == last {
            break;
        }
        last = now;
    }
    last
}

/// Newer programs answer with the nameless frame all their parts are in;
/// then the parts themselves are asked. Or with the nameless picture on a
/// button; then the button is.
fn answer_at(x: i32, y: i32) -> Option<Element> {
    type FromPoint = unsafe extern "system" fn(*mut c_void, POINT, *mut *mut c_void) -> HRESULT;
    let _pixels = TruePixels::on_this_thread();
    with_automation(|automation| {
        let mut element = ptr::null_mut();
        // SAFETY: the place in the table is that of this function, and the
        // element it found is released once, after its last use.
        #[allow(unsafe_code)]
        unsafe {
            let from_point: FromPoint = function(automation, ELEMENT_FROM_POINT);
            let found = from_point(automation, POINT { x, y }, &raw mut element) >= 0;
            let told = (found && !element.is_null())
                .then(|| read(element))
                .flatten()
                .map(|outer| {
                    if !outer.name.trim().is_empty() {
                        outer
                    } else if HOLDERS.contains(&outer.kind) {
                        innermost(outer, parts_at(automation, element, (x, y)))
                    } else if ADORNS.contains(&outer.kind) {
                        adorned(outer, above(automation, element))
                    } else {
                        outer
                    }
                });
            release(element);
            told
        }
    })
}

/// The smallest part at the point, or what it adorns: the picture on a button
/// stands for the button. A part without a name that is neither stays without
/// one, whatever it lies in.
fn innermost(outer: Element, mut parts: Vec<(Element, Area)>) -> Element {
    parts.sort_by_key(|(_, area)| u64::from(area.width) * u64::from(area.height));
    parts
        .into_iter()
        .map(|(element, _)| element)
        .find(|element| !element.name.trim().is_empty() || !ADORNS.contains(&element.kind))
        .unwrap_or(outer)
}

/// What the nameless picture is on, of the parts it lies in, from the inside.
/// A frame says nothing of it: its name is that of the whole window.
fn adorned(picture: Element, above: Vec<Element>) -> Element {
    above
        .into_iter()
        .find(|element| !element.name.trim().is_empty() || !ADORNS.contains(&element.kind))
        .filter(|element| !HOLDERS.contains(&element.kind))
        .unwrap_or(picture)
}

/// The parts `element` lies in, from the inside, as far as a button may be.
///
/// # Safety
/// `automation` and `element` are the interfaces of those names.
#[allow(unsafe_code)]
unsafe fn above(automation: *mut c_void, element: *mut c_void) -> Vec<Element> {
    type GetWalker = unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> HRESULT;
    type GetParent =
        unsafe extern "system" fn(*mut c_void, *mut c_void, *mut *mut c_void) -> HRESULT;
    let mut walker = ptr::null_mut();
    let mut parents = Vec::new();
    let mut found = Vec::new();
    // SAFETY: the places in the tables are those of these functions; the
    // walker and each parent are released once, after their last use.
    unsafe {
        let get_walker: GetWalker = function(automation, CONTROL_VIEW_WALKER);
        if get_walker(automation, &raw mut walker) >= 0 && !walker.is_null() {
            let get_parent: GetParent = function(walker, PARENT_ELEMENT);
            let mut below = element;
            while found.len() < MOST_STEPS_UP {
                let mut parent = ptr::null_mut();
                if get_parent(walker, below, &raw mut parent) < 0 || parent.is_null() {
                    break;
                }
                parents.push(parent);
                let Some(told) = read(parent) else { break };
                found.push(told);
                below = parent;
            }
        }
        for parent in parents {
            release(parent);
        }
        release(walker);
    }
    found
}

/// What of `element` lies at the point; nothing when that takes too long.
///
/// # Safety
/// `automation` and `element` are the interfaces of those names.
#[allow(unsafe_code)]
unsafe fn parts_at(
    automation: *mut c_void,
    element: *mut c_void,
    (x, y): (i32, i32),
) -> Vec<(Element, Area)> {
    type Condition = unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> HRESULT;
    let began = Instant::now();
    let mut condition = ptr::null_mut();
    let mut parts = Vec::new();
    // SAFETY: the place in the table is that of this function; the condition
    // is released once.
    unsafe {
        let make: Condition = function(automation, CREATE_TRUE_CONDITION);
        if make(automation, &raw mut condition) >= 0 && !condition.is_null() {
            let all_told = each_below(element, condition, MOST_PARTS, |part| {
                if let Some(area) = area_of(part).filter(|area| area.holds(x, y)) {
                    // What does not tell of itself is no less there.
                    let silent = || Element {
                        name: String::new(),
                        kind: 0,
                        is_password: true,
                    };
                    parts.push((read(part).unwrap_or_else(silent), area));
                }
                began.elapsed() < PARTS_TELL_WITHIN
            });
            if !all_told {
                parts.clear();
            }
        }
        release(condition);
    }
    parts
}

/// Hands each part below `element` that meets the condition to `look`, until
/// that says `false`; whether it never did.
///
/// # Safety
/// `element` and `condition` are the interfaces of those names.
#[allow(unsafe_code)]
unsafe fn each_below(
    element: *mut c_void,
    condition: *mut c_void,
    most: i32,
    look: impl FnMut(*mut c_void) -> bool,
) -> bool {
    type FindAll =
        unsafe extern "system" fn(*mut c_void, i32, *mut c_void, *mut *mut c_void) -> HRESULT;
    let mut found = ptr::null_mut();
    // SAFETY: the places in the tables are those of these functions, every
    // place that is written is valid, and each object is released once.
    unsafe {
        let find_all: FindAll = function(element, FIND_ALL);
        if find_all(element, WHOLE_TREE, condition, &raw mut found) < 0 || found.is_null() {
            return false;
        }
        let all_told = each_in(found, most, look);
        release(found);
        all_told
    }
}

/// The same for each of a list of elements.
///
/// # Safety
/// `found` is an `IUIAutomationElementArray`.
#[allow(unsafe_code)]
unsafe fn each_in(
    found: *mut c_void,
    most: i32,
    mut look: impl FnMut(*mut c_void) -> bool,
) -> bool {
    type Length = unsafe extern "system" fn(*mut c_void, *mut i32) -> HRESULT;
    type Get = unsafe extern "system" fn(*mut c_void, i32, *mut *mut c_void) -> HRESULT;
    let mut length = 0;
    // SAFETY: as above.
    unsafe {
        let get_length: Length = function(found, ARRAY_LENGTH);
        let get: Get = function(found, ARRAY_ELEMENT);
        let mut goes_on = get_length(found, &raw mut length) >= 0;
        for at in 0..length.min(most) {
            let mut part = ptr::null_mut();
            if goes_on && get(found, at, &raw mut part) >= 0 && !part.is_null() {
                goes_on = look(part);
                release(part);
            }
        }
        goes_on && length <= most
    }
}

/// # Safety
/// `element` is an `IUIAutomationElement`.
#[allow(unsafe_code)]
unsafe fn area_of(element: *mut c_void) -> Option<Area> {
    // SAFETY: that is the place of the function.
    unsafe { area_by(element, CURRENT_BOUNDING_RECTANGLE) }
}

/// # Safety
/// As above; `place_in_table` is that of a function that tells of the place.
#[allow(unsafe_code)]
unsafe fn area_by(element: *mut c_void, place_in_table: usize) -> Option<Area> {
    type Rectangle = unsafe extern "system" fn(*mut c_void, *mut RECT) -> HRESULT;
    let mut place = RECT::default();
    // SAFETY: the place in the table is that of this function, and `place`
    // is valid.
    unsafe {
        let rectangle: Rectangle = function(element, place_in_table);
        (rectangle(element, &raw mut place) >= 0)
            .then(|| Area::of(&place))
            .flatten()
    }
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

/// What of a window is to be seen.
#[derive(Debug, Default)]
pub struct Inside {
    /// The parts with a name, in the order the program has them in, with
    /// their places on the screen.
    pub named: Vec<(Element, Area)>,
    /// Where what is typed is hidden.
    pub hidden: Vec<Area>,
}

/// `None` when the program does not tell in time; it is asked from a thread
/// of its own, for a program that hangs would hold up the caller as well.
pub fn inside(window: isize) -> Option<Inside> {
    let (tell, told) = mpsc::channel();
    thread::spawn(move || {
        let _pixels = TruePixels::on_this_thread();
        let _ = tell.send(ask_inside(window));
    });
    told.recv_timeout(TELLS_WITHIN).ok().flatten()
}

fn ask_inside(window: isize) -> Option<Inside> {
    type FromHandle = unsafe extern "system" fn(*mut c_void, HWND, *mut *mut c_void) -> HRESULT;
    type Make = unsafe extern "system" fn(*mut c_void, *mut *mut c_void) -> HRESULT;
    type Add = unsafe extern "system" fn(*mut c_void, i32) -> HRESULT;
    let whole = super::area_of(window)?;
    with_automation(|automation| {
        let mut root = ptr::null_mut();
        let (mut condition, mut request) = (ptr::null_mut(), ptr::null_mut());
        // SAFETY: see `with_automation`; the places in the tables are those
        // of these functions, and each object is released once, the root by
        // the walk.
        #[allow(unsafe_code)]
        unsafe {
            let from_handle: FromHandle = function(automation, ELEMENT_FROM_HANDLE);
            let make: Make = function(automation, CREATE_TRUE_CONDITION);
            let new_request: Make = function(automation, CREATE_CACHE_REQUEST);
            let ready = from_handle(automation, window as HWND, &raw mut root) >= 0
                && !root.is_null()
                && make(automation, &raw mut condition) >= 0
                && !condition.is_null()
                && new_request(automation, &raw mut request) >= 0
                && !request.is_null()
                && TOLD.iter().all(|it| {
                    let add: Add = function(request, ADD_PROPERTY);
                    add(request, *it) >= 0
                });
            let seen = if ready {
                walk(root, condition, request, &whole)
            } else {
                release(root);
                None
            };
            release(request);
            release(condition);
            seen
        }
    })
}

/// Goes down from `root`, step by step, and leaves for the end whatever lies
/// outside the window: a long chat keeps twenty thousand parts of which two
/// hundred are to be seen, and to be told of all takes four seconds. What
/// lies outside may still hold something that does not, so it is gone through
/// as long as that takes no time.
///
/// # Safety
/// The three are the interfaces of those names; `root` is released here.
#[allow(unsafe_code)]
unsafe fn walk(
    root: *mut c_void,
    condition: *mut c_void,
    request: *mut c_void,
    window: &Area,
) -> Option<Inside> {
    let began = Instant::now();
    let mut seen = Inside::default();
    let mut within = vec![root];
    let mut outside = Vec::new();
    let mut is_told = true;
    // SAFETY: each part comes from the list of its parent, is asked once, and
    // is released once.
    unsafe {
        // A window may be nothing but one field.
        if read(root).is_some_and(|it| it.is_password) {
            seen.hidden.push(*window);
        }
        while let Some(part) = within.pop().or_else(|| {
            (began.elapsed() < OUTSIDE_WITHIN)
                .then(|| outside.pop())
                .flatten()
        }) {
            if began.elapsed() > TELLS_WITHIN {
                release(part);
                is_told = false;
                break;
            }
            if part != root {
                note(part, window, &mut seen);
            }
            let mut below = children(part, condition, request);
            release(part);
            // The first of them comes off the end first.
            below.reverse();
            for child in below {
                match area_by(child, CACHED_BOUNDING_RECTANGLE) {
                    Some(area) if !area.touches(window) => outside.push(child),
                    _ => within.push(child),
                }
            }
        }
        for part in within.into_iter().chain(outside) {
            release(part);
        }
    }
    is_told.then_some(seen)
}

/// # Safety
/// `part` was found with a request for all of `TOLD`.
#[allow(unsafe_code)]
unsafe fn note(part: *mut c_void, window: &Area, seen: &mut Inside) {
    type GetTruth = unsafe extern "system" fn(*mut c_void, *mut BOOL) -> HRESULT;
    let mut is_offscreen: BOOL = 0;
    // SAFETY: the places in the table are those of these functions.
    unsafe {
        let area = area_by(part, CACHED_BOUNDING_RECTANGLE).filter(|area| area.touches(window));
        let Some(area) = area else { return };
        let Some(element) = read_by(part, CACHED) else {
            return;
        };
        if element.is_password {
            seen.hidden.push(area);
        }
        let get: GetTruth = function(part, CACHED_IS_OFFSCREEN);
        let is_seen = get(part, &raw mut is_offscreen) >= 0 && is_offscreen == 0;
        if is_seen && !element.name.trim().is_empty() && seen.named.len() < MOST_NAMED {
            seen.named.push((element, area));
        }
    }
}

/// What lies directly in `part`, in its order.
///
/// # Safety
/// The three are the interfaces of those names; the caller releases what it
/// is given.
#[allow(unsafe_code)]
unsafe fn children(
    part: *mut c_void,
    condition: *mut c_void,
    request: *mut c_void,
) -> Vec<*mut c_void> {
    type Find = unsafe extern "system" fn(
        *mut c_void,
        i32,
        *mut c_void,
        *mut c_void,
        *mut *mut c_void,
    ) -> HRESULT;
    type Keep = unsafe extern "system" fn(*mut c_void) -> u32;
    let mut found = ptr::null_mut();
    let mut children = Vec::new();
    // SAFETY: the places in the tables are those of these functions; each
    // child is kept beyond the call that shows it.
    unsafe {
        let find: Find = function(part, FIND_ALL_BUILD_CACHE);
        if find(part, CHILDREN, condition, request, &raw mut found) >= 0 && !found.is_null() {
            each_in(found, i32::MAX, |child| {
                let keep: Keep = function(child, KEEP);
                keep(child);
                children.push(child);
                true
            });
        }
        release(found);
    }
    children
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
    // SAFETY: the element is one.
    unsafe { read_by(element, CURRENT) }
}

/// Where the functions are that tell of an element: its kind, its name, and
/// whether it hides what is typed. As it is now, or as it was asked for.
type Places = [usize; 3];
const CURRENT: Places = [CURRENT_CONTROL_TYPE, CURRENT_NAME, CURRENT_IS_PASSWORD];
const CACHED: Places = [CACHED_CONTROL_TYPE, CACHED_NAME, CACHED_IS_PASSWORD];

/// # Safety
/// As above; with `CACHED` it was found together with what it tells.
#[allow(unsafe_code)]
unsafe fn read_by(
    element: *mut c_void,
    [kind_at, name_at, password_at]: Places,
) -> Option<Element> {
    type GetText = unsafe extern "system" fn(*mut c_void, *mut BSTR) -> HRESULT;
    type GetNumber = unsafe extern "system" fn(*mut c_void, *mut i32) -> HRESULT;
    let mut name: BSTR = ptr::null();
    let mut kind = 0;
    let mut is_password: BOOL = 0;
    // SAFETY: the places in the table are those of these functions, each
    // place that is written is valid, and the text is freed once.
    unsafe {
        let get_name: GetText = function(element, name_at);
        let get_kind: GetNumber = function(element, kind_at);
        let get_password: GetNumber = function(element, password_at);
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
pub(crate) unsafe fn function<F: Copy>(object: *mut c_void, place: usize) -> F {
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
pub(crate) unsafe fn release(object: *mut c_void) {
    type Release = unsafe extern "system" fn(*mut c_void) -> u32;
    if !object.is_null() {
        // SAFETY: every interface has `Release` at this place.
        unsafe {
            let release: Release = function(object, RELEASE);
            release(object);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const BUTTON: i32 = 50_000;
    const GROUP: i32 = 50_026;
    const PANE: i32 = 50_033;

    fn element(name: &str, kind: i32) -> Element {
        Element {
            name: name.to_owned(),
            kind,
            is_password: false,
        }
    }

    fn part(name: &str, kind: i32, width: u32) -> (Element, Area) {
        let area = Area {
            left: 0,
            top: 0,
            width,
            height: 10,
        };
        (element(name, kind), area)
    }

    #[test]
    fn nameless_picture_is_the_button_it_lies_on_but_never_its_window() {
        let named = |above: Vec<Element>| adorned(element("", IMAGE), above).name;
        let window = || element("Adsız - Paint", WINDOW);

        assert_eq!(named(vec![element("Kalem", BUTTON), window()]), "Kalem");
        assert_eq!(
            named(vec![element("", IMAGE), element("Kalem", BUTTON)]),
            "Kalem"
        );
        // A button that keeps its name to itself may do anything.
        assert_eq!(
            named(vec![element("", BUTTON), element("Araçlar", 50_026)]),
            ""
        );
        assert_eq!(named(vec![window()]), "");
        assert_eq!(named(vec![]), "");
    }

    #[test]
    fn smallest_part_is_meant_and_a_picture_stands_for_what_it_is_on() {
        let named = |parts| innermost(element("", PANE), parts).name;
        let tools = || part("Araçlar", GROUP, 90);

        assert_eq!(named(vec![tools(), part("Tuval", GROUP, 50)]), "Tuval");
        let pen = vec![tools(), part("", IMAGE, 5), part("Kalem", BUTTON, 9)];
        assert_eq!(named(pen), "Kalem");
        // The group's name would hide that nobody says what the button does.
        let unnamed = vec![tools(), part("", IMAGE, 5), part("", BUTTON, 9)];
        assert_eq!(named(unnamed), "");
        assert_eq!(named(Vec::new()), "");
    }
}
