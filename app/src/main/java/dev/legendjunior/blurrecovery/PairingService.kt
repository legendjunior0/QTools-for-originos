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
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class PairingService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var discovery: AdbMdnsDiscovery? = null
    private val prefs by lazy { getSharedPreferences(PREFS, MODE_PRIVATE) }
    private val notifications by lazy { getSystemService(NotificationManager::class.java) }

    override fun onCreate() {
        super.onCreate()
        createChannel()
        runCatching { AdbLocalClient.prepare(applicationContext) }
            .onFailure { Log.e(TAG, "Could not initialize persistent ADB identity", it) }
        val mdns = AdbMdnsDiscovery(applicationContext)
        discovery = mdns
        mdns.start()
        scope.launch {
            while (discovery === mdns) {
                val endpoint = mdns.pairingEndpoints.lastOrNull()
                if (endpoint != null) {
                    updateNotification("Pairing service found on port ${endpoint.port}. Enter its six-digit code here.")
                }
                delay(1_000)
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForegroundCompat("Waiting for the Wireless Debugging pairing code…")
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

    private suspend fun pairAndGrant(code: String) {
        if (code.length != 6 || code.any { it !in '0'..'9' }) {
            updateNotification("Invalid code. Enter exactly six digits.")
            return
        }
        val mdns = discovery
        if (mdns == null) {
            updateNotification("Pairing discovery is unavailable. Restart the pairing flow.")
            return
        }

        updateNotification("Finding the current pairing endpoint…")
        val deadline = System.currentTimeMillis() + 25_000L
        while (mdns.pairingEndpoints.isEmpty() && System.currentTimeMillis() < deadline) delay(250)
        val endpoints = mdns.pairingEndpoints.toList()
        if (endpoints.isEmpty()) {
            updateNotification("No pairing endpoint found. Keep Android's pair-with-code screen open and try again.")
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

        session.use { adb ->
            val grant = adb.shell("pm grant dev.legendjunior.blurrecovery android.permission.WRITE_SECURE_SETTINGS")
            delay(300)
            val permissionGranted = checkSelfPermission(android.Manifest.permission.WRITE_SECURE_SETTINGS) ==
                android.content.pm.PackageManager.PERMISSION_GRANTED
            val grantDetail = grant.output.ifBlank { "No shell output was returned." }
            val pairStatus = if (permissionGranted) {
                "Paired · secure-settings permission granted"
            } else {
                "Paired · secure-settings grant blocked by this ROM; use Accessibility fallback"
            }
            prefs.edit()
                .putBoolean(KEY_PAIRED, true)
                .putBoolean(KEY_SECURE_PERMISSION, permissionGranted)
                .putString(KEY_PAIR_STATUS, pairStatus)
                .putString(KEY_GRANT_DIAGNOSTIC, grantDetail)
                .apply()
            if (permissionGranted) {
                updateNotification("Setup complete. ADB identity is saved and WRITE_SECURE_SETTINGS is granted.")
            } else {
                updateNotification(
                    "ADB pairing succeeded. OriginOS blocked the optional secure-settings grant. " +
                        "Enable Blur Recovery under Android Accessibility settings; automatic recovery can then use its UI fallback. " +
                        "Details: $grantDetail"
                )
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

    private fun startForegroundCompat(text: String) {
        val notification = buildNotification(text)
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
        private const val KEY_GRANT_DIAGNOSTIC = "grant_diagnostic"
        private const val CHANNEL_ID = "blur_pairing"
        private const val NOTIFICATION_ID = 701
        private const val KEY_PAIR_CODE = "pairing_code"
        const val ACTION_SUBMIT_CODE = "dev.legendjunior.blurrecovery.SUBMIT_CODE"
        const val ACTION_CANCEL = "dev.legendjunior.blurrecovery.CANCEL_PAIRING"
    }
}
