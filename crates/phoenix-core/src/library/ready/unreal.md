---
name: unreal
description: "Use when the work is done in Unreal Engine: levels, actors, assets, Blueprints, C++, tests or builds of a .uproject."
---
# Unreal Engine

The `.uproject` file names the engine version (`EngineAssociation`). Use the Editor of that version. On Windows it is usually `C:\Program Files\Epic Games\UE_<version>\Engine\Binaries\Win64`, with `UnrealEditor.exe` for the window and `UnrealEditor-Cmd.exe` for the command line.

Levels and assets (`.umap`, `.uasset`) are not text: change them only with the Editor's Python. C++ and `.ini` files you edit as files.

The Editor's Python comes with the plugin "Python Editor Script Plugin", and most of what you need with "Editor Scripting Utilities". If the `.uproject` does not have them, ask the user before you add them, then restart the Editor:

```json
"Plugins": [
  { "Name": "PythonScriptPlugin", "Enabled": true },
  { "Name": "EditorScriptingUtilities", "Enabled": true }
]
```

## The project is not open

Write the work as a script and run it. The Editor closes when it is done, so save in the script:

```python
import unreal

levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
levels.load_level("/Game/Maps/Main")
light = actors.spawn_actor_from_class(unreal.PointLight, unreal.Vector(0, 0, 300))
light.set_actor_label("Lamp")
levels.save_current_level()
unreal.log("PHOENIX DONE")
```

```
UnrealEditor-Cmd.exe <full path>/Game.uproject -run=pythonscript -script="<full path>/job.py" -unattended -stdout
```

This way no level is loaded until the script loads one. For work that needs the whole Editor use `-ExecutePythonScript="<full path>/job.py"` instead of `-run` and `-script`. Do not trust the exit code alone: print a last line of your own as above, and search the log in `Saved/Logs` for it and for `Error:`. The first start takes long, because shaders are compiled.

## The project is open, or the user wants to watch

1. Get the file `live.py` of this skill and write it to `.phoenix-live/live.py` in the project's folder. Write beside it `init_unreal.py` with the one line `import live`.
2. Start the Editor with the folder's full path in the environment variable `UE_PYTHONPATH`, as a program that goes on by itself and does not hold your shell. If the Editor is open already, do not start a second one: ask the user to choose Tools > Execute Python Script and take `.phoenix-live/live.py`.
3. When `.phoenix-live/address` is there, write a script and send it, as often as you need:

   ```
   curl -s -H @.phoenix-live/header --data-binary @job.py <the address in .phoenix-live/address>
   ```

   In PowerShell write `curl.exe`, and put `"@job.py"` and `"@.phoenix-live/header"` in quotation marks. The first line of the answer is `OK` or `FAILED`, below it is what the script printed. `unreal.log` goes to the Editor's log and not into the answer: use `print`.

Each script is one step the user can take back. The Editor stands still while it runs, so send long work in pieces. Save only when the user wants it: unsaved changes may be theirs.

## Either way

- If your commands run in a container you cannot reach the Editor. Say so, and write the scripts for the user to run.
- Look before you change: `actors.get_all_level_actors()`, `unreal.EditorAssetLibrary.list_assets("/Game")`.
- Distances are in centimetres and Z is up.
- Python can make and place Blueprints and set their defaults, but not draw their graphs. For logic write C++, or tell the user what to connect.
- C++ is built with `Engine/Build/BatchFiles/Build.bat <Project>Editor Win64 Development -Project=<full path>/Game.uproject` while the Editor is closed.
- Tests: `-ExecCmds="Automation RunTest <name>;Quit" -ReportExportPath=<folder>`; read the report.
- Look at your work: `unreal.AutomationLibrary.take_high_res_screenshot(1280, 720, "look.png")` writes a picture below `Saved/Screenshots` a moment later. Open it.
- When you are done, remove your scripts and `.phoenix-live`, and say which assets you changed.
- These steps follow Epic's documentation for Unreal Engine 5. When one of them does not fit the installed version, go by what the Editor says and tell the user.
