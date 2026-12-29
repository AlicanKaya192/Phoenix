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
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  private var page: WebView? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }
    keepClearOfTheSystem(findViewById(android.R.id.content))
  }

  override fun onResume() {
    super.onResume()
    // The user may come from the question, or from the phone's settings.
    page?.evaluateJavascript("window.dispatchEvent(new Event('phoenix-network'))", null)
  }

  override fun onRequestPermissionsResult(
    requestCode: Int,
    permissions: Array<out String>,
    grantResults: IntArray,
  ) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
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

  private companion object {
    /** Android 17. */
    const val ASKS_FOR_LOCAL_NETWORK = 37
    const val LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK"
    const val LOCAL_NETWORK_REQUEST = 4780
  }
}
