//! Which graphics card is worth asking. A notebook often has two, and the
//! first is the one that saves power.
#![allow(unsafe_code)]

use std::ffi::c_void;
use std::ptr;
use windows_sys::core::{GUID, HRESULT};

static FACTORY: GUID = GUID::from_u128(0x770aae78_f26f_4dba_a829_253c83d1b387);

// The places of the functions in the tables of their interfaces, which the
// system never changes.
const RELEASE: usize = 2;
const DESCRIBE: usize = 10;
const ADAPTER: usize = 12;

/// The models that listen take two of them, and the screen needs some too.
const ENOUGH: u64 = 3_500_000_000;
/// It is worked out by the processor.
const IS_NONE: u32 = 2;

/// What the system tells of a card.
#[repr(C)]
#[derive(Default)]
struct About {
    name: [[u16; 32]; 4],
    maker: [u32; 4],
    own_memory: usize,
    own_system_memory: usize,
    shared_memory: usize,
    id: [u32; 2],
    flags: u32,
}

#[link(name = "dxgi")]
unsafe extern "system" {
    fn CreateDXGIFactory1(kind: *const GUID, factory: *mut *mut c_void) -> HRESULT;
}

/// A graphics card with memory of its own.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Card {
    /// Its place among those of the system.
    pub(crate) place: i32,
    bytes: u64,
}

impl Card {
    /// The best there is; `None` when it is not up to Phoenix's models.
    pub fn good() -> Option<Self> {
        best(cards())
    }
}

fn best(cards: Vec<Card>) -> Option<Card> {
    cards
        .into_iter()
        .filter(|card| card.bytes >= ENOUGH)
        .max_by_key(|card| card.bytes)
}

struct Object(*mut c_void);

impl Object {
    /// SAFETY: `F` has to be the type of the function at that place.
    unsafe fn function<F: Copy>(&self, place: usize) -> F {
        const { assert!(size_of::<F>() == size_of::<*const c_void>()) };
        unsafe {
            *(*self.0.cast::<*const *const c_void>())
                .add(place)
                .cast::<F>()
        }
    }
}

impl Drop for Object {
    fn drop(&mut self) {
        type Release = unsafe extern "system" fn(*mut c_void) -> u32;
        if !self.0.is_null() {
            // SAFETY: it was handed to us, and nobody uses it later.
            unsafe { self.function::<Release>(RELEASE)(self.0) };
        }
    }
}

fn cards() -> Vec<Card> {
    type Adapter = unsafe extern "system" fn(*mut c_void, u32, *mut *mut c_void) -> HRESULT;
    type Describe = unsafe extern "system" fn(*mut c_void, *mut About) -> HRESULT;
    let mut factory = Object(ptr::null_mut());
    // SAFETY: the place that is written to is ours.
    if unsafe { CreateDXGIFactory1(&raw const FACTORY, &raw mut factory.0) } < 0 {
        return Vec::new();
    }
    let mut cards = Vec::new();
    for place in 0.. {
        let mut adapter = Object(ptr::null_mut());
        let mut about = About::default();
        // SAFETY: the places in the tables are those of these functions, and
        // each object was made by the call before it.
        unsafe {
            if factory.function::<Adapter>(ADAPTER)(factory.0, place, &raw mut adapter.0) < 0 {
                break;
            }
            if adapter.function::<Describe>(DESCRIBE)(adapter.0, &raw mut about) < 0 {
                continue;
            }
        }
        if about.flags & IS_NONE == 0 {
            cards.push(Card {
                place: place as i32,
                bytes: about.own_memory as u64,
            });
        }
    }
    cards
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn card_with_the_most_memory_is_asked_and_a_small_one_never() {
        let card = |place, gigabytes: u64| Card {
            place,
            bytes: gigabytes << 30,
        };
        assert_eq!(best(vec![card(0, 1)]), None);
        assert_eq!(best(vec![card(0, 4), card(1, 8)]), Some(card(1, 8)));
        // What there is here differs from one computer to the next.
        assert_eq!(best(cards()), Card::good());
    }
}
