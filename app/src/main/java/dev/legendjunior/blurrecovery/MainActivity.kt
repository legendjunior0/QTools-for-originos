package dev.legendjunior.blurrecovery

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.color.MaterialColors

class MainActivity : Activity() {
    private val prefs by lazy { getSharedPreferences("blur_recovery", MODE_PRIVATE) }
    private lateinit var setupStatus: TextView
    private lateinit var recoveryStatus: TextView
    private var pendingPairStart = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        render()
    }

    override fun onResume() {
        super.onResume()
        if (::setupStatus.isInitialized) refreshStatus()
    }

    private fun render() {
        val surface = MaterialColors.getColor(this, com.google.android.material.R.attr.colorSurface, 0xfff7f8fa.toInt())
        val scroll = ScrollView(this).apply {
            setBackgroundColor(surface)
            isFillViewport = true
            clipToPadding = false
        }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(12), dp(20), dp(28))
        }

        root.addView(ShaderHeader(this).apply {
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(176)).apply {
                bottomMargin = dp(18)
            }
        })

        addSectionTitle(root, "Device connection", "Pair once. The app keeps its ADB identity on this device.")
        val setupCard = card()
        val setupContent = verticalContent()
        setupStatus = bodyText("")
        setupContent.addView(setupStatus)
        setupContent.addView(button("Pair this device", MaterialButton.ICON_GRAVITY_TEXT_START) { beginPairing() })
        setupContent.addView(button("Open Developer Options", MaterialButton.ICON_GRAVITY_TEXT_START) {
            openSettings(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS))
        }, top = 8)
        setupContent.addView(button("Accessibility fallback settings", MaterialButton.ICON_GRAVITY_TEXT_START) {
            openSettings(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
        }, top = 8)
        setupContent.addView(button("Battery and background settings", MaterialButton.ICON_GRAVITY_TEXT_START) {
            openSettings(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }, top = 8)
        setupCard.addView(setupContent)
        root.addView(setupCard)

        addSectionTitle(root, "Automatic recovery", "Use the last successful method first, then try the remaining methods.")
        val recoveryCard = card()
        val recoveryContent = verticalContent()
        addPreference(
            recoveryContent,
            "Recover automatically",
            "Monitor boot and Wi-Fi reconnection. OriginOS may require Autostart and unrestricted battery use.",
            "auto_recovery_enabled",
            false
        ) { enabled ->
            if (enabled) RecoveryMonitorService.start(this, "automatic recovery enabled")
            else RecoveryMonitorService.stop(this)
            refreshStatus()
        }
        addPreference(
            recoveryContent,
            "Disable Wireless Debugging after restore",
            "Disconnects the ADB session and asks Android to turn Wireless Debugging off.",
            BlurSettings.KEY_DISABLE_ADB_AFTER,
            true
        )
        addPreference(
            recoveryContent,
            "Restart System UI after restore",
            "Attempts a System UI process restart so debug blur properties can be re-read. Some ROMs deny this to the shell.",
            BlurSettings.KEY_RESTART_SYSTEM_UI,
            false
        )
        recoveryCard.addView(recoveryContent)
        root.addView(recoveryCard)

        addSectionTitle(root, "Blur options", "Only the selected blur-related settings are changed.")
        val blurCard = card()
        val blurContent = verticalContent()
        addPreference(blurContent, "Wallpaper blur", "Shared ColorOS blur switch.", BlurSettings.KEY_WALLPAPER, true)
        addPreference(blurContent, "Control Centre blur", "Material blur effect in Control Centre.", BlurSettings.KEY_CONTROL_CENTER, true)
        addPreference(blurContent, "Control Centre Gaussian blur", "Gaussian blur property. Requires compatible OriginOS / ColorOS build.", BlurSettings.KEY_GAUSSIAN, true)
        addPreference(blurContent, "Live alert blur", "Live alert blur property; may require System UI restart.", BlurSettings.KEY_ALERT, true)
        blurCard.addView(blurContent)
        root.addView(blurCard)

        addSectionTitle(root, "Recovery status", "The most recent attempt and the method that worked.")
        val statusCard = card()
        val statusContent = verticalContent()
        recoveryStatus = bodyText("")
        statusContent.addView(recoveryStatus)
        statusContent.addView(button("Run recovery now") {
            RecoveryMonitorService.start(this, "manual request")
        }, top = 12)
        statusContent.addView(button("Stop recovery monitor", MaterialButton.ICON_GRAVITY_TEXT_START) {
            RecoveryMonitorService.stop(this)
            prefs.edit().putBoolean("auto_recovery_enabled", false).apply()
            refreshStatus()
        }, top = 8)
        statusCard.addView(statusContent)
        root.addView(statusCard)

        root.addView(TextView(this).apply {
            text = "No root or Shizuku. Accessibility is an optional fallback and may be visible to apps that inspect enabled services. Android and OriginOS can still block recovery actions."
            textSize = 12f
            setTextColor(MaterialColors.getColor(this, com.google.android.material.R.attr.colorOnSurfaceVariant, 0xff687386.toInt()))
            setPadding(dp(4), dp(16), dp(4), 0)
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
            Toast.makeText(this, "Open Wireless Debugging → Pair device with pairing code. Enter the code in the Blur Recovery notification.", Toast.LENGTH_LONG).show()
            openSettings(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS))
        } catch (error: Throwable) {
            Toast.makeText(this, "Could not start pairing: ${error.message}", Toast.LENGTH_LONG).show()
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQUEST_NOTIFICATIONS && pendingPairStart) {
            if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) launchPairing()
            else Toast.makeText(this, "Notification permission is needed for pairing-code entry.", Toast.LENGTH_LONG).show()
        }
    }

    private fun refreshStatus() {
        val paired = prefs.getBoolean("adb_paired", false)
        val secure = checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS) == PackageManager.PERMISSION_GRANTED
        val preferred = prefs.getString("last_successful_method", "Not learned yet")
        val last = prefs.getString("last_result", "No recovery has run yet.")
        val auto = prefs.getBoolean("auto_recovery_enabled", false)
        val pairStatus = prefs.getString("pair_status", if (paired) "Paired" else "Not paired")
        setupStatus.text = "ADB pairing     ${if (paired) "Paired" else "Not paired"}\n" +
            "Secure Settings     ${if (secure) "Granted" else "Not granted · Accessibility fallback available"}\n" +
            (pairStatus ?: "")
        recoveryStatus.text = "Automatic recovery     ${if (auto) "On" else "Off"}\n" +
            "Preferred method     $preferred\n\n$last"
    }

    private fun addSectionTitle(root: LinearLayout, title: String, subtitle: String) {
        root.addView(TextView(this).apply {
            text = title
            textSize = 20f
            setTextColor(MaterialColors.getColor(this, com.google.android.material.R.attr.colorOnSurface, 0xff20242a.toInt()))
            setTypeface(typeface, android.graphics.Typeface.BOLD)
            setPadding(dp(2), dp(22), dp(2), dp(3))
        })
        root.addView(TextView(this).apply {
            text = subtitle
            textSize = 13f
            setTextColor(MaterialColors.getColor(this, com.google.android.material.R.attr.colorOnSurfaceVariant, 0xff687386.toInt()))
            setPadding(dp(2), 0, dp(2), dp(10))
        })
    }

    private fun card(): MaterialCardView = MaterialCardView(this).apply {
        radius = dp(20).toFloat()
        cardElevation = 0f
        strokeWidth = dp(1)
        strokeColor = MaterialColors.getColor(this, com.google.android.material.R.attr.colorOutlineVariant, 0xffdce1e8.toInt())
        setCardBackgroundColor(MaterialColors.getColor(this, com.google.android.material.R.attr.colorSurfaceContainerLow, 0xfff1f3f6.toInt()))
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
            bottomMargin = dp(8)
        }
    }

    private fun verticalContent() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(16), dp(14), dp(16), dp(16))
    }

    private fun addPreference(
        parent: LinearLayout,
        title: String,
        description: String,
        key: String,
        default: Boolean,
        onChanged: ((Boolean) -> Unit)? = null
    ) {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = android.view.Gravity.CENTER_VERTICAL
            setPadding(0, dp(7), 0, dp(7))
        }
        val texts = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        texts.addView(TextView(this).apply {
            text = title
            textSize = 15f
            setTextColor(MaterialColors.getColor(this, com.google.android.material.R.attr.colorOnSurface, 0xff20242a.toInt()))
        })
        texts.addView(TextView(this).apply {
            text = description
            textSize = 12f
            setTextColor(MaterialColors.getColor(this, com.google.android.material.R.attr.colorOnSurfaceVariant, 0xff687386.toInt()))
            setPadding(0, dp(3), dp(8), 0)
        })
        val toggle = MaterialSwitch(this).apply {
            isChecked = prefs.getBoolean(key, default)
            contentDescription = title
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean(key, checked).apply()
                onChanged?.invoke(checked)
            }
        }
        row.addView(texts)
        row.addView(toggle)
        parent.addView(row)
    }

    private fun button(label: String, iconGravity: Int = MaterialButton.ICON_GRAVITY_TEXT_START, action: () -> Unit): MaterialButton =
        MaterialButton(this).apply {
            text = label
            isAllCaps = false
            this.iconGravity = iconGravity
            setOnClickListener { action() }
        }

    private fun LinearLayout.addView(view: View, top: Int) {
        addView(view, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
            topMargin = dp(top)
        })
    }

    private fun bodyText(value: String) = TextView(this).apply {
        text = value
        textSize = 13f
        setTextColor(MaterialColors.getColor(this, com.google.android.material.R.attr.colorOnSurfaceVariant, 0xff596474.toInt()))
        setPadding(dp(2), dp(2), dp(2), dp(4))
    }

    private fun openSettings(intent: Intent) {
        try { startActivity(intent) }
        catch (_: Throwable) { startActivity(Intent(Settings.ACTION_SETTINGS)) }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private class ShaderHeader(context: Context) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.WHITE
            textSize = 28f * resources.displayMetrics.density
            typeface = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL)
        }
        private val subPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = 0xffe3e9ed.toInt()
            textSize = 13f * resources.displayMetrics.density
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val w = width.toFloat()
            val h = height.toFloat()
            paint.shader = LinearGradient(0f, 0f, w, h,
                intArrayOf(0xff293c4b.toInt(), 0xff526b79.toInt(), 0xff354c5c.toInt()),
                floatArrayOf(0f, 0.58f, 1f), Shader.TileMode.CLAMP)
            canvas.drawRoundRect(0f, 0f, w, h, 26f * resources.displayMetrics.density, 26f * resources.displayMetrics.density, paint)
            paint.shader = RadialGradient(w * 0.88f, h * 0.18f, w * 0.62f,
                intArrayOf(0x335e91a6, 0x005e91a6), null, Shader.TileMode.CLAMP)
            canvas.drawRoundRect(0f, 0f, w, h, 26f * resources.displayMetrics.density, 26f * resources.displayMetrics.density, paint)
            paint.shader = null
            val x = 22f * resources.displayMetrics.density
            canvas.drawText("Blur Recovery", x, h * 0.48f, textPaint)
            canvas.drawText("ORIGINOS  ·  BLUR RESTORE", x, h * 0.48f + 26f * resources.displayMetrics.density, subPaint)
        }
    }

    companion object { private const val REQUEST_NOTIFICATIONS = 901 }
}
