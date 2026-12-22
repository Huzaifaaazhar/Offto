// A debugging aid for test builds, off unless OFFTO_CRASH_SCREEN=1 is set when the native project is generated.
//
// When the app dies from an uncaught exception, Android only says "keeps stopping" and the reason is visible only to a
// computer. This installs a handler that opens a separate screen with the stack trace, which can be copied or shared.
// It covers errors on the Java/Kotlin side and JavaScript errors that React Native turns into exceptions (the message
// of those names the failing call).
//
// A native library crashing the whole process cannot be caught while it happens, so the next launch asks Android why the
// last run ended (ApplicationExitInfo, API 30+), reads the crash dump it keeps, and adds the app's own recent log lines.
const fs = require('fs');
const path = require('path');
const { withMainApplication, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const KOTLIN = (pkg) => `package ${pkg}

import android.app.Activity
import android.app.ActivityManager
import android.app.Application
import android.app.ApplicationExitInfo
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

/** Test builds only: shows an uncaught exception on screen instead of the system "keeps stopping" dialog. */
object CrashReporter {
  /** The crash screen runs in its own process, which has no need to start the app. */
  fun inCrashProcess(): Boolean = Build.VERSION.SDK_INT >= 28 && Application.getProcessName().endsWith(":crash")

  fun install(app: Application) {
    if (inCrashProcess()) return
    reportPreviousRun(app)
    Thread.setDefaultUncaughtExceptionHandler { thread, error ->
      try {
        val text = StringBuilder()
        text.append("Thread: ").append(thread.name).append("\\n")
        text.append("Android ").append(android.os.Build.VERSION.RELEASE).append(" (API ").append(android.os.Build.VERSION.SDK_INT).append(")")
        text.append(", ").append(android.os.Build.MANUFACTURER).append(" ").append(android.os.Build.MODEL).append("\\n")
        text.append("ABIs: ").append(android.os.Build.SUPPORTED_ABIS.joinToString()).append("\\n\\n")
        var e: Throwable? = error
        var depth = 0
        while (e != null && depth < 6) {
          text.append(if (depth == 0) "" else "Caused by: ").append(e.toString()).append("\\n")
          e.stackTrace.take(40).forEach { text.append("    at ").append(it.toString()).append("\\n") }
          e = e.cause
          depth++
        }
        val intent = Intent(app, CrashActivity::class.java)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
          .putExtra("report", text.toString().take(60000))
        app.startActivity(intent)
        Thread.sleep(800)
      } catch (_: Throwable) {
      }
      android.os.Process.killProcess(android.os.Process.myPid())
      System.exit(10)
    }
  }

  private fun reasonName(r: Int): String = when (r) {
    1 -> "EXIT_SELF"; 2 -> "SIGNALED"; 3 -> "LOW_MEMORY"; 4 -> "CRASH (Java, Kotlin or JavaScript)"; 5 -> "CRASH_NATIVE"
    6 -> "ANR"; 7 -> "INITIALIZATION_FAILURE"; 8 -> "PERMISSION_CHANGE"; 9 -> "EXCESSIVE_RESOURCE_USAGE"
    10 -> "USER_REQUESTED"; 11 -> "USER_STOPPED"; 12 -> "DEPENDENCY_DIED"; 13 -> "OTHER"; 14 -> "FREEZER"
    else -> "reason " + r
  }

  /** The readable text runs inside a binary dump: file names, function names and messages. */
  private fun printable(bytes: ByteArray, cap: Int): String {
    val out = StringBuilder()
    val cur = StringBuilder()
    for (b in bytes) {
      val c = b.toInt() and 0xff
      if (c in 32..126) {
        cur.append(c.toChar())
      } else {
        if (cur.length >= 5) out.append(cur).append('\\n')
        cur.setLength(0)
      }
      if (out.length > cap) break
    }
    if (cur.length >= 5) out.append(cur).append('\\n')
    return out.toString().take(cap)
  }

  /** The app can read its own log lines, including those of the run that just died. */
  private fun ownLogs(): String {
    return try {
      val p = Runtime.getRuntime().exec(arrayOf("logcat", "-d", "-v", "threadtime", "-t", "1500"))
      val lines = p.inputStream.bufferedReader().readLines()
      p.destroy()
      val keep = Regex("ReactNative|Reanimated|worklet|AndroidRuntime|FATAL|libc|SIGSEGV|SIGABRT|Fatal signal|JSError|terminat|Svg|svg|Hermes|hermes|Expo|expo|abort|Abort| E | F ")
      lines.filter { keep.containsMatchIn(it) }.takeLast(220).joinToString("\\n")
    } catch (t: Throwable) {
      "logcat unavailable: " + t
    }
  }

  /** Android keeps the reason each run of the app ended. If the last one was a crash, show it on this launch. */
  private fun reportPreviousRun(app: Application) {
    if (Build.VERSION.SDK_INT < 30) return
    Thread {
      try {
        val prefs = app.getSharedPreferences("offto-crash", Context.MODE_PRIVATE)
        val seen = prefs.getLong("seen", 0L)
        val bad = setOf(
          ApplicationExitInfo.REASON_CRASH, ApplicationExitInfo.REASON_CRASH_NATIVE, ApplicationExitInfo.REASON_ANR,
          ApplicationExitInfo.REASON_INITIALIZATION_FAILURE, ApplicationExitInfo.REASON_SIGNALED,
        )
        val am = app.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val last = am.getHistoricalProcessExitReasons(app.packageName, 0, 10)
          .filter { it.processName == app.packageName && it.timestamp > seen && it.reason in bad }
          .maxByOrNull { it.timestamp } ?: return@Thread
        prefs.edit().putLong("seen", last.timestamp).apply()

        val out = StringBuilder()
        out.append("THE PREVIOUS RUN ENDED BADLY\\n")
        out.append("Reason: ").append(reasonName(last.reason)).append("\\n")
        out.append("Description: ").append(last.description).append("\\n")
        out.append("Status: ").append(last.status).append("\\n")
        out.append("Android ").append(Build.VERSION.RELEASE).append(" (API ").append(Build.VERSION.SDK_INT).append("), ")
        out.append(Build.MANUFACTURER).append(" ").append(Build.MODEL).append(", ABIs ").append(Build.SUPPORTED_ABIS.joinToString()).append("\\n")
        out.append("Memory in use then: ").append(last.rss / 1024).append(" MB\\n\\n")

        val dump = try {
          last.traceInputStream?.use { input ->
            val bos = java.io.ByteArrayOutputStream()
            val buf = ByteArray(8192)
            var total = 0
            while (total < 700000) {
              val n = input.read(buf)
              if (n <= 0) break
              bos.write(buf, 0, n)
              total += n
            }
            bos.toByteArray()
          }
        } catch (_: Throwable) { null }
        if (dump != null) {
          out.append("CRASH DUMP (").append(dump.size).append(" bytes), readable text:\\n")
          out.append(printable(dump, 14000)).append("\\n")
        } else {
          out.append("No crash dump was kept by Android for this run.\\n\\n")
        }
        out.append("OWN LOG LINES:\\n").append(ownLogs())

        Thread.sleep(1500)
        app.startActivity(
          Intent(app, CrashActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            .putExtra("report", out.toString().take(100000))
        )
      } catch (_: Throwable) {
      }
    }.start()
  }
}

/** Runs in its own process so it survives the crash of the app. */
class CrashActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val report = intent.getStringExtra("report") ?: "No details were captured."
    val pad = (16 * resources.displayMetrics.density).toInt()
    val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.WHITE); setPadding(pad, pad * 2, pad, pad) }
    root.addView(TextView(this).apply { text = if (report.startsWith("THE PREVIOUS RUN")) "Offto crashed last time" else "Offto hit a problem"; textSize = 22f; setTextColor(Color.BLACK); setTypeface(null, Typeface.BOLD) })
    root.addView(TextView(this).apply { text = "Tap Share and send this to whoever is fixing the app."; textSize = 14f; setTextColor(Color.DKGRAY); setPadding(0, pad / 2, 0, pad / 2) })
    val buttons = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.START }
    buttons.addView(Button(this).apply {
      text = "Share"
      setOnClickListener {
        startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, report), "Share the crash details"))
      }
    })
    buttons.addView(Button(this).apply {
      text = "Copy"
      setOnClickListener {
        (getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("crash", report))
        Toast.makeText(this@CrashActivity, "Copied", Toast.LENGTH_SHORT).show()
      }
    })
    root.addView(buttons)
    val body = TextView(this).apply { text = report; textSize = 11f; setTextColor(Color.BLACK); typeface = Typeface.MONOSPACE; setTextIsSelectable(true) }
    root.addView(ScrollView(this).apply { addView(body) }, LinearLayout.LayoutParams(-1, 0, 1f))
    setContentView(root)
  }
}
`;

module.exports = function withCrashScreen(config) {
  if (process.env.OFFTO_CRASH_SCREEN !== '1') return config;

  config = withDangerousMod(config, ['android', async (cfg) => {
    const pkg = cfg.android?.package;
    const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/java', ...pkg.split('.'));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'CrashReporter.kt'), KOTLIN(pkg));
    return cfg;
  }]);

  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    app.activity = app.activity ?? [];
    if (!app.activity.some((a) => a.$['android:name'] === '.CrashActivity')) {
      app.activity.push({ $: { 'android:name': '.CrashActivity', 'android:process': ':crash', 'android:taskAffinity': cfg.android.package + '.crash', 'android:exported': 'false', 'android:theme': '@android:style/Theme.DeviceDefault.Light.NoActionBar' } });
    }
    return cfg;
  });

  config = withMainApplication(config, (cfg) => {
    const src = cfg.modResults.contents;
    if (!src.includes('CrashReporter.install')) {
      cfg.modResults.contents = src.replace(/override fun onCreate\(\) \{\s*\n(\s*)super\.onCreate\(\)/, (m, indent) => `override fun onCreate() {\n${indent}CrashReporter.install(this)\n${indent}super.onCreate()\n${indent}if (CrashReporter.inCrashProcess()) return`);
    }
    return cfg;
  });

  return config;
};
