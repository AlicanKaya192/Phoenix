//! Locks the computer, as when the user walks away from it.

use std::io;
use windows_sys::Win32::System::Shutdown::LockWorkStation;

/// The system asks for the password again; what is open stays open.
pub fn lock_screen() -> io::Result<()> {
    // SAFETY: the call takes nothing.
    #[allow(unsafe_code)]
    let told = unsafe { LockWorkStation() };
    if told == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}
