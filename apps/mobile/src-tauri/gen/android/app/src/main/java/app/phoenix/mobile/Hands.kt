package app.phoenix.mobile

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.app.KeyguardManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Path
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityNodeInfo.AccessibilityAction
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject

/**
 * Lets the agents of the paired computer work on this phone. The user switches it on in Phoenix and
 * once more in Android's own settings. It never acts in Phoenix's app, where the user answers the
 * agents, nor where Android asks for permissions, and never writes into a field for a password.
 */
class Hands : AccessibilityService() {
  /** What was told of the screen last, by its mark. */
  private var told: List<Pair<AccessibilityNodeInfo, String>> = emptyList()
  private var toldOf: CharSequence? = null
  @Volatile private var changedAt = 0L

  override fun onServiceConnected() {
    running = this
  }

  override fun onUnbind(intent: Intent?): Boolean {
    running = null
    return super.onUnbind(intent)
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    changedAt = SystemClock.uptimeMillis()
  }

  override fun onInterrupt() = Unit

  private class Refusal(val why: String) : Exception(why)

  /**
   * Does one step and tells what is on the screen then. `leavePhoenix` takes Phoenix's own app from
   * the screen. Not to be called on the main thread.
   */
  @Synchronized
  fun step(step: JSONObject, leavePhoenix: () -> Unit): JSONObject =
    try {
      if (isLocked()) throw Refusal("locked")
      val action = step.getString("action")
      val hasReturned = action in ON_WHAT_WAS_TOLD && returnToWhatWasTold(leavePhoenix)
      val before = rootInActiveWindow?.packageName
      if (action in ON_WHAT_WAS_TOLD && isClosed(before)) throw Refusal("closed_app")
      when (action) {
        "look" -> Unit
        "open" -> open(step.getString("app"))
        "tap" -> tap(thing(step.getInt("mark"), hasReturned))
        "write" ->
          write(thing(step.getInt("mark"), hasReturned), step.getString("text"), step.optBoolean("send"))
        "scroll" -> scroll(step.optBoolean("up"))
        "back" -> performGlobalAction(GLOBAL_ACTION_BACK)
        "home" -> performGlobalAction(GLOBAL_ACTION_HOME)
        else -> throw Refusal("failed")
      }
      settle(if (action == "open") before else null)
      JSONObject().put("outcome", "done").put("screen", read())
    } catch (refusal: Refusal) {
      refused(refusal.why)
    }

  private fun isLocked(): Boolean =
    !getSystemService(PowerManager::class.java).isInteractive ||
      getSystemService(KeyguardManager::class.java).isKeyguardLocked

  private fun isClosed(app: CharSequence?): Boolean =
    app == null || app == packageName || CLOSED.any { app.contains(it) }

  /**
   * The user may have come to Phoenix only to answer the agent about this very step: what it was
   * told of lies behind then. Whether that was so.
   */
  private fun returnToWhatWasTold(leavePhoenix: () -> Unit): Boolean {
    val app = toldOf?.toString()
    if (app == null || isClosed(app) || rootInActiveWindow?.packageName != packageName) return false
    leavePhoenix()
    settle(packageName)
    if (rootInActiveWindow?.packageName != app) {
      startActivity(packageManager.getLaunchIntentForPackage(app) ?: return false)
      settle(packageName)
    }
    return rootInActiveWindow?.packageName == app
  }

  /**
   * The thing behind the mark, if it is still there and still called the same. An app that was away
   * from the screen may have drawn it anew: it is the only one of its name and kind then.
   */
  private fun thing(mark: Int, mayBeDrawnAnew: Boolean): AccessibilityNodeInfo {
    val (node, name) = told.getOrNull(mark - 1) ?: throw Refusal("no_such_thing")
    if (node.refresh() && node.isVisibleToUser && nameOf(node) == name) return node
    val root = rootInActiveWindow
    if (!mayBeDrawnAnew || name.isEmpty() || root == null) throw Refusal("no_such_thing")
    return thingsIn(root)
      .filter { it.className == node.className && nameOf(it) == name }
      .toList()
      .singleOrNull() ?: throw Refusal("no_such_thing")
  }

