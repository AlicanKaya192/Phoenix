//! What the clock on the wall shows, as the system's time zone has it.

/// By how many seconds the local clock is ahead of UTC at a moment, given in
/// milliseconds since the Unix epoch; summer time counts. `None` when the
/// system does not say.
pub fn utc_offset_secs(at_ms: u64) -> Option<i32> {
    platform::utc_offset_secs(i64::try_from(at_ms / 1000).ok()?)
}

#[cfg(windows)]
mod platform {
    use std::ptr;
    use windows_sys::Win32::Foundation::{FILETIME, SYSTEMTIME};
    use windows_sys::Win32::System::Time::{
        DYNAMIC_TIME_ZONE_INFORMATION, FileTimeToSystemTime, SystemTimeToFileTime,
        SystemTimeToTzSpecificLocalTimeEx,
    };

    /// From 1601, where the system begins to count, to 1970.
    const EPOCH_SECS: i64 = 11_644_473_600;
    const TICKS_A_SECOND: i64 = 10_000_000;

    pub fn utc_offset_secs(at_secs: i64) -> Option<i32> {
        offset_in(ptr::null(), at_secs)
    }

    /// Without a zone the one the user has set counts.
    pub(super) fn offset_in(
        zone: *const DYNAMIC_TIME_ZONE_INFORMATION,
        at_secs: i64,
    ) -> Option<i32> {
        let ticks = u64::try_from((at_secs + EPOCH_SECS).checked_mul(TICKS_A_SECOND)?).ok()?;
        let at = FILETIME {
            dwLowDateTime: (ticks & u64::from(u32::MAX)) as u32,
            dwHighDateTime: (ticks >> u32::BITS) as u32,
        };
        let (mut utc, mut local) = (SYSTEMTIME::default(), SYSTEMTIME::default());
        let mut shown = FILETIME::default();
        // SAFETY: every place read holds a value, every place written is
        // valid, and the zone is one or none.
        #[allow(unsafe_code)]
        let is_told = unsafe {
            FileTimeToSystemTime(&raw const at, &raw mut utc) != 0
                && SystemTimeToTzSpecificLocalTimeEx(zone, &raw const utc, &raw mut local) != 0
                && SystemTimeToFileTime(&raw const local, &raw mut shown) != 0
        };
        let shown = (u64::from(shown.dwHighDateTime) << u32::BITS) | u64::from(shown.dwLowDateTime);
        let ahead = i64::try_from(shown).ok()? / TICKS_A_SECOND - EPOCH_SECS - at_secs;
        is_told.then(|| i32::try_from(ahead).ok()).flatten()
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        use windows_sys::Win32::System::Time::EnumDynamicTimeZoneInformation;

        fn zone(name: &str) -> DYNAMIC_TIME_ZONE_INFORMATION {
            let mut zone = DYNAMIC_TIME_ZONE_INFORMATION::default();
            for index in 0.. {
                // SAFETY: the place written is valid.
                #[allow(unsafe_code)]
                let end = unsafe { EnumDynamicTimeZoneInformation(index, &raw mut zone) };
                assert_eq!(end, 0, "{name} is known to the system");
                let known = String::from_utf16_lossy(&zone.TimeZoneKeyName);
                // What stood there before may follow the end of the name.
                if known.split('\0').next() == Some(name) {
                    break;
                }
            }
            zone
        }

        #[test]
        fn summer_time_counts_from_the_second_it_begins() {
            let berlin = zone("W. Europe Standard Time");
            let offset = |at| offset_in(&raw const berlin, at);
            // 29 March 2026, 01:00 UTC.
            let begins = 1_774_746_000;

            assert_eq!(offset(begins - 1), Some(3_600));
            assert_eq!(offset(begins), Some(7_200));
        }

        #[test]
        fn zone_without_a_full_hour_is_told_to_the_minute() {
            let india = zone("India Standard Time");
            assert_eq!(offset_in(&raw const india, 1_774_746_000), Some(19_800));
        }
    }
}

#[cfg(unix)]
mod platform {
    use std::mem::MaybeUninit;

    pub fn utc_offset_secs(at_secs: i64) -> Option<i32> {
        let at = libc::time_t::try_from(at_secs).ok()?;
        let mut local = MaybeUninit::<libc::tm>::uninit();
        // SAFETY: both places are valid; the second is read only after the
        // call says that it has written it.
        #[allow(unsafe_code)]
        let local = unsafe {
            if libc::localtime_r(&raw const at, local.as_mut_ptr()).is_null() {
                return None;
            }
            local.assume_init()
        };
        i32::try_from(local.tm_gmtoff).ok()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// No place on earth is further ahead or behind, and none is off by an
    /// odd number of minutes any more.
    #[test]
    fn offset_of_this_computer_is_one_there_is() {
        let offset = utc_offset_secs(1_782_000_000_000).expect("the system knows");

        assert!((-12 * 3600..=14 * 3600).contains(&offset), "{offset}");
        assert_eq!(offset % 900, 0, "{offset}");
    }
}
