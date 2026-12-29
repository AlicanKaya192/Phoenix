package app.phoenix.mobile

import android.app.KeyguardManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }
    keepClearOfTheSystem(findViewById(android.R.id.content))
  }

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
  }

  /** Tells the page whether the phone has a lock at all; a phone with only a PIN has one too. */
  private inner class Lock {
    @JavascriptInterface
    fun isSet(): Boolean = getSystemService(KeyguardManager::class.java).isDeviceSecure
  }

  /** Lets the page have the system's bars follow its theme. It can do nothing else. */
  private inner class Bars {
    @JavascriptInterface
    fun follow(background: String, isLight: Boolean) {
      val color = runCatching { Color.parseColor(background) }.getOrNull() ?: return
      runOnUiThread {
        window.decorView.setBackgroundColor(color)
        WindowCompat.getInsetsController(window, window.decorView).apply {
          isAppearanceLightStatusBars = isLight
          isAppearanceLightNavigationBars = isLight
        }
      }
    }
  }
}
