package app.phoenix.mobile

import android.app.KeyguardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.system.Os
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.security.MessageDigest
import org.json.JSONObject

class MainActivity : TauriActivity() {
  private var page: WebView? = null
  private val dictation = Dictation(this)
  private val notes = Notes(this)

  override fun onCreate(savedInstanceState: Bundle?) {
    sayWhichPhone()
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }
    keepClearOfTheSystem(findViewById(android.R.id.content))
    if (savedInstanceState == null) Away.came(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    Away.came(intent)
  }

  override fun onStart() {
    super.onStart()
    Away.isSeen = true
    Away.settle(this)
  }

  override fun onStop() {
    Away.isSeen = false
    super.onStop()
  }

  override fun onResume() {
    super.onResume()
    // The user may come from the question, or from the phone's settings.
    page?.evaluateJavascript("window.dispatchEvent(new Event('phoenix-network'))", null)
  }

  override fun onDestroy() {
    dictation.close()
    super.onDestroy()
  }

  /** Has the page hear of `what`. The text becomes a JSON string, so nothing of it is run. */
  fun tellPage(event: String, what: JSONObject) {
    val said = JSONObject.quote(what.toString()).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    runOnUiThread {
      page?.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('$event',{detail:JSON.parse($said)}))",
        null,
      )
    }
  }

  override fun onRequestPermissionsResult(
    requestCode: Int,
    permissions: Array<out String>,
    grantResults: IntArray,
  ) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    if (requestCode == Dictation.REQUEST) {
      dictation.answered(grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED)
      return
    }
    if (requestCode == Away.REQUEST) {
      // The page asks how things stand, and says so where it was refused.
      page?.evaluateJavascript("window.dispatchEvent(new Event('phoenix-network'))", null)
      return
    }
    val isRefusedForGood = !reachesTheLocalNetwork() && !shouldShowRequestPermissionRationale(LOCAL_NETWORK)
    if (requestCode == LOCAL_NETWORK_REQUEST && isRefusedForGood) {
      // Android asks no more; only its settings can change that.
      val ofThisApp = Uri.fromParts("package", packageName, null)
      startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, ofThisApp))
    }
  }

  private fun reachesTheLocalNetwork(): Boolean =
    Build.VERSION.SDK_INT < ASKS_FOR_LOCAL_NETWORK ||
      checkSelfPermission(LOCAL_NETWORK) == PackageManager.PERMISSION_GRANTED

  /** The page ends where the system's bars and the keyboard begin; older WebViews do not tell it. */
  private fun keepClearOfTheSystem(content: View) {
    val taken =
      WindowInsetsCompat.Type.systemBars() or
        WindowInsetsCompat.Type.displayCutout() or
        WindowInsetsCompat.Type.ime()
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val edges = insets.getInsets(taken)
      view.setPadding(edges.left, edges.top, edges.right, edges.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(Bars(), "PhoenixBars")
    webView.addJavascriptInterface(Lock(), "PhoenixLock")
    webView.addJavascriptInterface(Network(), "PhoenixNetwork")
    webView.addJavascriptInterface(Device(), "PhoenixDevice")
    webView.addJavascriptInterface(dictation, "PhoenixDictation")
    webView.addJavascriptInterface(Updates(this), "PhoenixUpdates")
    webView.addJavascriptInterface(Away(this), "PhoenixAway")
    webView.addJavascriptInterface(notes, "PhoenixNotes")
    page = webView
  }

  /** Without this permission the phone hears nothing of the computer. The page says so and asks. */
  private inner class Network {
    @JavascriptInterface
    fun isAllowed(): Boolean = reachesTheLocalNetwork()

    @JavascriptInterface
    fun ask() {
      runOnUiThread { requestPermissions(arrayOf(LOCAL_NETWORK), LOCAL_NETWORK_REQUEST) }
    }
  }

  /** Tells the page whether the phone has a lock at all; a phone with only a PIN has one too. */
  private inner class Lock {
    @JavascriptInterface
    fun isSet(): Boolean = getSystemService(KeyguardManager::class.java).isDeviceSecure
  }

  /** What the user knows this phone by on the computer: its name, and the model when that differs. */
  private inner class Device {
    @JavascriptInterface
    fun name(): String {
      val given = Settings.Global.getString(contentResolver, Settings.Global.DEVICE_NAME).orEmpty()
      return when {
        given.isBlank() -> "${Build.MANUFACTURER} ${Build.MODEL}"
        given.contains(Build.MODEL, ignoreCase = true) -> given
        else -> "$given (${Build.MODEL})"
      }
    }

    /** Opens a page of Phoenix's own in the phone's browser, and no other. */
    @JavascriptInterface
    fun open(address: String) {
      if (address == SOURCE || address.startsWith("$SOURCE/")) {
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(address))) }
      }
    }
  }

  /** Lets the page have the system's bars follow its theme. It can do nothing else. */
  private inner class Bars {
    @JavascriptInterface
    fun follow(top: String, bottom: String, isLight: Boolean) {
      val colors = runCatching { intArrayOf(Color.parseColor(top), Color.parseColor(bottom)) }.getOrNull() ?: return
      runOnUiThread {
        // Only its two ends are seen; the page stands over what is between.
        window.decorView.background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, colors)
        WindowCompat.getInsetsController(window, window.decorView).apply {
          isAppearanceLightStatusBars = isLight
          isAppearanceLightNavigationBars = isLight
        }
      }
    }
  }

  /**
   * A backup may put what the app keeps on another phone, which must not pass for this one. The
   * part that keeps it is told a mark of this phone before it starts; Android gives the same one
   * again when the app is installed anew, and another on another phone.
   */
  private fun sayWhichPhone() {
    if (Os.getenv(THIS_PHONE) != null) return
    val id = Settings.Secure.getString(contentResolver, Settings.Secure.ANDROID_ID) ?: return
    val mark = MessageDigest.getInstance("SHA-256").digest(id.toByteArray())
    Os.setenv(THIS_PHONE, mark.joinToString("") { "%02x".format(it) }, true)
  }

  private companion object {
    const val THIS_PHONE = "PHOENIX_THIS_PHONE"
    /** Android 17. */
    const val ASKS_FOR_LOCAL_NETWORK = 37
    const val LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK"
    const val LOCAL_NETWORK_REQUEST = 4780
    const val SOURCE = "https://github.com/AlicanKaya192/Phoenix"
  }
}
