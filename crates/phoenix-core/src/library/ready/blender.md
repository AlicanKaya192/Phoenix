---
name: blender
description: "Use when the work is done in Blender: models, materials, light, animation, renders, or bringing files in and out of a .blend."
---
# Blender

You work in Blender with Python (`bpy`). There are two ways. Take the first unless the user has Blender open or wants to watch.

If you do not know where Blender is, look for it before you ask. Its version decides which `bpy` calls exist: run `blender --version` first.

## Without a window

1. Write what is to be done as a script in the project, for example `job.py`. Open the file on the command line, change it in the script, and save it there yourself: Blender saves nothing on its own.

   ```python
   import bpy
   cube = bpy.data.objects["Cube"]
   cube.location.z = 1
   bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
   ```

2. Run it:

   ```
   blender --background scene.blend --python-exit-code 1 --python job.py
   ```

   The order counts: Blender does its arguments from left to right. Without `--python-exit-code 1`, which stands before `--python`, a script that failed ends with 0. For a new scene put `--factory-startup` in place of the file, and save under a full path. What stands after `--` is for your script (`sys.argv`).

## In the Blender the user sees

1. Get the file `live.py` of this skill and write it to `.phoenix-live/live.py` in the project.
2. Start Blender with it, as a program that goes on by itself and does not hold your shell:

   ```
   blender scene.blend --python .phoenix-live/live.py
   ```

   If Blender is open already, do not start a second one on the same file. Ask the user to open `.phoenix-live/live.py` in the Scripting workspace and press Run.
3. When `.phoenix-live/address` is there, write a script and send it, as often as you need:

   ```
   curl -s -H @.phoenix-live/header --data-binary @job.py <the address in .phoenix-live/address>
   ```

   In PowerShell write `curl.exe`, and put `"@job.py"` and `"@.phoenix-live/header"` in quotation marks. The first line of the answer is `OK` or `FAILED`, below it is what the script printed.

Here `bpy.context` has no window of its own. An operator that says its context is wrong needs one:

```python
window = bpy.context.window_manager.windows[0]
area = next(a for a in window.screen.areas if a.type == "VIEW_3D")
region = next(r for r in area.regions if r.type == "WINDOW")
with bpy.context.temp_override(window=window, area=area, region=region):
    bpy.ops.view3d.view_all()
```

The window stands still while a script runs, so send long work in pieces. Save only when the user wants it: unsaved changes in the open file may be theirs.

## Either way

- If your commands run in a container you cannot reach Blender. Say so, and write the scripts for the user to run.
- Look before you change: list the objects, their collections and materials, and keep the names that are there.
- Prefer `bpy.data` to `bpy.ops`: it needs no selection and no window.
- Build with modifiers and real sizes in metres, apply the scale before an export, and check the normals.
- Never overwrite the user's only copy. Save a changed file under a new name when it is not in git.
- Look at your work. Render a small picture, open it and compare it with what was asked before you say it is done:

  ```python
  scene = bpy.context.scene
  scene.render.resolution_percentage = 50
  scene.render.filepath = "/full/path/look.png"
  bpy.ops.render.render(write_still=True)
  ```

  A scene without a camera or a light cannot be rendered: add them, and take them out again if they were only for the picture.
- For a game engine export glTF (`bpy.ops.export_scene.gltf`) or FBX (`bpy.ops.export_scene.fbx`).
- When you are done, remove your scripts and `.phoenix-live` if the user does not want them, and say which files you changed.
