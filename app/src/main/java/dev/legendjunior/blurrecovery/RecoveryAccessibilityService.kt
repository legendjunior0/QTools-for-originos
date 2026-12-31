package dev.legendjunior.blurrecovery

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.util.Locale

class RecoveryAccessibilityService : AccessibilityService() {
    enum class Route { QUICK_SETTINGS_TILE, DEVELOPER_OPTIONS }

    private val mainHandler = Handler(Looper.getMainLooper())
    @Volatile private var pendingRoute: Route? = null
    @Volatile private var switchWasTapped = false
    @Volatile private var lastClickAt = 0L

    override fun onServiceConnected() {
        super.onServiceConnected()
        activeInstance = this
        Log.i(TAG, "Accessibility fallback connected")
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (pendingRoute == null) return
        val root = rootInActiveWindow ?: return
        try {
            handleWirelessDebuggingConfirmation(root)
            when (pendingRoute) {
                Route.QUICK_SETTINGS_TILE -> handleQuickSettings(root)
                Route.DEVELOPER_OPTIONS -> handleDeveloperOptions(root)
                null -> Unit
            }
            if (switchWasTapped && isWirelessDebuggingFlagOn()) {
                pendingRoute = null
                switchWasTapped = false
                Log.i(TAG, "Wireless Debugging flag verified enabled")
            }
        } catch (error: Throwable) {
            Log.w(TAG, "Accessibility recovery event failed", error)
        }
    }

    override fun onInterrupt() = Unit

    override fun onDestroy() {
        if (activeInstance === this) activeInstance = null
        pendingRoute = null
        super.onDestroy()
    }

    private fun handleQuickSettings(root: AccessibilityNodeInfo) {
        if (switchWasTapped) return
        val node = findMatching(root) { it.contains("wireless debugging") || it.contains("wireless debug") } ?: return
        if (node.isChecked) { switchWasTapped = true; return }
        if (clickNode(node)) {
            switchWasTapped = true
            Log.i(TAG, "Tapped Wireless Debugging Quick Settings tile")
        }
    }

    private fun handleDeveloperOptions(root: AccessibilityNodeInfo) {
        if (switchWasTapped) return
        val node = findMatching(root) { it.contains("wireless debugging") || it.contains("wireless debug") } ?: return
        if (node.isChecked) { switchWasTapped = true; return }
        if (clickNode(node)) {
            switchWasTapped = true
            Log.i(TAG, "Tapped Wireless Debugging row in Developer Options")
        }
    }

    private fun handleWirelessDebuggingConfirmation(root: AccessibilityNodeInfo) {
        val allText = collectText(root).joinToString(" ").lowercase(Locale.ROOT)
        if (!allText.contains("wireless debugging") ||
            !(allText.contains("network") || allText.contains("allow"))) return
        val always = findMatching(root) { it.contains("always allow") }
        if (always != null && !always.isChecked) clickNode(always)
        val allow = findMatching(root) { it == "allow" || it == "ok" }
        if (allow != null && System.currentTimeMillis() - lastClickAt > 900L) {
            if (clickNode(allow)) {
                lastClickAt = System.currentTimeMillis()
                Log.i(TAG, "Accepted Wireless Debugging network confirmation")
            }
        }
    }

    private fun findMatching(root: AccessibilityNodeInfo, matcher: (String) -> Boolean): AccessibilityNodeInfo? {
        val queue = ArrayDeque<AccessibilityNodeInfo>()
        queue.add(root)
        var visited = 0
        while (queue.isNotEmpty() && visited < 350) {
            val node = queue.removeFirst()
            visited++
            val text = sequenceOf(node.text?.toString(), node.contentDescription?.toString())
                .filterNotNull().joinToString(" ").lowercase(Locale.ROOT).trim()
            if (text.isNotBlank() && matcher(text) && node.isVisibleToUser) return node
            for (i in 0 until node.childCount) node.getChild(i)?.let(queue::addLast)
        }
        return null
    }

    private fun collectText(root: AccessibilityNodeInfo): List<String> {
        val result = ArrayList<String>()
        val queue = ArrayDeque<AccessibilityNodeInfo>()
        queue.add(root)
        var visited = 0
        while (queue.isNotEmpty() && visited < 350) {
            val node = queue.removeFirst()
            visited++
            node.text?.toString()?.let(result::add)
            node.contentDescription?.toString()?.let(result::add)
            for (i in 0 until node.childCount) node.getChild(i)?.let(queue::addLast)
        }
        return result
    }

    private fun clickNode(node: AccessibilityNodeInfo): Boolean {
        var current: AccessibilityNodeInfo? = node
        repeat(6) {
            val candidate = current ?: return false
            if (candidate.isClickable && candidate.isEnabled) {
                return candidate.performAction(AccessibilityNodeInfo.ACTION_CLICK)
            }
            current = candidate.parent
        }
        return node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    }

    private fun isWirelessDebuggingFlagOn(): Boolean =
        runCatching { Settings.Global.getInt(contentResolver, "adb_wifi_enabled", 0) == 1 }.getOrDefault(false)

    companion object {
        private const val TAG = "BlurRecoveryA11y"
        @Volatile private var activeInstance: RecoveryAccessibilityService? = null
        val isEnabled: Boolean get() = activeInstance != null

        fun request(route: Route): Boolean {
            val service = activeInstance ?: return false
            service.pendingRoute = route
            service.switchWasTapped = false
            service.mainHandler.post {
                when (route) {
                    Route.QUICK_SETTINGS_TILE -> service.performGlobalAction(AccessibilityService.GLOBAL_ACTION_QUICK_SETTINGS)
                    Route.DEVELOPER_OPTIONS -> {
                        val intent = Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        runCatching { service.startActivity(intent) }
                            .onFailure { Log.w(TAG, "Could not open Developer Options", it) }
                    }
                }
            }
            return true
        }
    }
}
