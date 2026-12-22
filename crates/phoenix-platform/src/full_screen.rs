//! Whether something fills the screen: a game, a film or a presentation.

/// Whether an app covers the whole screen now, or the user has asked the
/// system for quiet while presenting. Answers `false` where the system
/// offers no such question.
pub fn is_screen_taken() -> bool {
    platform::is_screen_taken()
}

#[cfg(windows)]
mod platform {
    use windows_sys::Win32::Foundation::S_OK;
    use windows_sys::Win32::UI::Shell::{
        QUERY_USER_NOTIFICATION_STATE, QUNS_BUSY, QUNS_PRESENTATION_MODE,
        QUNS_RUNNING_D3D_FULL_SCREEN, SHQueryUserNotificationState,
    };

    pub fn is_screen_taken() -> bool {
        let mut state: QUERY_USER_NOTIFICATION_STATE = 0;
        // SAFETY: `state` is a valid place for the one value the call writes.
        #[allow(unsafe_code)]
        let result = unsafe { SHQueryUserNotificationState(&raw mut state) };
        result == S_OK && takes_the_screen(state)
    }

    fn takes_the_screen(state: QUERY_USER_NOTIFICATION_STATE) -> bool {
        matches!(
            state,
            QUNS_BUSY | QUNS_RUNNING_D3D_FULL_SCREEN | QUNS_PRESENTATION_MODE
        )
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        use windows_sys::Win32::UI::Shell::{
            QUNS_ACCEPTS_NOTIFICATIONS, QUNS_APP, QUNS_NOT_PRESENT, QUNS_QUIET_TIME,
        };

        #[test]
        fn games_films_and_presentations_take_the_screen() {
            for state in [
                QUNS_BUSY,
                QUNS_RUNNING_D3D_FULL_SCREEN,
                QUNS_PRESENTATION_MODE,
            ] {
                assert!(takes_the_screen(state), "{state}");
            }
        }

        #[test]
        fn an_ordinary_desktop_does_not() {
            for state in [
                QUNS_ACCEPTS_NOTIFICATIONS,
                QUNS_QUIET_TIME,
                QUNS_APP,
                QUNS_NOT_PRESENT,
                0,
            ] {
                assert!(!takes_the_screen(state), "{state}");
            }
        }

        #[test]
        fn the_system_answers() {
            // Whatever is on the screen, the question itself must not fail.
            let _ = is_screen_taken();
        }
    }
}

#[cfg(not(windows))]
mod platform {
    pub fn is_screen_taken() -> bool {
        false
    }
}
