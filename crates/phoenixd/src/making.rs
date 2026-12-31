//! The programs things are made in that a skill of Phoenix is about: Blender,
//! Unity and Unreal. Only looked for where their own installers put them;
//! nothing is started.

use phoenix_core::InstalledProgram;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};

const LARGEST_LIST: u64 = 1024 * 1024;

const UNITY_PROGRAM: &str = if cfg!(windows) {
    r"Editor\Unity.exe"
} else if cfg!(target_os = "macos") {
    "Unity.app/Contents/MacOS/Unity"
} else {
    "Editor/Unity"
};
const UNREAL_PROGRAM: &str = if cfg!(windows) {
    r"Engine\Binaries\Win64\UnrealEditor.exe"
} else if cfg!(target_os = "macos") {
    "Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor"
} else {
    "Engine/Binaries/Linux/UnrealEditor"
};

/// What is on this computer. `folder` gives a folder the system names by its
/// variable.
pub fn making_programs(folder: impl Fn(&str) -> Option<PathBuf>) -> Vec<InstalledProgram> {
    [
        ("blender", blender(&folder)),
        ("unity", unity(&folder)),
        ("unreal", unreal(&folder)),
    ]
    .into_iter()
    .map(|(skill, paths)| InstalledProgram {
        skill,
        paths: newest_first(paths),
    })
    .filter(|program| !program.paths.is_empty())
    .collect()
}

fn blender(folder: &impl Fn(&str) -> Option<PathBuf>) -> Vec<PathBuf> {
    let mut found = Vec::new();
    if cfg!(windows) {
        if let Some(programs) = folder("ProgramFiles") {
            found.extend(versions(
                &programs.join("Blender Foundation"),
                "Blender",
                "blender.exe",
            ));
        }
        if let Some(programs) = folder("ProgramFiles(x86)") {
            let steam = programs.join(r"Steam\steamapps\common");
            found.extend(versions(&steam, "Blender", "blender.exe"));
        }
    } else if cfg!(target_os = "macos") {
        let applications = Path::new("/Applications");
        found.extend(versions(applications, "Blender", "Contents/MacOS/Blender"));
    } else {
        // Every way it is installed there puts it on the path.
        let folders = folder("PATH").unwrap_or_default();
        found.extend(
            std::env::split_paths(&folders)
                .map(|folder| folder.join("blender"))
                .find(|path| path.is_file()),
        );
    }
    found
}

fn unity(folder: &impl Fn(&str) -> Option<PathBuf>) -> Vec<PathBuf> {
    let (usual, settings) = if cfg!(windows) {
        (
            folder("ProgramFiles").map(|programs| programs.join(r"Unity\Hub\Editor")),
            folder("APPDATA"),
        )
    } else if cfg!(target_os = "macos") {
        (
            Some(PathBuf::from("/Applications/Unity/Hub/Editor")),
            folder("HOME").map(|home| home.join("Library/Application Support")),
        )
    } else {
        let home = folder("HOME");
        (
            home.as_ref().map(|home| home.join("Unity/Hub/Editor")),
            home.map(|home| home.join(".config")),
        )
    };
    // The other place the user chose in the Hub.
    let chosen = settings
        .and_then(|settings| list_in(&settings.join("UnityHub/secondaryInstallPath.json")))
        .and_then(|chosen| on_this_computer(chosen.as_str()?));
    let shelves = usual.into_iter().chain(chosen);
    shelves
        .flat_map(|shelf| versions(&shelf, "", UNITY_PROGRAM))
        .collect()
}

fn unreal(folder: &impl Fn(&str) -> Option<PathBuf>) -> Vec<PathBuf> {
    let usual = if cfg!(windows) {
        folder("ProgramFiles").map(|programs| programs.join("Epic Games"))
    } else if cfg!(target_os = "macos") {
        Some(PathBuf::from("/Users/Shared/Epic Games"))
    } else {
        None
    };
    // The launcher's own list has those that are elsewhere.
    let listed = folder("ProgramData")
        .and_then(|data| list_in(&data.join("Epic/UnrealEngineLauncher/LauncherInstalled.dat")))
        .map(|list| engines_of(&list))
        .unwrap_or_default();
    usual
        .into_iter()
        .flat_map(|shelf| versions(&shelf, "UE_", UNREAL_PROGRAM))
        .chain(listed)
        .collect()
}

fn engines_of(list: &Value) -> Vec<PathBuf> {
    let installed = list["InstallationList"].as_array();
    installed
        .into_iter()
        .flatten()
        .filter(|one| {
            one["AppName"]
                .as_str()
                .is_some_and(|name| name.starts_with("UE_"))
        })
        .filter_map(|one| on_this_computer(one["InstallLocation"].as_str()?))
        .map(|engine| engine.join(UNREAL_PROGRAM))
        .filter(|program| program.is_file())
        .collect()
}

