package dev.legendjunior.blurrecovery

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Build
import android.os.IBinder
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean

class RecoveryMonitorService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val running = AtomicBoolean(false)
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private val prefs by lazy { getSharedPreferences(PREFS, MODE_PRIVATE) }
    private val manager by lazy { getSystemService(NotificationManager::class.java) }

    override fun onCreate() {
        super.onCreate()
        createChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            prefs.edit().putBoolean(KEY_AUTO_RECOVERY, false).apply()
            stopMonitor()
            return START_NOT_STICKY
        }

        startForegroundCompat("Preparing automatic recovery…")
        val auto = prefs.getBoolean(KEY_AUTO_RECOVERY, false)
        if (auto) registerWifiCallback()
        triggerRecovery(intent?.getStringExtra(EXTRA_REASON) ?: "manual start")

        if (auto) return START_STICKY
        return START_NOT_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        stopWifiCallback()
        scope.cancel()
        super.onDestroy()
    }

    private fun registerWifiCallback() {
        if (networkCallback != null) return
        val cm = getSystemService(ConnectivityManager::class.java)
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                val caps = cm.getNetworkCapabilities(network)
                if (caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true) {
                    triggerRecovery("Wi-Fi became available")
                }
            }

            override fun onLost(network: Network) {
                updateNotification("Wi-Fi disconnected; waiting for reconnection.")
            }
        }
        networkCallback = callback
        runCatching {
            cm.registerNetworkCallback(
                NetworkRequest.Builder()
                    .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                    .build(),
                callback
            )
        }.onFailure {
            networkCallback = null
            Log.e(TAG, "Could not register Wi-Fi network callback", it)
            updateNotification("Wi-Fi monitoring failed: ${it.message}")
        }
    }

    private fun stopWifiCallback() {
        val callback = networkCallback ?: return
        networkCallback = null
        runCatching { getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(callback) }
    }

    private fun triggerRecovery(reason: String) {
        if (!running.compareAndSet(false, true)) return
        scope.launch {
            try {
                updateNotification("Recovering Wireless Debugging and selected blur settings…")
                val outcome = RecoveryCoordinator.run(applicationContext, reason)
                updateNotification(outcome.summary.take(180))
                if (!prefs.getBoolean(KEY_AUTO_RECOVERY, false)) {
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    stopSelf()
                }
            } catch (error: Throwable) {
                Log.e(TAG, "Recovery run crashed", error)
                updateNotification("Recovery error: ${error.message ?: "unknown"}")
                if (!prefs.getBoolean(KEY_AUTO_RECOVERY, false)) {
                    stopForeground(STOP_FOREGROUND_REMOVE)
                    stopSelf()
                }
            } finally {
                running.set(false)
            }
        }
    }

    private fun stopMonitor() {
        stopWifiCallback()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "Automatic blur recovery", NotificationManager.IMPORTANCE_LOW).apply {
                    description = "Keeps boot and Wi-Fi reconnect recovery active."
                    setShowBadge(false)
                }
            )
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
        runCatching {
            manager.notify(NOTIFICATION_ID, buildNotification(text))
        }
    }

    private fun buildNotification(text: String): Notification {
        val open = Intent(this, MainActivity::class.java)
        val pi = android.app.PendingIntent.getActivity(
            this, 601, open,
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE
        )
        return if (Build.VERSION.SDK_INT >= 26) {
            Notification.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_warning)
                .setContentTitle("Blur Recovery")
                .setContentText(text)
                .setStyle(Notification.BigTextStyle().bigText(text))
                .setContentIntent(pi)
                .setOngoing(true)
                .build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setSmallIcon(android.R.drawable.stat_sys_warning)
                .setContentTitle("Blur Recovery")
                .setContentText(text)
                .setContentIntent(pi)
                .setOngoing(true)
                .build()
        }
    }

    companion object {
        private const val TAG = "BlurRecoveryMonitor"
        private const val PREFS = "blur_recovery"
        private const val KEY_AUTO_RECOVERY = "auto_recovery_enabled"
        private const val CHANNEL_ID = "blur_auto_recovery"
        private const val NOTIFICATION_ID = 702
        private const val EXTRA_REASON = "reason"
        const val ACTION_RUN_NOW = "dev.legendjunior.blurrecovery.RUN_NOW"
        const val ACTION_STOP = "dev.legendjunior.blurrecovery.STOP_MONITOR"
        const val KEY_AUTO = KEY_AUTO_RECOVERY

        fun start(context: android.content.Context, reason: String = "manual start") {
            val intent = Intent(context, RecoveryMonitorService::class.java)
                .setAction(ACTION_RUN_NOW)
                .putExtra(EXTRA_REASON, reason)
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent) else context.startService(intent)
        }

        fun stop(context: android.content.Context) {
            val intent = Intent(context, RecoveryMonitorService::class.java).setAction(ACTION_STOP)
            runCatching { context.startService(intent) }
        }
    }
}
