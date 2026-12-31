package dev.legendjunior.blurrecovery

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

class BootReceiver:BroadcastReceiver() {
 override fun onReceive(context:Context,intent:Intent?) {
  if(intent?.action in setOf(Intent.ACTION_BOOT_COMPLETED,"android.net.wifi.WIFI_STATE_CHANGED","android.net.wifi.STATE_CHANGE")) {
   val i=Intent(context,RecoveryService::class.java)
   runCatching { if(Build.VERSION.SDK_INT>=26) context.startForegroundService(i) else context.startService(i) }
  }
 }
}
