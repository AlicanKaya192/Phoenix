package app.phoenix.mobile

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import android.webkit.JavascriptInterface
import androidx.activity.result.contract.ActivityResultContracts
import java.security.MessageDigest
import org.json.JSONObject

/**
 * Copies of the vault's notes in a folder of the phone the user picks, where other apps can open
 * them. A copy the user has changed on the phone is never written over: the computer's stands beside
 * it.
 */
class Notes(private val activity: MainActivity) {
  /** Not before the activity is there: this is made with it. */
  private val written by lazy { activity.getSharedPreferences("notes", Context.MODE_PRIVATE) }
  private var root: Uri? = null
  /** The folders below it that are known already, by their place. */
  private val folders = mutableMapOf<String, Uri>()

  private val picking =
    activity.registerForActivityResult(ActivityResultContracts.OpenDocumentTree()) { picked ->
      root =
        picked?.let { DocumentsContract.buildDocumentUriUsingTree(it, DocumentsContract.getTreeDocumentId(it)) }
      folders.clear()
      activity.tellPage("phoenix-notes", JSONObject().put("picked", picked != null))
    }

  @JavascriptInterface fun pick() = activity.runOnUiThread { picking.launch(null) }

  /** Whether the note stands there now. */
  @JavascriptInterface
  fun write(path: String, text: String): Boolean =
    runCatching {
        val parts = path.split('/')
        if (parts.any { it.isBlank() || it == "." || it == ".." }) return false
        val folder = folder(parts.dropLast(1))
        val name = parts.last()
        val there = child(folder, name)
        val target =
          when {
            there == null -> make(folder, MARKDOWN, name)
            isAsWritten(path, there) -> there
            else -> beside(folder, name)
          }
        activity.contentResolver.openOutputStream(target, "wt")!!.use { it.write(text.toByteArray()) }
        if (there == null || target == there) {
          written.edit().putString(path, sum(text.toByteArray())).apply()
        }
        true
      }
      .getOrDefault(false)

  private fun beside(folder: Uri, name: String): Uri {
    val other = "${name.removeSuffix(".md")} (Phoenix).md"
    return child(folder, other) ?: make(folder, MARKDOWN, other)
  }

  private fun isAsWritten(path: String, file: Uri): Boolean {
    val content = activity.contentResolver.openInputStream(file)!!.use { it.readBytes() }
    return written.getString(path, null) == sum(content)
  }

  private fun sum(content: ByteArray): String =
    MessageDigest.getInstance("SHA-256").digest(content).joinToString("") { "%02x".format(it) }

  private fun folder(parts: List<String>): Uri {
    var place = ""
    return parts.fold(checkNotNull(root)) { above, name ->
      place = "$place/$name"
      folders.getOrPut(place) { child(above, name) ?: make(above, Document.MIME_TYPE_DIR, name) }
    }
  }

  private fun make(folder: Uri, type: String, name: String): Uri =
    checkNotNull(DocumentsContract.createDocument(activity.contentResolver, folder, type, name))

  private fun child(folder: Uri, name: String): Uri? {
    val children =
      DocumentsContract.buildChildDocumentsUriUsingTree(folder, DocumentsContract.getDocumentId(folder))
    val asked = arrayOf(Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME)
    activity.contentResolver.query(children, asked, null, null, null)?.use { rows ->
      while (rows.moveToNext()) {
        if (rows.getString(1) == name) {
          return DocumentsContract.buildDocumentUriUsingTree(folder, rows.getString(0))
        }
      }
    }
    return null
  }

  private companion object {
    const val MARKDOWN = "text/markdown"
  }
}
