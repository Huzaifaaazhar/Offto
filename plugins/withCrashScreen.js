// A debugging aid for test builds, off unless OFFTO_CRASH_SCREEN=1 is set when the native project is generated.
//
// When the app dies from an uncaught exception, Android only says "keeps stopping" and the reason is visible only to a
// computer. This installs a handler that opens a separate screen with the stack trace, which can be copied or shared.
// It covers errors on the Java/Kotlin side and JavaScript errors that React Native turns into exceptions (the message
// of those names the failing call). It cannot catch a native library crashing the whole process.
const fs = require('fs');
const path = require('path');
const { withMainApplication, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const KOTLIN = (pkg) => `package ${pkg}

import android.app.Activity
import android.app.Application
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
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
  fun install(app: Application) {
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
}

/** Runs in its own process so it survives the crash of the app. */
class CrashActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val report = intent.getStringExtra("report") ?: "No details were captured."
    val pad = (16 * resources.displayMetrics.density).toInt()
    val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.WHITE); setPadding(pad, pad * 2, pad, pad) }
    root.addView(TextView(this).apply { text = "Offto hit a problem"; textSize = 22f; setTextColor(Color.BLACK); setTypeface(null, Typeface.BOLD) })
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
      app.activity.push({ $: { 'android:name': '.CrashActivity', 'android:process': ':crash', 'android:exported': 'false', 'android:theme': '@android:style/Theme.DeviceDefault.Light.NoActionBar' } });
    }
    return cfg;
  });

  config = withMainApplication(config, (cfg) => {
    const src = cfg.modResults.contents;
    if (!src.includes('CrashReporter.install')) {
      cfg.modResults.contents = src.replace(/override fun onCreate\(\) \{\s*\n(\s*)super\.onCreate\(\)/, (m, indent) => `override fun onCreate() {\n${indent}CrashReporter.install(this)\n${indent}super.onCreate()`);
    }
    return cfg;
  });

  return config;
};
