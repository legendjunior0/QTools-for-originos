package dev.legendjunior.blurrecovery

import android.content.Context
import android.provider.Settings

class RecoveryEngine(private val context: Context) {
 enum class Method { SECURE_SETTINGS, ACCESSIBILITY_UI }
 data class Attempt(val method: Method,val enabled:Boolean,val detail:String)
 private val prefs=context.getSharedPreferences("recovery_state",Context.MODE_PRIVATE)
 fun preferred()=runCatching { Method.valueOf(prefs.getString("preferred_method",Method.SECURE_SETTINGS.name)!!) }.getOrDefault(Method.SECURE_SETTINGS)

 fun recover():List<Attempt> {
  val first=preferred()
  val order=listOf(first)+Method.values().filter { it!=first }
  val results=mutableListOf<Attempt>()
  for (method in order) {
   val a=when(method) {
    Method.SECURE_SETTINGS -> secureSettings()
    Method.ACCESSIBILITY_UI -> accessibilityFallback()
   }
   results+=a
   if(a.enabled) {
    prefs.edit().putString("preferred_method",method.name).putLong("last_success",System.currentTimeMillis()).apply()
    break
   }
  }
  return results
 }

 private fun secureSettings():Attempt=try {
  val cr=context.contentResolver
  if(Settings.Global.getInt(cr,Settings.Global.DEVELOPMENT_SETTINGS_ENABLED,0)==0)
   Settings.Global.putInt(cr,Settings.Global.DEVELOPMENT_SETTINGS_ENABLED,1)
  if(Settings.Global.getInt(cr,"adb_wifi_enabled",0)==0)
   Settings.Global.putInt(cr,"adb_wifi_enabled",1)
  Thread.sleep(700)
  val on=Settings.Global.getInt(cr,"adb_wifi_enabled",0)==1
  Attempt(Method.SECURE_SETTINGS,on,if(on)"Wireless Debugging flag verified on" else "OEM did not retain adb_wifi_enabled")
 } catch(e:SecurityException) {
  Attempt(Method.SECURE_SETTINGS,false,"WRITE_SECURE_SETTINGS not granted or write blocked")
 } catch(e:Exception) {
  Attempt(Method.SECURE_SETTINGS,false,e.message ?: "Unknown secure settings error")
 }

 private fun accessibilityFallback():Attempt {
  return if(RecoveryAccessibilityService.isConnected) {
   RecoveryAccessibilityService.launchRecoverySettings()
   Attempt(Method.ACCESSIBILITY_UI,false,"Opened system Settings for manual confirmation; not counted as success until flag is verified")
  } else Attempt(Method.ACCESSIBILITY_UI,false,"Accessibility fallback is not enabled")
 }

 fun applySupportedBlurSettings():List<String> {
  val cr=context.contentResolver
  return listOf("system_material_blur_enable","animationBlurrySwitch").map { key ->
   val wrote=runCatching { Settings.System.putInt(cr,key,1) }.getOrDefault(false)
   val verified=runCatching { Settings.System.getInt(cr,key,0)==1 }.getOrDefault(false)
   "$key: "+if(wrote&&verified)"verified" else "not supported / not permitted"
  } + "SystemUI debug properties require privileged property access; skipped."
 }
}
