package dev.legendjunior.blurrecovery

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.RemoteInput
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import com.flyfishxu.kadb.mdns.KadbMdnsAndroid
import com.flyfishxu.kadb.mdns.MdnsDiscoveryState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

class PairingService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var discovery: KadbMdnsAndroid? = null
    @Volatile private var discoveryState = MdnsDiscoveryState()
    private val prefs by lazy { getSharedPreferences(PREFS, MODE_PRIVATE) }
    private val notifications by lazy { getSystemService(NotificationManager::class.java) }

    override fun onCreate() {
        super.onCreate()
        createChannel()
        runCatching { AdbLocalClient.prepare(applicationContext) }
            .onFailure { Log.e(TAG, "Could not initialize persistent ADB identity", it) }
        startDiscovery()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForegroundCompat()
        when (intent?.action) {
            ACTION_SUBMIT_CODE -> {
                val code = RemoteInput.getResultsFromIntent(intent)
                    ?.getCharSequence(KEY_PAIR_CODE)?.toString()?.trim().orEmpty()
                if (code.isNotBlank()) scope.launch { pairAndGrant(code) }
                else updateNotification("Enter the six-digit code from the Android pairing screen.")
            }
            ACTION_CANCEL -> {
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
            else -> updateNotification("Open Developer Options → Wireless debugging → Pair device with pairing code.")
        }
        return START_NOT_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        runCatching { discovery?.close() }
        discovery = null
        scope.cancel()
        super.onDestroy()
    }

    private fun startDiscovery() {
        if (discovery != null) return
        val mdns = KadbMdnsAndroid(applicationContext)
        discovery = mdns
        runCatching { mdns.start() }.onFailure {
            Log.e(TAG, "mDNS discovery could not start", it)
            updateNotification("mDNS discovery failed: ${it.message}")
        }
        scope.launch {
            mdns.state.collect { state ->
                discoveryState = state
                if (state.pairDevices.isNotEmpty()) {
                    val endpoint = state.pairDevices.last()
                    updateNotification("Pairing service found on port ${endpoint.port}. Enter its six-digit code here.")
                }
            }
        }
    }

    private suspend fun pairAndGrant(code: String) {
        if (code.length != 6 || code.any { it !in '0'..'9' }) {
            updateNotification("Invalid code. Enter exactly six digits.")
            return
        }
        updateNotification("Finding the current pairing endpoint…")
        val current = discoveryState
        val state = if (current.pairDevices.isNotEmpty()) current
            else withTimeoutOrNull(25_000L) {
                discovery?.state?.first { it.pairDevices.isNotEmpty() }
            }
        val endpoints = state?.pairDevices.orEmpty()
        if (endpoints.isEmpty()) {
            updateNotification("No pairing endpoint found. Keep the system pair-with-code screen open and try again.")
            return
        }

        updateNotification("Pairing with this device…")
        val paired = AdbLocalClient.pair(applicationContext, endpoints, code)
        if (paired.isFailure) {
            updateNotification("Pairing failed: ${paired.exceptionOrNull()?.message ?: "unknown error"}")
            return
        }

        updateNotification("Paired. Connecting to the device's ADB shell…")
        val session = AdbLocalClient.connect(applicationContext, 24_000L)
        if (session == null) {
            prefs.edit().putBoolean(KEY_PAIRED, true).apply()
            updateNotification("Pairing saved, but the shell did not connect. Re-enable Wireless Debugging and tap Try recovery.")
            return
        }

        session.use {
            val grant = it.shell("pm grant dev.legendjunior.blurrecovery android.permission.WRITE_SECURE_SETTINGS")
            delay(350)
            val permissionGranted = checkSelfPermission(android.Manifest.permission.WRITE_SECURE_SETTINGS) ==
                android.content.pm.PackageManager.PERMISSION_GRANTED
            prefs.edit()
                .putBoolean(KEY_PAIRED, true)
                .putBoolean(KEY_SECURE_PERMISSION, permissionGranted)
                .putString(KEY_PAIR_STATUS, if (permissionGranted) "Paired · secure-settings permission granted" else "Paired · secure-settings grant failed")
                .apply()
            if (permissionGranted) {
                updateNotification("Setup complete. ADB pairing is saved and WRITE_SECURE_SETTINGS is granted.")
            } else {
                updateNotification("Paired, but Android rejected the permission grant: ${grant.output.ifBlank { "no shell output" }}")
            }
        }

        delay(3_500)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Wireless debugging pairing",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Enter the Android Wireless Debugging pairing code without leaving its system dialog."
                setSound(null, null)
                setShowBadge(false)
            }
            notifications.createNotificationChannel(channel)
        }
    }

    private fun startForegroundCompat() {
        val notification = buildNotification("Waiting for the Wireless Debugging pairing code…")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun updateNotification(text: String) {
        runCatching { notifications.notify(NOTIFICATION_ID, buildNotification(text)) }
    }

    private fun buildNotification(text: String): Notification {
        val openApp = Intent(this, MainActivity::class.java)
        val openPending = PendingIntent.getActivity(
            this, 501, openApp,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val serviceIntent = Intent(this, PairingService::class.java).setAction(ACTION_SUBMIT_CODE)
        val codePending = PendingIntent.getService(
            this, 502, serviceIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
        )
        val input = RemoteInput.Builder(KEY_PAIR_CODE).setLabel("Six-digit pairing code").build()

        return if (Build.VERSION.SDK_INT >= 26) {
            Notification.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_warning)
                .setContentTitle("Blur Recovery · Pair this device")
                .setContentText(text)
                .setStyle(Notification.BigTextStyle().bigText(text))
                .setContentIntent(openPending)
                .setOngoing(true)
                .addAction(Notification.Action.Builder(
                    android.R.drawable.ic_menu_send, "Enter pairing code", codePending
                ).addRemoteInput(input).build())
                .build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setSmallIcon(android.R.drawable.stat_sys_warning)
                .setContentTitle("Blur Recovery · Pair this device")
                .setContentText(text)
                .setContentIntent(openPending)
                .setOngoing(true)
                .build()
        }
    }

    companion object {
        private const val TAG = "BlurRecoveryPair"
        private const val PREFS = "blur_recovery"
        private const val KEY_PAIRED = "adb_paired"
        private const val KEY_SECURE_PERMISSION = "secure_settings_granted"
        private const val KEY_PAIR_STATUS = "pair_status"
        private const val CHANNEL_ID = "blur_pairing"
        private const val NOTIFICATION_ID = 701
        private const val KEY_PAIR_CODE = "pairing_code"
        const val ACTION_SUBMIT_CODE = "dev.legendjunior.blurrecovery.SUBMIT_CODE"
        const val ACTION_CANCEL = "dev.legendjunior.blurrecovery.CANCEL_PAIRING"
    }
}
