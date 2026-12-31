package dev.legendjunior.blurrecovery

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.util.Log

class RecoveryService:Service() {
 override fun onCreate() {
  super.onCreate()
  val nm=getSystemService(NotificationManager::class.java)
  if(Build.VERSION.SDK_INT>=26) nm.createNotificationChannel(NotificationChannel("recovery","Blur Recovery",NotificationManager.IMPORTANCE_LOW))
  val n=if(Build.VERSION.SDK_INT>=26) Notification.Builder(this,"recovery") else @Suppress("DEPRECATION") Notification.Builder(this)
  startForeground(5,n.setContentTitle("Blur Recovery").setContentText("Checking Wireless Debugging recovery").setSmallIcon(android.R.drawable.stat_sys_warning).build())
 }
 override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int {
  Thread {
   val engine=RecoveryEngine(this)
   val attempts=engine.recover()
   attempts.forEach { Log.i("BlurRecovery","${it.method} enabled=${it.enabled}: ${it.detail}") }
   if(attempts.any { it.enabled }) engine.applySupportedBlurSettings().forEach { Log.i("BlurRecovery",it) }
   stopSelf(startId)
  }.start()
  return START_NOT_STICKY
 }
 override fun onBind(intent:Intent?):IBinder?=null
}
