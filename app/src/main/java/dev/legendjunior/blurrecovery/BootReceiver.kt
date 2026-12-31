package dev.legendjunior.blurrecovery

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != Intent.ACTION_BOOT_COMPLETED) return
        val prefs = context.getSharedPreferences("blur_recovery", Context.MODE_PRIVATE)
        if (!prefs.getBoolean(RecoveryMonitorService.KEY_AUTO, false)) return

        val service = Intent(context, RecoveryMonitorService::class.java)
            .setAction(RecoveryMonitorService.ACTION_RUN_NOW)
            .putExtra("reason", "device boot completed")
        try {
            if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(service)
            else context.startService(service)
        } catch (error: Throwable) {
            Log.e("BlurRecoveryBoot", "Could not start boot recovery monitor", error)
            prefs.edit().putString("last_result", "Android blocked automatic service startup after boot: ${error.message}").apply()
        }
    }
}
