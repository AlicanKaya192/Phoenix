//! A site that is open already is not opened once more: its window comes to
//! the front, and from its first page the next one is gone to in the same tab.

use crate::at_once::Browser;
use phoenix_platform::{
    Key, OpenWindow, bring_to_front, is_in_front, open_windows, press, type_text,
};
use std::io;
use std::path::Path;
use std::thread;
use std::time::Duration;

/// The first pages, with what stands in the title of every page there.
const SITES: &[(&str, &str)] = &[
    ("https://www.youtube.com/", "YouTube"),
    ("https://mail.google.com/", "Gmail"),
    ("https://drive.google.com/", "Google Drive"),
    ("https://www.google.com/maps", "Google Maps"),
    ("https://github.com/", "GitHub"),
    ("https://web.whatsapp.com/", "WhatsApp"),
    ("https://www.instagram.com/", "Instagram"),
    ("https://www.linkedin.com/", "LinkedIn"),
    ("https://www.twitch.tv/", "Twitch"),
    ("https://www.netflix.com/", "Netflix"),
];
/// A browser has the address chosen by then, or the page asked for.
const TAKES: Duration = Duration::from_millis(80);

/// How the page is come to without another tab.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Way {
    /// The user has it open; it only has to be seen.
    Forward(isize),
    /// Nothing is lost on the first page of the site when it is left.
    OnFrom(isize),
}

/// Whether the page is in front now; `false` leaves it to be opened anew.
pub fn went_on_there(address: &str, browser: Option<Browser>) -> bool {
    match way_to(address, browser, &open_windows()) {
        Some(Way::Forward(window)) => bring_to_front(window).is_ok(),
        Some(Way::OnFrom(window)) => go_to(window, address).unwrap_or(false),
        None => false,
    }
}

fn way_to(address: &str, browser: Option<Browser>, windows: &[OpenWindow]) -> Option<Way> {
    let (first_page, site) = SITES
        .iter()
        .find(|(first_page, _)| address.starts_with(first_page))?;
    let mut open = windows
        .iter()
        .filter_map(|window| Some((window.handle, page_in(window, browser)?)));
    if address == *first_page {
        let is_there = |page: &str| parts(page).any(|part| is_named(part, site));
        return open
            .find(|(_, page)| is_there(page))
            .map(|(window, _)| Way::Forward(window));
    }
    let is_first_page = |page: &str| {
        let mut parts = parts(page);
        parts.next().is_some_and(|part| is_named(part, site))
            && !parts.any(|part| is_named(part, site))
    };
    open.find(|(_, page)| is_first_page(page))
        .map(|(window, _)| Way::OnFrom(window))
}

/// The title of the page in a browser's window. A site that was installed as
/// a program has a window without the browser's name, and no place for an
/// address.
fn page_in(window: &OpenWindow, wanted: Option<Browser>) -> Option<&str> {
    let is_program = |browser: &Browser| {
        window.program.file_name().is_some_and(|name| {
            Path::new(name)
                .as_os_str()
                .eq_ignore_ascii_case(browser.program())
        })
    };
    let browser = Browser::ALL
        .into_iter()
        .filter(|browser| wanted.is_none_or(|wanted| wanted == *browser))
        .find(is_program)?;
    let (page, end) = window
        .title
        .rsplit_once(" - ")
        .or_else(|| window.title.rsplit_once(" — "))?;
    end.contains(browser.title()).then_some(page)
}

fn parts(page: &str) -> impl Iterator<Item = &str> {
    page.split(" - ").map(str::trim)
}

/// Edge counts the other tabs behind the name, and a site what is new there
/// before it: "(3) YouTube and 2 more pages".
fn is_named(part: &str, site: &str) -> bool {
    let part = part
        .strip_prefix('(')
        .and_then(|rest| rest.split_once(") "))
        .filter(|(count, _)| count.starts_with(|it: char| it.is_ascii_digit()))
        .map_or(part, |(_, name)| name);
    part.strip_prefix(site).is_some_and(|rest| {
        let more = [" and ", " ve "]
            .iter()
            .find_map(|word| rest.strip_prefix(word));
        rest.is_empty() || more.is_some_and(|it| it.starts_with(|it: char| it.is_ascii_digit()))
    })
}