  private fun tap(node: AccessibilityNodeInfo) {
    var clickable: AccessibilityNodeInfo? = node
    while (clickable != null && !clickable.isClickable) clickable = clickable.parent
    if (clickable?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true) return
    val place = Rect().also(node::getBoundsInScreen)
    val touch = Path().apply { moveTo(place.exactCenterX(), place.exactCenterY()) }
    if (place.isEmpty || !gesture(touch, TOUCH_MS)) throw Refusal("failed")
  }

  private fun write(node: AccessibilityNodeInfo, text: String, send: Boolean) {
    if (node.isPassword) throw Refusal("password_field")
    if (!node.isEditable) throw Refusal("no_such_thing")
    node.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
    val content = Bundle()
    content.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
    if (!node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, content)) throw Refusal("failed")
    if (!send) return
    settle(null)
    node.refresh()
    val isSent =
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
        node.performAction(AccessibilityAction.ACTION_IME_ENTER.id)
    if (!isSent) throw Refusal("failed")
  }

  private fun scroll(up: Boolean) {
    val root = rootInActiveWindow ?: throw Refusal("failed")
    val action =
      if (up) AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
      else AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
    val largest = everyNode(root).filter { it.isScrollable && it.isVisibleToUser }.maxByOrNull(::sizeOf)
    if (largest?.performAction(action) == true) return
    val place = Rect().also(root::getBoundsInScreen)
    val (from, to) = if (up) 0.3f to 0.75f else 0.75f to 0.3f
    val swipe =
      Path().apply {
        moveTo(place.exactCenterX(), place.top + place.height() * from)
        lineTo(place.exactCenterX(), place.top + place.height() * to)
      }
    if (!gesture(swipe, SWIPE_MS)) throw Refusal("failed")
  }

  private fun sizeOf(node: AccessibilityNodeInfo): Int =
    Rect().also(node::getBoundsInScreen).let { it.width() * it.height() }

  private fun gesture(path: Path, forMs: Long): Boolean =
    dispatchGesture(
      GestureDescription.Builder()
        .addStroke(GestureDescription.StrokeDescription(path, 0, forMs))
        .build(),
      null,
      null,
    )

  /** Starts the app of that name: one called just so before one that only begins or goes on so. */
  private fun open(name: String) {
    val wanted = plain(name)
    val launched = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    val apps = packageManager.queryIntentActivities(launched, 0)
    val named = apps.map { it to plain(it.loadLabel(packageManager).toString()) }
    val found =
      named.firstOrNull { (_, label) -> label == wanted }
        ?: named.firstOrNull { (_, label) -> label.startsWith(wanted) }
        ?: named.firstOrNull { (_, label) -> wanted.isNotEmpty() && label.contains(wanted) }
        ?: throw Refusal("no_such_app")
    val app = found.first.activityInfo
    if (isClosed(app.packageName)) throw Refusal("closed_app")
    startActivity(
      launched
        .setComponent(ComponentName(app.packageName, app.name))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
    )
  }

  private fun plain(name: String): String = name.trim().lowercase(Locale.ROOT)

  /** Waits until the screen stands still, and until it is another app's if it was `leaves`. */
  private fun settle(leaves: CharSequence?) {
    val began = SystemClock.uptimeMillis()
    changedAt = began
    do {
      Thread.sleep(LOOKS_EVERY_MS)
      val now = SystemClock.uptimeMillis()
      val isStill = now - changedAt >= STILL_MS
      val hasLeft = leaves == null || rootInActiveWindow?.packageName.let { it != null && it != leaves }
    } while (!(isStill && hasLeft) && now - began < SETTLES_WITHIN_MS)
  }

  private fun read(): JSONObject {
    val root = rootInActiveWindow
    val app = root?.packageName
    val screen = JSONObject().put("package", app ?: "").put("app", labelOf(app))
    val things = JSONArray()
    val found = mutableListOf<Pair<AccessibilityNodeInfo, String>>()
    var isCut = false
    if (root != null && !isClosed(app)) {
      for (node in thingsIn(root)) {
        if (found.size == MOST_THINGS) {
          isCut = true
          break
        }
        val name = nameOf(node)
        found += node to name
        things.put(told(found.size, node, name))
      }
    }
    told = found
    toldOf = app
    return screen.put("things", things).put("cut", isCut)
  }

  private fun told(mark: Int, node: AccessibilityNodeInfo, name: String): JSONObject {
    val holds = node.text?.toString().takeIf { node.isEditable && !node.isPassword && !node.isShowingHintText }
    return JSONObject()
      .put("mark", mark)
      .put("name", name)
      .put("value", holds ?: JSONObject.NULL)
      .put("taps", node.isClickable)
      .put("writes", node.isEditable)
      .put("on", if (node.isCheckable) node.isChecked else JSONObject.NULL)
      .put("closed", node.isPassword)
  }

  private fun labelOf(app: CharSequence?): String =
    try {
      val about = packageManager.getApplicationInfo(app.toString(), 0)
      packageManager.getApplicationLabel(about).toString()
    } catch (_: PackageManager.NameNotFoundException) {
      app?.toString().orEmpty()
    }

  private fun ownName(node: AccessibilityNodeInfo): String? {
    val said =
      if (node.isEditable) {
        node.hintText ?: node.contentDescription ?: node.viewIdResourceName?.substringAfter('/')
      } else {
        node.text?.takeIf { it.isNotBlank() } ?: node.contentDescription
      }
    return said?.toString()?.trim()?.takeIf { it.isNotEmpty() }
  }

  /** What it says, or what stands inside of it. */
  private fun nameOf(node: AccessibilityNodeInfo): String =
    ownName(node)
      ?: everyNode(node).drop(1).filter { !it.isClickable }.mapNotNull(::ownName).take(MOST_WORDS).joinToString(" · ")

  /** What can be used or read, without the words that are told with the thing around them. */
  private fun thingsIn(root: AccessibilityNodeInfo): Sequence<AccessibilityNodeInfo> = sequence {
    if (!root.isVisibleToUser) return@sequence
    val isUsed = root.isClickable || root.isEditable || root.isCheckable
    if (isUsed || ownName(root) != null) yield(root)
    for (index in 0 until root.childCount) {
      val child = root.getChild(index) ?: continue
      yieldAll(thingsIn(child).filter { !(root.isClickable && isOnlyWords(it)) })
    }
  }

  private fun isOnlyWords(node: AccessibilityNodeInfo): Boolean =
    !node.isClickable && !node.isEditable && !node.isCheckable

  private fun everyNode(root: AccessibilityNodeInfo): Sequence<AccessibilityNodeInfo> = sequence {
    yield(root)
    for (index in 0 until root.childCount) root.getChild(index)?.let { yieldAll(everyNode(it)) }
  }

  companion object {
    /** Set while Android has the service bound. */
    @Volatile
    var running: Hands? = null
      private set

    /** Whether this build has the service at all; see `src/hands`. */
    fun isPart(context: Context): Boolean =
      runCatching {
        context.packageManager.getServiceInfo(ComponentName(context, Hands::class.java), 0)
      }.isSuccess

    /** Where Android asks the user what an app may do. */
    private val CLOSED = listOf("permissioncontroller", "packageinstaller")

    /** The steps that mean the screen the agent was told of. */
    private val ON_WHAT_WAS_TOLD = setOf("tap", "write", "scroll", "back")
    private const val MOST_THINGS = 120
    private const val MOST_WORDS = 4
    private const val TOUCH_MS = 60L
    private const val SWIPE_MS = 300L
    private const val LOOKS_EVERY_MS = 100L
    private const val STILL_MS = 500L
    private const val SETTLES_WITHIN_MS = 5_000L

    fun refused(why: String): JSONObject = JSONObject().put("outcome", "refused").put("why", why)

    /** Opens Android's own page for services like this one. */
    fun openSettings(context: Context) {
      context.startActivity(
        Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }
  }
}
