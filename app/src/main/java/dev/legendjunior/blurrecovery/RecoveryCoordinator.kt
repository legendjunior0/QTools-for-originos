package dev.legendjunior.blurrecovery

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.provider.Settings
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

object RecoveryCoordinator {
    private const val TAG = "BlurRecovery"
    private const val PREFS = "blur_recovery"
    private const val KEY_PAIRED = "adb_paired"
    private const val KEY_PREFERRED = "preferred_enable_method"
    private const val KEY_LAST_RESULT = "last_result"
    private const val KEY_LAST_METHOD = "last_successful_method"
    private const val KEY_SECURE_PERMISSION = "secure_settings_granted"

    enum class Method(val id: String, val title: String) {
        SECURE_SETTINGS("secure_settings", "Secure Settings"),
        ACCESSIBILITY_QUICK_SETTINGS("accessibility_quick_settings", "Accessibility · Quick Settings tile"),
        ACCESSIBILITY_DEVELOPER_OPTIONS("accessibility_developer_options", "Accessibility · Developer Options")
    }

    data class Outcome(
        val success: Boolean,
        val summary: String,
        val method: Method? = null,
        val blurResults: List<BlurSettings.ItemResult> = emptyList()
    )

    suspend fun run(context: Context, reason: String): Outcome = withContext(Dispatchers.IO) {
        val app = context.applicationContext
        val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (!prefs.getBoolean(KEY_PAIRED, false)) {
            return@withContext saveFailure(
                prefs,
                "ADB has not been paired yet. Tap Pair this device once and finish the six-digit pairing flow."
            )
        }

        val cm = app.getSystemService(ConnectivityManager::class.java)
        val network = cm.activeNetwork
        val caps = network?.let(cm::getNetworkCapabilities)
        if (caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) != true) {
            return@withContext saveFailure(prefs, "Waiting for a connected Wi-Fi network; recovery was not attempted.")
        }

        val preferredId = prefs.getString(KEY_PREFERRED, Method.SECURE_SETTINGS.id)
        val methods = buildList {
            Method.values().firstOrNull { it.id == preferredId }?.let(::add)
            Method.values().filterNot { it.id == preferredId }.forEach(::add)
        }
        val trace = mutableListOf<String>()

