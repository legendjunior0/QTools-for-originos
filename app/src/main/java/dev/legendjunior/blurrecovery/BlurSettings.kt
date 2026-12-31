package dev.legendjunior.blurrecovery

import android.content.Context

object BlurSettings {
    private const val PREFS = "blur_recovery"

    data class ItemResult(val label: String, val success: Boolean, val detail: String)

    fun selected(context: Context, key: String, default: Boolean = true): Boolean =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(key, default)

    fun saveSelection(context: Context, key: String, enabled: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putBoolean(key, enabled).apply()
    }

    fun selectedKeys(context: Context): Set<String> = buildSet {
        if (selected(context, KEY_WALLPAPER)) add(KEY_WALLPAPER)
        if (selected(context, KEY_CONTROL_CENTER)) add(KEY_CONTROL_CENTER)
        if (selected(context, KEY_GAUSSIAN)) add(KEY_GAUSSIAN)
        if (selected(context, KEY_ALERT)) add(KEY_ALERT)
    }

    fun apply(session: LocalAdbSession, context: Context): List<ItemResult> {
        val results = mutableListOf<ItemResult>()
        val wallpaper = selected(context, KEY_WALLPAPER)
        val controlCenter = selected(context, KEY_CONTROL_CENTER)
        val gaussian = selected(context, KEY_GAUSSIAN)
        val alert = selected(context, KEY_ALERT)

        if (wallpaper || controlCenter) {
            results += putSystem(
                session,
                "animationBlurrySwitch",
                "Wallpaper blur / shared blur animation switch"
            )
        }
        if (controlCenter) {
            results += putSystem(session, "system_material_blur_enable", "Control Centre live blur")
        }
        if (gaussian) {
            results += setProperty(
                session,
                "debug.systemui.gaussblur_level",
                "Control Centre Gaussian blur"
            )
        }
        if (alert) {
            results += setProperty(
                session,
                "debug.systemui.anim_level",
                "Live alert blur"
            )
        }
        if (results.isEmpty()) {
            results += ItemResult("Blur restoration", false, "No blur options are selected.")
        }
        return results
    }

    private fun putSystem(
        session: LocalAdbSession,
        key: String,
        label: String
    ): ItemResult {
        val write = session.shell("settings put system $key 1")
        val read = session.shell("settings get system $key")
        val verified = write.isSuccess && read.isSuccess && read.output.trim() == "1"
        return ItemResult(
            label,
            verified,
            if (verified) "$key verified at 1" else "Write/readback failed: ${read.output.ifBlank { write.output }}"
        )
    }

    private fun setProperty(
        session: LocalAdbSession,
        property: String,
        label: String
    ): ItemResult {
        val write = session.shell("setprop $property 1")
        val read = session.shell("getprop $property")
        val verified = write.isSuccess && read.isSuccess && read.output.trim() == "1"
        return ItemResult(
            label,
            verified,
            if (verified) "$property verified at 1; SystemUI may need a restart/reboot to read it"
            else "Property write/readback failed or this ROM does not expose the key: ${read.output.ifBlank { write.output }}"
        )
    }


    /**
     * Requests a System UI process restart through the authenticated ADB shell.
     * Android may deny this signal on some production builds; report that clearly.
     */
    fun restartSystemUi(session: LocalAdbSession): ItemResult {
        val stop = session.shell("killall com.android.systemui")
        if (!stop.isSuccess) {
            return ItemResult(
                "Restart System UI",
                false,
                "The ROM denied or does not provide killall for System UI: ${stop.output.ifBlank { "exit code ${stop.exitCode}" }}"
            )
        }
        val verify = session.shell("sleep 2; pidof com.android.systemui")
        val restarted = verify.isSuccess && verify.output.trim().isNotEmpty()
        return ItemResult(
            "Restart System UI",
            restarted,
            if (restarted) "System UI process returned with PID ${verify.output.trim()}."
            else "The stop request was accepted, but System UI did not return within the verification window. It may be restarting or the ROM may block the operation."
        )
    }

    const val KEY_RESTART_SYSTEM_UI = "restart_systemui_after_restore"
    const val KEY_WALLPAPER = "blur_wallpaper"
    const val KEY_CONTROL_CENTER = "blur_control_center"
    const val KEY_GAUSSIAN = "blur_gaussian"
    const val KEY_ALERT = "blur_live_alert"
    const val KEY_DISABLE_ADB_AFTER = "disable_adb_after_restore"
}