/// The program in each folder of `shelf` whose name begins with `begins`.
fn versions(shelf: &Path, begins: &str, program: &str) -> Vec<PathBuf> {
    fs::read_dir(shelf)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|entry| entry.file_name().to_string_lossy().starts_with(begins))
        .map(|entry| entry.path().join(program))
        .filter(|path| path.is_file())
        .collect()
}

fn list_in(file: &Path) -> Option<Value> {
    let bytes = phoenix_vault::read_within(file, LARGEST_LIST).ok()??;
    serde_json::from_slice(&bytes).ok()
}

/// Not one on the network: only to look there would call another computer.
fn on_this_computer(path: &str) -> Option<PathBuf> {
    let is_elsewhere = path.starts_with(r"\\") || path.starts_with("//");
    let path = PathBuf::from(path);
    (!is_elsewhere && path.is_absolute()).then_some(path)
}

fn newest_first(mut paths: Vec<PathBuf>) -> Vec<PathBuf> {
    paths.sort_by_cached_key(|path| (numbers_of(path), path.clone()));
    paths.dedup();
    paths.reverse();
    paths
}

/// `Blender 4.10` is newer than `Blender 4.9`.
fn numbers_of(path: &Path) -> Vec<u64> {
    let text = path.to_string_lossy();
    text.split(|sign: char| !sign.is_ascii_digit())
        .filter_map(|digits| digits.parse().ok())
        .collect()
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    fn put(file: PathBuf, text: &str) {
        fs::create_dir_all(file.parent().expect("a folder")).expect("made");
        fs::write(file, text).expect("written");
    }

    fn computer(name: &str) -> PathBuf {
        phoenix_testkit::fresh_dir(&std::env::temp_dir().to_string_lossy(), name)
    }

    fn found(root: &Path) -> Vec<InstalledProgram> {
        making_programs(|name| Some(root.join(name)))
    }

    #[test]
    fn a_computer_without_them_has_none() {
        assert_eq!(found(&computer("phoenix-making-none")), []);
        assert_eq!(making_programs(|_| None), []);
    }

    #[test]
    fn every_version_is_found_and_the_newest_comes_first() {
        let root = computer("phoenix-making-versions");
        let blender = root.join(r"ProgramFiles\Blender Foundation");
        for version in ["Blender 4.9", "Blender 4.10", "Blender 3.6"] {
            put(blender.join(version).join("blender.exe"), "");
        }
        // One whose files were left behind.
        fs::create_dir_all(blender.join("Blender 5.0")).expect("made");

        let found = found(&root);

        let paths = ["Blender 4.10", "Blender 4.9", "Blender 3.6"]
            .map(|version| blender.join(version).join("blender.exe"));
        assert_eq!(found.len(), 1);
        assert_eq!(
            (found[0].skill, &found[0].paths[..]),
            ("blender", &paths[..])
        );
    }

    #[test]
    fn editors_the_user_put_elsewhere_are_found_by_their_launchers_lists() {
        let root = computer("phoenix-making-elsewhere");
        let (unity, unreal) = (root.join("oyun/unity"), root.join("oyun/UE_5.9"));
        put(unity.join("6000.7.1f1").join(UNITY_PROGRAM), "");
        put(unreal.join(UNREAL_PROGRAM), "");
        put(
            root.join("APPDATA/UnityHub/secondaryInstallPath.json"),
            &serde_json::json!(unity).to_string(),
        );
        let list = serde_json::json!({ "InstallationList": [
            { "InstallLocation": unreal, "AppName": "UE_5.9" },
            { "InstallLocation": root.join("oyun"), "AppName": "Fortnite" },
            { "InstallLocation": r"\\baska\UE_5.8", "AppName": "UE_5.8" },
            { "AppName": "UE_5.7" },
        ]});
        put(
            root.join("ProgramData/Epic/UnrealEngineLauncher/LauncherInstalled.dat"),
            &list.to_string(),
        );

        let found = found(&root);

        let skills: Vec<_> = found.iter().map(|program| program.skill).collect();
        assert_eq!(skills, ["unity", "unreal"]);
        assert_eq!(
            found[0].paths,
            [unity.join("6000.7.1f1").join(UNITY_PROGRAM)]
        );
        assert_eq!(found[1].paths, [unreal.join(UNREAL_PROGRAM)]);
    }

    #[test]
    fn a_list_that_is_none_and_a_place_on_the_network_are_passed_over() {
        let root = computer("phoenix-making-bad");
        put(root.join("APPDATA/UnityHub/secondaryInstallPath.json"), "{");
        assert_eq!(found(&root), []);
        for path in [r"\\baska\Unity", "//baska/Unity", "Unity", ""] {
            assert_eq!(on_this_computer(path), None, "{path:?}");
        }
    }
}
