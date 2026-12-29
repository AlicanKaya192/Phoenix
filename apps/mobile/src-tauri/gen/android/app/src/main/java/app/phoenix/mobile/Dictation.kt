package app.phoenix.mobile

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.webkit.JavascriptInterface
import org.json.JSONObject

/**
 * Writes what the user says with the phone's own recognizer. The page is told each part as it is
 * understood; nothing is kept here.
 */
class Dictation(private val activity: MainActivity) {
  private var recognizer: SpeechRecognizer? = null
  /** What to go on with once the user has let the app hear. */
  private var waiting: String? = null

  @JavascriptInterface
  fun isThere(): Boolean = SpeechRecognizer.isRecognitionAvailable(activity)

  @JavascriptInterface
  fun start(language: String) {
    activity.runOnUiThread {
      if (activity.checkSelfPermission(MICROPHONE) == PackageManager.PERMISSION_GRANTED) {
        listen(language)
      } else {
        waiting = language
        activity.requestPermissions(arrayOf(MICROPHONE), REQUEST)
      }
    }
  }

  /** What was said so far is still understood. */
  @JavascriptInterface
  fun stop() {
    activity.runOnUiThread { recognizer?.stopListening() }
  }

  fun answered(isGranted: Boolean) {
    val language = waiting ?: return
    waiting = null
    if (isGranted) listen(language) else tell("trouble", "not_allowed")
  }

  fun close() {
    recognizer?.destroy()
    recognizer = null
  }

  private fun listen(language: String) {
    close()
    val wish =
      Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
        .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        // Where the phone has the language itself, nothing said leaves it.
        .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
    recognizer =
      SpeechRecognizer.createSpeechRecognizer(activity).apply {
        setRecognitionListener(Listener())
        startListening(wish)
      }
    tell("listening", "")
  }

  private fun tell(kind: String, text: String) {
    activity.tellPage("phoenix-dictation", JSONObject().put("kind", kind).put("text", text))
  }

  private inner class Listener : RecognitionListener {
    override fun onPartialResults(partialResults: Bundle) = tell("part", heard(partialResults))

    override fun onResults(results: Bundle) {
      tell("text", heard(results))
      close()
    }

    override fun onError(error: Int) {
      val isSilence =
        error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
      tell(if (isSilence) "text" else "trouble", if (isSilence) "" else "failed")
      close()
    }

    override fun onReadyForSpeech(params: Bundle?) = Unit

    override fun onBeginningOfSpeech() = Unit

    override fun onRmsChanged(rmsdB: Float) = Unit

    override fun onBufferReceived(buffer: ByteArray?) = Unit

    override fun onEndOfSpeech() = Unit

    override fun onEvent(eventType: Int, params: Bundle?) = Unit

    private fun heard(results: Bundle): String =
      results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
  }

  companion object {
    const val REQUEST = 4781
    private const val MICROPHONE = Manifest.permission.RECORD_AUDIO
  }
}
