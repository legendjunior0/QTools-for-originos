package dev.legendjunior.blurrecovery

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast

class MainActivity : Activity() {
    private lateinit var statusView: TextView
    private lateinit var setupView: TextView
    private var pendingPairStart = false

    private val prefs by lazy { getSharedPreferences("blur_recovery", MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        render()
    }

    override fun onResume() {
        super.onResume()
        if (::statusView.isInitialized) refreshStatus()
    }

    private fun render() {
        val scroll = ScrollView(this)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(28), dp(20), dp(28))
        }

        root.addView(TextView(this).apply {
            text = "Blur Recovery"
            textSize = 28f
            setTextColor(0xff182033.toInt())
        })
        root.addView(TextView(this).apply {
            text = "Automatically restore ColorOS / OriginOS blur settings after reboot and Wi-Fi reconnection."
            textSize = 15f
            setTextColor(0xff586174.toInt())
            setPadding(0, dp(6), 0, dp(16))
        })

        addSection(root, "1 · One-time setup")
        setupView = TextView(this).apply {
            textSize = 14f
            setTextColor(0xff293247.toInt())
            setPadding(0, 0, 0, dp(10))
            text = "Pair this app with this phone's Wireless Debugging service once. After pairing, the app grants WRITE_SECURE_SETTINGS to itself through its local ADB shell."
        }
        root.addView(setupView)
        root.addView(makeButton("Pair this device") { beginPairing() })
        root.addView(makeButton("Open Developer Options") {
            openSettings(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS))
        })
        root.addView(makeButton("Open Accessibility settings") {
            openSettings(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        })
        root.addView(makeButton("Battery / background activity settings") {
            openSettings(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        })

        addSection(root, "2 · Automatic recovery")
        addToggle(
            root,
            "Recover after reboot and Wi-Fi reconnect",
            "Keeps a small foreground monitor active. ColorOS may also require Autostart and unrestricted background activity.",
            "auto_recovery_enabled",
            false
        ) { enabled ->
            if (enabled) {
                RecoveryMonitorService.start(this, "automatic recovery enabled")
                Toast.makeText(this, "Automatic recovery enabled", Toast.LENGTH_SHORT).show()
            } else {
                RecoveryMonitorService.stop(this)
                Toast.makeText(this, "Automatic recovery disabled", Toast.LENGTH_SHORT).show()
            }
        }
        addToggle(
            root,
            "Turn Wireless Debugging off after successful restore",
            "Reduces the time Wireless Debugging remains enabled. Developer Options stays enabled.",
            BlurSettings.KEY_DISABLE_ADB_AFTER,
            true
        )

        addSection(root, "3 · Blur settings to restore")
        addToggle(root, "Wallpaper blur", "Uses animationBlurrySwitch.", BlurSettings.KEY_WALLPAPER, true)
        addToggle(root, "Control Centre blur", "Uses system_material_blur_enable and the shared blur animation switch.", BlurSettings.KEY_CONTROL_CENTER, true)
        addToggle(root, "Control Centre Gaussian blur", "Uses debug.systemui.gaussblur_level. ColorOS build support varies.", BlurSettings.KEY_GAUSSIAN, true)
        addToggle(root, "Live alert blur", "Uses debug.systemui.anim_level. SystemUI may need to restart before it reads the value.", BlurSettings.KEY_ALERT, true)

        addSection(root, "4 · Status and actions")
        statusView = TextView(this).apply {
            textSize = 14f
            setTextColor(0xff293247.toInt())
            setPadding(dp(12), dp(12), dp(12), dp(12))
            setBackgroundColor(0xffedf1f7.toInt())
        }
        root.addView(statusView)
        root.addView(makeButton("Try recovery now") {
            RecoveryMonitorService.start(this, "manual request")
        })
        root.addView(makeButton("Stop automatic recovery") {
            RecoveryMonitorService.stop(this)
            prefs.edit().putBoolean("auto_recovery_enabled", false).apply()
            refreshStatus()
        })
        root.addView(TextView(this).apply {
            text = "No root or Shizuku is used. The app does not hide debugging from other apps. Accessibility fallback is optional and may be visible to apps that inspect enabled Accessibility services. Android / ColorOS can still block every available method."
            textSize = 12f
            setTextColor(0xff687386.toInt())
            setPadding(0, dp(16), 0, 0)
        })

        scroll.addView(root)
        setContentView(scroll)
        refreshStatus()
    }

    private fun beginPairing() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            pendingPairStart = true
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQUEST_NOTIFICATIONS)
            return
        }
        launchPairing()
    }

    private fun launchPairing() {
        pendingPairStart = false
        try {
            val service = Intent(this, PairingService::class.java)
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(service) else startService(service)
            Toast.makeText(
                this,
                "Open Wireless Debugging → Pair device with pairing code. Enter the code in the Blur Recovery notification.",
                Toast.LENGTH_LONG
            ).show()
            openSettings(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS))
        } catch (error: Throwable) {
            Toast.makeText(this, "Could not start pairing: ${error.message}", Toast.LENGTH_LONG).show()
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQUEST_NOTIFICATIONS && pendingPairStart) {
            if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) launchPairing()
            else Toast.makeText(this, "Notification permission is needed to enter the pairing code without leaving Android Settings.", Toast.LENGTH_LONG).show()
        }
    }

    private fun refreshStatus() {
        val paired = prefs.getBoolean("adb_paired", false)
        val secure = checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS) == PackageManager.PERMISSION_GRANTED
        val preferred = prefs.getString("last_successful_method", "Not learned yet")
        val last = prefs.getString("last_result", "No recovery has run yet.")
        val auto = prefs.getBoolean("auto_recovery_enabled", false)
        val pairStatus = prefs.getString("pair_status", if (paired) "Paired" else "Not paired")
        setupView.text = "ADB pairing: ${if (paired) "complete" else "not complete"}\n" +
            "WRITE_SECURE_SETTINGS: ${if (secure) "granted" else "not granted"}\n" +
            "Setup: ${pairStatus ?: "unknown"}"
        statusView.text = "Automatic recovery: ${if (auto) "ON" else "OFF"}\n" +
            "Preferred successful method: $preferred\n\nLast result:\n$last"
    }

    private fun addSection(root: LinearLayout, title: String) {
        root.addView(TextView(this).apply {
            text = title
            textSize = 18f
            setTextColor(0xff182033.toInt())
            setPadding(0, dp(18), 0, dp(8))
        })
    }

    private fun addToggle(
        root: LinearLayout,
        title: String,
        description: String,
        key: String,
        default: Boolean,
        onChanged: ((Boolean) -> Unit)? = null
    ) {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), dp(10), dp(12), dp(10))
            setBackgroundColor(0xfff3f5f9.toInt())
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val label = TextView(this).apply {
            text = title
            textSize = 15f
            setTextColor(0xff20293b.toInt())
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val toggle = Switch(this).apply {
            isChecked = prefs.getBoolean(key, default)
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean(key, checked).apply()
                onChanged?.invoke(checked)
            }
        }
        row.addView(label)
        row.addView(toggle)
        container.addView(row)
        container.addView(TextView(this).apply {
            text = description
            textSize = 12f
            setTextColor(0xff697487.toInt())
            setPadding(0, dp(4), 0, 0)
        })
        val params = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        params.bottomMargin = dp(8)
        root.addView(container, params)
    }

    private fun makeButton(label: String, action: () -> Unit): Button =
        Button(this).apply {
            text = label
            isAllCaps = false
            setOnClickListener { action() }
        }

    private fun openSettings(intent: Intent) {
        try {
            startActivity(intent)
        } catch (_: Throwable) {
            startActivity(Intent(Settings.ACTION_SETTINGS))
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    companion object {
        private const val REQUEST_NOTIFICATIONS = 901
    }
}
