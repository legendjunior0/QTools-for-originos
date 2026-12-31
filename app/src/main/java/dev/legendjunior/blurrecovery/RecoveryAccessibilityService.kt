package dev.legendjunior.blurrecovery

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent

class RecoveryAccessibilityService:AccessibilityService() {
 override fun onAccessibilityEvent(event:AccessibilityEvent?) {}
 override fun onInterrupt() {}
 override fun onServiceConnected() { super.onServiceConnected(); instance=this; isConnected=true }
 override fun onDestroy() { isConnected=false; instance=null; super.onDestroy() }
 companion object {
  @Volatile var isConnected=false
  @Volatile private var instance:RecoveryAccessibilityService?=null
  fun launchRecoverySettings() {
   // User confirms the OEM-specific switch and any security prompt.
   instance?.startActivity(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
 }
}
