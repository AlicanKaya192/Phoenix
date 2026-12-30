package app.phoenix.mobile

import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.content.pm.Signature
import android.net.Uri
import android.provider.Settings
import android.webkit.JavascriptInterface
import androidx.core.content.FileProvider
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread
import org.json.JSONException
import org.json.JSONObject

/**
 * Newer versions of this app. It asks where the computer's Phoenix asks too, fetches nothing until
 * the user says so, and installs only what was signed with the key of the app that runs; Android
 * itself asks the user once more.
 */
class Updates(private val activity: MainActivity) {
  private class Found(val url: String, val size: Long, val sha256: String)

  private class Trouble(val why: String) : IOException(why)

  private var found: Found? = null
  private val isStopped = AtomicBoolean()
  private val file
    get() = File(File(activity.cacheDir, "updates").apply { mkdirs() }, "phoenix.apk")

  @JavascriptInterface
  fun version(): String = installed().versionName.orEmpty()

  @JavascriptInterface
  fun look() = work {
    val line = open(MANIFEST)
    if (line == null) {
      file.delete()
      tell("none")
      return@work
    }
    val release = JSONObject(line.use { it.inputStream.reader().readText() })
    val version = release.getString("version")
    val app = release.optJSONObject("phone")
    if (app == null || !isNewer(version, version())) {
      file.delete()
      tell("none")
      return@work
    }
    val url = app.getString("url")
    if (!url.startsWith(PACKAGES)) throw Trouble("not_ours")
    found = Found(url, app.getLong("size"), app.getString("sha256"))
    tell("found", "version" to version, "notes" to release.optString("notes"))
  }

  @JavascriptInterface
  fun fetch() = work {
    val wanted = found ?: throw Trouble("unreachable")
    isStopped.set(false)
    val digest = MessageDigest.getInstance("SHA-256")
    (open(wanted.url) ?: throw Trouble("unreachable")).use { line ->
      file.outputStream().use { out ->
        val piece = ByteArray(PIECE)
        var come = 0L
        var told = 0L
        while (true) {
          val read = line.inputStream.read(piece)
          if (read < 0) break
          if (isStopped.get()) throw Trouble("stopped")
          out.write(piece, 0, read)
          digest.update(piece, 0, read)
          come += read
          // More than was promised is no package of ours, and could fill the phone.
          if (come > wanted.size) throw Trouble("not_ours")
          if (come - told >= TOLD_EVERY) {
            told = come
            tell("come", "bytes" to come, "of" to wanted.size)
          }
        }
      }
    }
    val sum = digest.digest().joinToString("") { "%02x".format(it) }
    if (!sum.equals(wanted.sha256, ignoreCase = true) || !isOurs()) throw Trouble("not_ours")
    tell("fetched")
  }

  @JavascriptInterface
  fun stop() = isStopped.set(true)

  /** Hands over to Android, which shows what is installed and asks for a yes. */
  @JavascriptInterface
  fun install() {
    activity.runOnUiThread {
      val ofThisApp = Uri.fromParts("package", activity.packageName, null)
      val next =
        if (activity.packageManager.canRequestPackageInstalls()) {
          val shared = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", file)
          Intent(Intent.ACTION_VIEW)
            .setDataAndType(shared, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        } else {
          tell("trouble", "why" to "no_permission")
          Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, ofThisApp)
        }
      try {
        activity.startActivity(next)
      } catch (_: ActivityNotFoundException) {
        tell("trouble", "why" to "not_installed")
      }
    }
  }

  private fun work(task: () -> Unit) {
    thread(name = "updates") {
      try {
        task()
      } catch (trouble: Trouble) {
        file.delete()
        tell("trouble", "why" to trouble.why)
      } catch (_: IOException) {
        tell("trouble", "why" to "unreachable")
      } catch (_: JSONException) {
        tell("trouble", "why" to "unreachable")
      }
    }
  }

  /** `null` where nothing lies at the address, as long as no version was published. */
  private fun open(address: String): Line? {
    val connection = URL(address).openConnection() as HttpURLConnection
    connection.connectTimeout = TIMEOUT
    connection.readTimeout = TIMEOUT
    val code = connection.responseCode
    if (code == HttpURLConnection.HTTP_OK) return Line(connection)
    connection.disconnect()
    if (code == HttpURLConnection.HTTP_NOT_FOUND) return null
    throw Trouble("unreachable")
  }

  private class Line(private val connection: HttpURLConnection) : AutoCloseable {
    val inputStream
      get() = connection.inputStream

    override fun close() = connection.disconnect()
  }

  /** Whether the file is this app, signed by whom the app that runs is signed by. */
  private fun isOurs(): Boolean {
    val candidate =
      activity.packageManager.getPackageArchiveInfo(file.path, PackageManager.GET_SIGNING_CERTIFICATES)
    val signers = candidate?.let(::signers).orEmpty()
    return candidate?.packageName == activity.packageName &&
      signers.isNotEmpty() &&
      signers == signers(installed())
  }

  private fun signers(info: PackageInfo): Set<Signature> =
    info.signingInfo?.apkContentsSigners?.toSet().orEmpty()

  private fun installed(): PackageInfo =
    activity.packageManager.getPackageInfo(
      activity.packageName,
      PackageManager.GET_SIGNING_CERTIFICATES,
    )

  private fun tell(kind: String, vararg more: Pair<String, Any>) {
    val told = JSONObject().put("kind", kind)
    more.forEach { (name, value) -> told.put(name, value) }
    activity.tellPage("phoenix-updates", told)
  }

  companion object {
    private const val MANIFEST =
      "https://github.com/AlicanKaya192/Phoenix/releases/latest/download/latest.json"
    private const val PACKAGES = "https://github.com/AlicanKaya192/Phoenix/releases/download/"
    private const val TIMEOUT = 15_000
    private const val PIECE = 64 * 1024
    private const val TOLD_EVERY = 512 * 1024

    /** Only whole numbers between dots; a version before its release is none for a user. */
    fun isNewer(offered: String, running: String): Boolean {
      val parts = { version: String -> version.split('.').map { it.toIntOrNull() } }
      val (new, old) = parts(offered) to parts(running)
      if (new.size != 3 || new.any { it == null }) return false
      for (place in new.indices) {
        val difference = new[place]!!.compareTo(old.getOrNull(place) ?: 0)
        if (difference != 0) return difference > 0
      }
      return false
    }
  }
}