/// Whether the address was gone to. The user may turn to another window at
/// any time, and nothing of this is for that one.
fn go_to(window: isize, address: &str) -> io::Result<bool> {
    let key = |name| Key::named(name).ok_or_else(|| io::Error::other("no such key"));
    bring_to_front(window)?;
    press(&[key("Ctrl")?, key("L")?])?;
    thread::sleep(TAKES);
    if !is_in_front(window) {
        return Ok(false);
    }
    type_text(window, address, &|_| Ok(()))?;
    // What the browser adds from other addresses it knows is not wanted.
    press(&[key("Delete")?])?;
    thread::sleep(TAKES);
    if !is_in_front(window) {
        return Ok(false);
    }
    press(&[Key::ENTER])?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOME: &str = "https://www.youtube.com/";
    const SEARCH: &str = "https://www.youtube.com/results?search_query=doomsday";

    fn windows(all: &[(&str, &str)]) -> Vec<OpenWindow> {
        (1..)
            .zip(all)
            .map(|(handle, (program, title))| OpenWindow {
                handle,
                title: (*title).to_owned(),
                program: format!(r"C:\Program Files\{program}").into(),
            })
            .collect()
    }

    #[test]
    fn site_that_is_open_only_comes_to_the_front() {
        for (program, title) in [
            ("chrome.exe", "YouTube - Google Chrome"),
            ("Brave.exe", "(3) YouTube - Brave"),
            ("chrome.exe", "Doomsday Trailer - YouTube - Google Chrome"),
            (
                "msedge.exe",
                "YouTube and 2 more pages - Personal - Microsoft\u{200b} Edge",
            ),
            ("firefox.exe", "YouTube — Mozilla Firefox"),
        ] {
            let open = windows(&[("notepad.exe", "YouTube - Notepad"), (program, title)]);
            assert_eq!(way_to(HOME, None, &open), Some(Way::Forward(2)), "{title}");
        }
    }

    #[test]
    fn another_page_is_gone_to_only_from_the_first_one_of_the_site() {
        let open = windows(&[
            ("chrome.exe", "Doomsday Trailer - YouTube - Google Chrome"),
            ("chrome.exe", "YouTube - YouTube - Google Chrome"),
            ("chrome.exe", "(1) YouTube - Google Chrome"),
        ]);
        assert_eq!(way_to(SEARCH, None, &open), Some(Way::OnFrom(3)));
        // Whoever watches something keeps it.
        assert_eq!(way_to(SEARCH, None, &open[..2]), None);
    }

    #[test]
    fn page_is_opened_anew_where_it_is_not_sure_that_it_is_there() {
        for (program, title) in [
            ("chrome.exe", "Google - Google Chrome"),
            ("chrome.exe", "How YouTube works - Google Chrome"),
            ("chrome.exe", "YouTube Music - Google Chrome"),
            // Installed as a program: it has no place for an address.
            ("msedge.exe", "YouTube"),
            ("notepad.exe", "YouTube - Google Chrome"),
        ] {
            let open = windows(&[(program, title)]);
            assert_eq!(way_to(HOME, None, &open), None, "{title}");
            assert_eq!(way_to(SEARCH, None, &open), None, "{title}");
        }
        let open = windows(&[("chrome.exe", "YouTube - Google Chrome")]);
        assert_eq!(way_to("https://example.com/", None, &open), None);
        assert_eq!(way_to(HOME, Some(Browser::Brave), &open), None);
        assert_eq!(
            way_to(HOME, Some(Browser::Chrome), &open),
            Some(Way::Forward(1))
        );
    }
}
