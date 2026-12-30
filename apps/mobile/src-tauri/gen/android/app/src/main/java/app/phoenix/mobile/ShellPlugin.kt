package app.phoenix.mobile

import android.app.Activity
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.util.concurrent.Executors

/** What the app's Rust side has the phone do. The page can call none of it. */
@TauriPlugin
class ShellPlugin(private val activity: Activity) : Plugin(activity) {
  private val steps = Executors.newSingleThreadExecutor()

  /** A step of an agent, and what is on the screen then. */
  @Command
  fun step(invoke: Invoke) {
    val step = invoke.getArgs()
    steps.execute {
      val hands = Hands.running.takeIf { Away.lendsHands(activity) }
      val outcome =
        runCatching { hands?.step(step, ::leave) ?: Hands.refused("off") }.getOrElse { Hands.refused("failed") }
      invoke.resolve(JSObject(outcome.toString()))
    }
  }

  private fun leave() = activity.runOnUiThread { activity.moveTaskToBack(true) }

  @Command
  fun happened(invoke: Invoke) {
    val args = invoke.getArgs()
    Away.happened(activity, args.getString("what"), args.getString("chat"))
    invoke.resolve()
  }
}
