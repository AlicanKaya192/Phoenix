package app.phoenix.mobile

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.webkit.JavascriptInterface
import org.json.JSONObject

/**
 * What the app does while it is not seen: it tells that an agent has finished or waits for an
 * answer, and lets the agents work on the phone. Each is off until the user switches it on. A
 * notice says only what has happened, never what was written.
 */
class Away(private val activity: MainActivity) {
  private val kept = kept(activity)

  /** How things stand, for the page. */
  @JavascriptInterface
  fun state(): String =
    JSONObject()
      .put("notices", kept.getBoolean(NOTICES, false))
      .put("mayNotify", mayNotify(activity))
      .put("hasHands", Hands.isPart(activity))
      .put("hands", kept.getBoolean(HANDS, false))
      .put("handsRun", Hands.running != null)
      .toString()

  @JavascriptInterface
  fun setNotices(on: Boolean) {
    kept.edit().putBoolean(NOTICES, on).apply()
    if (on && !mayNotify(activity) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      activity.runOnUiThread {
        activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST)
      }
    }
    settle(activity)
  }

  @JavascriptInterface
  fun setHands(on: Boolean) {
    kept.edit().putBoolean(HANDS, on).apply()
    if (on && Hands.running == null) Hands.openSettings(activity)
    settle(activity)
  }

  @JavascriptInterface fun openHandsSettings() = Hands.openSettings(activity)

  /** The chat whose notice the user came by, once; empty when they came without one. */
  @JavascriptInterface
  fun takeChat(): String {
    val chat = cameFor.orEmpty()
    cameFor = null
    return chat
  }

  /** The words of the notices, in the language the page shows. */
  @JavascriptInterface
  fun words(words: String) {
    kept.edit().putString(WORDS, words).apply()
    settle(activity)
  }

  companion object {
    const val REQUEST = 4790
    private const val NOTICES = "notices"
    private const val HANDS = "hands"
    private const val WORDS = "words"
    private const val LINE = "line"
    private const val NEWS = "news"
    private const val CHAT = "chat"
    private const val LINE_NOTICE = 1
    private const val NEWS_NOTICE = 2

    /** Whether the user looks at the app now. */
    @Volatile var isSeen = false

    @Volatile private var cameFor: String? = null

    /** The user has come to the app, by a notice or without one. */
    fun came(intent: Intent?) {
      val isOld = (intent?.flags ?: 0) and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
      if (!isOld) intent?.getStringExtra(CHAT)?.let { cameFor = it }
    }

    private fun kept(context: Context): SharedPreferences =
      context.getSharedPreferences("away", Context.MODE_PRIVATE)

    fun lendsHands(context: Context): Boolean =
      Hands.isPart(context) && kept(context).getBoolean(HANDS, false)

    private fun mayNotify(context: Context): Boolean =
      Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
        context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
          PackageManager.PERMISSION_GRANTED

    private fun word(context: Context, name: String, other: String): String {
      val words = runCatching { JSONObject(kept(context).getString(WORDS, null) ?: "{}") }
      return words.getOrDefault(JSONObject()).optString(name).ifBlank { other }
    }

    /** Keeps the app awake only while something is switched on. Called while the app is seen. */
    fun settle(context: Context) {
      val service = Intent(context, AwayService::class.java)
      val isNeeded = kept(context).getBoolean(NOTICES, false) || lendsHands(context)
      if (!isNeeded) {
        context.stopService(service)
      } else if (isSeen) {
        makeChannels(context)
        context.startForegroundService(service)
      }
    }

    private fun makeChannels(context: Context) {
      val line = word(context, "lineChannel", "Connection")
      val news = word(context, "newsChannel", "Agents")
      context
        .getSystemService(NotificationManager::class.java)
        .createNotificationChannels(
          listOf(
            NotificationChannel(LINE, line, NotificationManager.IMPORTANCE_LOW),
            NotificationChannel(NEWS, news, NotificationManager.IMPORTANCE_HIGH),
          )
        )
    }

    /** `chat` is the one it leads to, if it leads to one. */
    private fun notice(
      context: Context,
      channel: String,
      text: String,
      chat: String? = null,
    ): Notification.Builder {
      val opens =
        PendingIntent.getActivity(
          context,
          if (chat == null) LINE_NOTICE else NEWS_NOTICE,
          Intent(context, MainActivity::class.java).putExtra(CHAT, chat),
          PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
      return Notification.Builder(context, channel)
        .setSmallIcon(R.drawable.notice)
        .setContentTitle("Phoenix")
        .setContentText(text)
        .setContentIntent(opens)
        .setVisibility(Notification.VISIBILITY_PUBLIC)
    }

    fun stays(service: Service) {
      val text = word(service, "stays", "Connected to your computer")
      val notice = notice(service, LINE, text).setOngoing(true).build()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        service.startForeground(
          LINE_NOTICE,
          notice,
          ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING,
        )
      } else {
        service.startForeground(LINE_NOTICE, notice)
      }
    }

    /** `what` is "done" or "asks". Nothing is said to somebody who looks at the app. */
    fun happened(context: Context, what: String, chat: String) {
      if (isSeen || !kept(context).getBoolean(NOTICES, false) || !mayNotify(context)) return
      val text =
        when (what) {
          "asks" -> word(context, "asks", "An agent waits for your answer")
          "done" -> word(context, "done", "An agent has finished")
          else -> return
        }
      makeChannels(context)
      val notice = notice(context, NEWS, text, chat).setAutoCancel(true).build()
      context.getSystemService(NotificationManager::class.java).notify(NEWS_NOTICE, notice)
    }
  }
}

/** Keeps the line to the computer while the app is not seen. */
class AwayService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    Away.stays(this)
    // Without the app there is no line it could keep.
    return START_NOT_STICKY
  }
}
