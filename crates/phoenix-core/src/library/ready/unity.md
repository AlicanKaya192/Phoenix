---
name: unity
description: "Use when the work is done in Unity: scripts, scenes, prefabs, assets, tests or builds of a Unity project."
---
# Unity

A Unity project is a folder with `Assets` and `ProjectSettings`. `ProjectSettings/ProjectVersion.txt` names the version it needs: use the Editor of that version and never let another one open the project, because that changes its files for good.

The Editor is at `C:\Program Files\Unity\Hub\Editor\<version>\Editor\Unity.exe`, `/Applications/Unity/Hub/Editor/<version>/Unity.app/Contents/MacOS/Unity` or `~/Unity/Hub/Editor/<version>/Editor/Unity`, unless the user chose another place in the Hub.

Write C# as files. Do not edit `.unity`, `.prefab` or `.asset` files by hand for more than one plain value: change them with a script in the Editor. Every file below `Assets` has a `.meta` file beside it that belongs to it: move and rename both together, and never make one up.

Only one Editor can have a project open. `Temp/UnityLockfile` that cannot be opened, or a message about another instance, means the user has it open. Then work in that Editor. Never close it for them.

## The project is not open

1. Write a static method in a folder named `Editor`:

   ```csharp
   using UnityEditor;
   using UnityEditor.SceneManagement;
   using UnityEngine;

   public static class Job
   {
       public static void Run()
       {
           var scene = EditorSceneManager.OpenScene("Assets/Scenes/Main.unity");
           GameObject.CreatePrimitive(PrimitiveType.Cube).name = "Crate";
           EditorSceneManager.MarkSceneDirty(scene);
           EditorSceneManager.SaveScene(scene);
       }
   }
   ```

2. Run it:

   ```
   Unity -batchmode -quit -projectPath <project> -executeMethod Job.Run -logFile -
   ```

   It ends with 1 when the scripts do not compile or the method throws. The log says why: search it for `error CS` and `Exception`. The first time takes minutes, because all assets are brought in. On Windows a shell may not wait for `Unity.exe`: use `Start-Process -Wait -PassThru` and read its `ExitCode`, with `-logFile` to a file.

3. Tests, without `-quit`:

   ```
   Unity -batchmode -projectPath <project> -runTests -testPlatform EditMode -testResults <full path>/results.xml -logFile -
   ```

   `PlayMode` is the other platform, `-testFilter` takes names. Read the results file, not only the exit code.

`-nographics` is for work that draws nothing.

## The project is open

1. Get the file `PhoenixLive.cs` of this skill and write it to `Assets/Editor/PhoenixLive.cs`. If the project has assembly definitions, the folder must belong to one that is for the Editor only, or to none.
2. The Editor takes it in when the user clicks its window. Then `Temp/PhoenixLive/address` is there.
3. Send one command at a time, from the project's folder:

   ```
   curl -s -H @Temp/PhoenixLive/header --data-binary "state" <the address in Temp/PhoenixLive/address>
   ```

   In PowerShell write `curl.exe` and put `"@Temp/PhoenixLive/header"` in quotation marks.

   | Command | What it does |
   |---|---|
   | `state` | Says whether it is compiling, has errors or is playing, and which scene is open |
   | `refresh` | Takes in changed files and compiles |
   | `log` | Gives what the Console got since the last time |
   | `run Class.Method` | Runs a static method without arguments and gives back what it returns |
   | `menu GameObject/3D Object/Cube` | Chooses a menu item |
   | `play`, `stop`, `save` | Plays, stops, saves the open scenes and the assets |
   | `picture look.png` | Takes a picture of the Game view |

   The first line of an answer is `OK` or `FAILED`.
4. To do something, write a static method into a file in `Assets/Editor`, send `refresh`, ask for `state` until compiling is False, read `log`, then send `run`. While it compiles the address does not answer for a few seconds: ask again. Without any answer for longer, a window of Unity is waiting for the user, or the Editor is in the background: tell them.
5. Put `Undo.RegisterCreatedObjectUndo` or `Undo.RecordObject` around changes to the open scene, so that the user can take them back. Do not save scenes the user has changed without asking.
6. When the work is done, remove `PhoenixLive.cs` and its `.meta`.

## Either way

- If your commands run in a container you cannot reach Unity. Say so, and write the scripts for the user to run.
- Look at the packages in `Packages/manifest.json` before you use an API: the input system, the render pipeline and the test framework depend on them.
- Look at your work: play the scene, read the log, take a picture and open it.
- For a build write a method that calls `BuildPipeline.BuildPlayer` and throws unless `report.summary.result` is `Succeeded`.
- These steps follow Unity's manual for Unity 6. When one of them does not fit the installed version, go by what the Editor says and tell the user.
