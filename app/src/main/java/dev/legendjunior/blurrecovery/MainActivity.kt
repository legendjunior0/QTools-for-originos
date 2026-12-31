package dev.legendjunior.blurrecovery

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
 override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  val root=LinearLayout(this).apply { orientation=LinearLayout.VERTICAL; setPadding(32,40,32,24) }
  root.addView(TextView(this).apply { text="Blur Recovery"; textSize=26f })
  root.addView(TextView(this).apply {
   text="Rootless Wireless Debugging recovery. Grant WRITE_SECURE_SETTINGS once from a paired ADB shell. The app remembers the last verified successful method. Accessibility fallback is optional and user-enabled. No method can override Android/OEM policy."
   textSize=16f
  })
  root.addView(Button(this).apply { text="Start recovery"; setOnClickListener { startForegroundService(Intent(this@MainActivity,RecoveryService::class.java)) } })
  root.addView(Button(this).apply { text="Accessibility settings"; setOnClickListener { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) } })
  root.addView(Button(this).apply { text="Developer options"; setOnClickListener { startActivity(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS)) } })
  root.addView(Button(this).apply { text="Wi-Fi settings"; setOnClickListener { startActivity(Intent(Settings.ACTION_WIFI_SETTINGS)) } })
  setContentView(root)
 }
}
