package dev.legendjunior.blurrecovery

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.provider.Settings

class RecoveryAccessibilityService:AccessibilityService() {
 override fun onAccessibilityEvent(event:android.view.accessibility.AccessibilityEvent?) {}
 override fun onInterrupt() {}
 override fun onServiceConnected(){ super.onServiceConnected(); isConnected=true }
 override fun onDestroy(){ isConnected=false; super.onDestroy() }
 companion object {
  @Volatile var isConnected=false
  fun launchRecoverySettings() {
   // The user completes the OEM-specific toggle and confirmation prompt.
   // No blind UI tapping is performed.
   active?.startActivity(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }
  @Volatile private var active:RecoveryAccessibilityService?=null
 }
}