        for (method in methods) {
            val enabled = when (method) {
                Method.SECURE_SETTINGS -> enableThroughSecureSettings(app, trace)
                Method.ACCESSIBILITY_QUICK_SETTINGS -> requestAccessibility(
                    RecoveryAccessibilityService.Route.QUICK_SETTINGS_TILE, trace
                )
                Method.ACCESSIBILITY_DEVELOPER_OPTIONS -> requestAccessibility(
                    RecoveryAccessibilityService.Route.DEVELOPER_OPTIONS, trace
                )
            }
            if (!enabled) continue

            trace += "${method.title}: enabling attempted; waiting for ADB TLS discovery and shell verification."
            val session = AdbLocalClient.connect(app, 12_000L)
            if (session == null) {
                trace += "${method.title}: no authenticated ADB TLS shell appeared."
                continue
            }

            session.use { adb ->
                prefs.edit()
                    .putString(KEY_PREFERRED, method.id)
                    .putString(KEY_LAST_METHOD, method.title)
                    .putBoolean(KEY_SECURE_PERMISSION,
                        app.checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS) == PackageManager.PERMISSION_GRANTED)
                    .apply()

                val blur = BlurSettings.apply(adb, app)
                val selected = blur.filterNot { it.label == "Blur restoration" }
                val successes = selected.count { it.success }
                val allSucceeded = selected.isNotEmpty() && selected.all { it.success }

                val lines = mutableListOf<String>().apply {
                    add("Recovery method: ${method.title}")
                    add("ADB shell: authenticated as UID ${adb.shellUid} on discovered port ${adb.port}")
                    blur.forEach { add("${if (it.success) "OK" else "FAILED"} · ${it.label}: ${it.detail}") }
                }

                if (selected.any { it.success } && prefs.getBoolean(BlurSettings.KEY_RESTART_SYSTEM_UI, false)) {
                    val restart = BlurSettings.restartSystemUi(adb)
                    lines += "${if (restart.success) "OK" else "FAILED"} · ${restart.label}: ${restart.detail}"
                }

                var debuggingDisabled = false
                if (selected.isNotEmpty() && prefs.getBoolean(BlurSettings.KEY_DISABLE_ADB_AFTER, true)) {
                    debuggingDisabled = disableWirelessDebugging(app, adb)
                    lines += if (debuggingDisabled) "Wireless Debugging turned off after the restore attempt." else
                        "Could not turn Wireless Debugging off; the ADB client session was still disconnected."
                } else {
                    lines += "ADB client session will be disconnected; Wireless Debugging remains on (automatic turn-off is disabled or no blur options were selected)."
                }

                val success = successes > 0 && allSucceeded
                val summary = lines.joinToString("\n")
                prefs.edit()
                    .putString(KEY_LAST_RESULT, summary)
                    .putLong("last_run_epoch_ms", System.currentTimeMillis())
                    .putBoolean("last_run_success", success)
                    .apply()
                Log.i(TAG, "Recovery complete. method=${method.id}, success=$success, reason=$reason")
                return@withContext Outcome(success, summary, method, blur)
            }
        }

        val failure = (trace + "No method produced an authenticated ADB shell. Check pairing, Accessibility permission and ColorOS background restrictions.").joinToString("\n")
        saveFailure(prefs, failure)
    }

    private fun enableThroughSecureSettings(context: Context, trace: MutableList<String>): Boolean {
        val granted = context.checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS) ==
            PackageManager.PERMISSION_GRANTED
        if (!granted) {
            trace += "Secure Settings: WRITE_SECURE_SETTINGS is not granted."
            return false
        }
        return try {
            val cr = context.contentResolver
            val devWrite = Settings.Global.putInt(cr, "development_settings_enabled", 1)
            val adbWrite = Settings.Global.putInt(cr, "adb_wifi_enabled", 1)
            val devRead = Settings.Global.getInt(cr, "development_settings_enabled", 0) == 1
            val adbRead = Settings.Global.getInt(cr, "adb_wifi_enabled", 0) == 1
            val verified = devWrite && adbWrite && devRead && adbRead
            trace += "Secure Settings: Developer Options=${if (devRead) "on" else "off"}, Wireless Debugging flag=${if (adbRead) "on" else "off"}."
            verified
        } catch (error: SecurityException) {
            trace += "Secure Settings: OS denied the write: ${error.message}"
            false
        } catch (error: Throwable) {
            trace += "Secure Settings: ${error.message ?: "unknown error"}"
            false
        }
    }

    private fun requestAccessibility(
        route: RecoveryAccessibilityService.Route,
        trace: MutableList<String>
    ): Boolean {
        if (!RecoveryAccessibilityService.isEnabled) {
            trace += "${route.name}: Accessibility fallback is not enabled by the user."
            return false
        }
        val requested = RecoveryAccessibilityService.request(route)
        trace += if (requested) "${route.name}: accessibility action requested."
            else "${route.name}: accessibility service is not connected."
        return requested
    }

    private fun disableWirelessDebugging(context: Context, adb: LocalAdbSession): Boolean {
        val direct = if (context.checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS) ==
            PackageManager.PERMISSION_GRANTED) {
            runCatching {
                Settings.Global.putInt(context.contentResolver, "adb_wifi_enabled", 0) &&
                    Settings.Global.getInt(context.contentResolver, "adb_wifi_enabled", 1) == 0
            }.getOrDefault(false)
        } else false
        if (direct) return true

        val command = adb.shell("settings put global adb_wifi_enabled 0")
        if (!command.isSuccess) return false
        return runCatching {
            Settings.Global.getInt(context.contentResolver, "adb_wifi_enabled", 1) == 0
        }.getOrDefault(false)
    }

    private fun saveFailure(
        prefs: android.content.SharedPreferences,
        message: String
    ): Outcome {
        prefs.edit()
            .putString(KEY_LAST_RESULT, message)
            .putLong("last_run_epoch_ms", System.currentTimeMillis())
            .putBoolean("last_run_success", false)
            .apply()
        return Outcome(false, message)
    }
}
