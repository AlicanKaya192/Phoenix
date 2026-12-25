//! The programs of the start menu, by the names the user sees there.

use crate::desktop::{function, start};
use crate::microphone::{Object, ThreadInCom, told};
use std::ffi::c_void;
use std::io;
use std::ptr;
use windows_sys::Win32::System::Com::CoTaskMemFree;
use windows_sys::Win32::UI::Shell::{
    FOLDERID_AppsFolder, SHGetKnownFolderItem, SIGDN, SIGDN_NORMALDISPLAY,
    SIGDN_PARENTRELATIVEPARSING,
};
use windows_sys::core::{GUID, HRESULT};

const ITEM_INTERFACE: GUID = GUID::from_u128(0x43826d1e_e718_42ee_bc55_a1e261c37bfe);
const LIST_INTERFACE: GUID = GUID::from_u128(0x70629033_e363_4a28_a567_0db78006e6d7);
const LIST_OF_ITS_ITEMS: GUID = GUID::from_u128(0x94f60519_2850_4924_aa5a_d15e84868039);

// The places of the functions in the tables of their interfaces, which the
// system never changes.
const AS_ANOTHER: usize = 3;
const NAME: usize = 5;
const NEXT: usize = 3;

/// Nobody has more; a folder that never ends is none.
const MOST: usize = 5_000;
const LONGEST_NAME: usize = 2_000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InstalledProgram {
    pub name: String,
    /// What the system knows it by.
    pub id: String,
}

pub fn installed_programs() -> io::Result<Vec<InstalledProgram>> {
    type AsAnother = unsafe extern "system" fn(
        *mut c_void,
        *mut c_void,
        *const GUID,
        *const GUID,
        *mut *mut c_void,
    ) -> HRESULT;
    type Next = unsafe extern "system" fn(*mut c_void, u32, *mut *mut c_void, *mut u32) -> HRESULT;
    let _thread = ThreadInCom::enter();
    let mut folder = Object(ptr::null_mut());
    let mut list = Object(ptr::null_mut());
    // SAFETY: the places in the tables are those of these functions, each
    // object was made by the call before it, and every place that is written
    // is valid.
    #[allow(unsafe_code)]
    unsafe {
        told(SHGetKnownFolderItem(
            &FOLDERID_AppsFolder,
            0,
            ptr::null_mut(),
            &ITEM_INTERFACE,
            &raw mut folder.0,
        ))?;
        let as_another: AsAnother = function(folder.0, AS_ANOTHER);
        told(as_another(
            folder.0,
            ptr::null_mut(),
            &LIST_OF_ITS_ITEMS,
            &LIST_INTERFACE,
            &raw mut list.0,
        ))?;
    }
    let mut programs = Vec::new();
    while programs.len() < MOST {
        let mut item = Object(ptr::null_mut());
        // SAFETY: as above; one is asked for, and room is there for one.
        #[allow(unsafe_code)]
        let gave = unsafe {
            let next: Next = function(list.0, NEXT);
            next(list.0, 1, &raw mut item.0, ptr::null_mut())
        };
        told(gave)?;
        if gave != 0 || item.0.is_null() {
            break;
        }
        if let (Some(name), Some(id)) = (
            name_of(&item, SIGDN_NORMALDISPLAY),
            name_of(&item, SIGDN_PARENTRELATIVEPARSING),
        ) {
            programs.push(InstalledProgram { name, id });
        }
    }
    Ok(programs)
}

fn name_of(item: &Object, kind: SIGDN) -> Option<String> {
    type Name = unsafe extern "system" fn(*mut c_void, SIGDN, *mut *mut u16) -> HRESULT;
    let mut text = ptr::null_mut();
    // SAFETY: the name ends in a zero, is ours, and is given back once.
    #[allow(unsafe_code)]
    unsafe {
        let name: Name = function(item.0, NAME);
        if name(item.0, kind, &raw mut text) < 0 || text.is_null() {
            return None;
        }
        let units: Vec<u16> = (0..LONGEST_NAME)
            .map(|at| text.add(at).read())
            .take_while(|unit| *unit != 0)
            .collect();
        CoTaskMemFree(text.cast());
        Some(String::from_utf16_lossy(&units))
    }
}

/// Opens it as a click in the start menu does.
pub fn open_installed(program: &InstalledProgram) -> io::Result<()> {
    start(&format!("shell:AppsFolder\\{}", program.id))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn programs_of_the_start_menu_have_a_name_and_something_to_open_them_by() {
        let programs = installed_programs().expect("the start menu is read");
        assert!(!programs.is_empty());
        for program in programs {
            assert!(!program.name.is_empty() && !program.id.is_empty());
        }
    }
}
