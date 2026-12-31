package dev.legendjunior.blurrecovery

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.util.Log
import java.io.Closeable
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList

private const val MDNS_TAG = "BlurRecoveryMdns"

data class AdbEndpoint(
    val serviceName: String,
    val host: String,
    val port: Int
)

/**
 * Discovers Android Wireless ADB mDNS endpoints. Pairing and TLS-connect
 * endpoints have separate dynamic ports. API 34+ uses ServiceInfoCallback;
 * older Android releases use resolveService.
 */
class AdbMdnsDiscovery(context: Context) : Closeable {
    private val appContext = context.applicationContext
    private val nsd = appContext.getSystemService(NsdManager::class.java)
    private val wifi = appContext.getSystemService(WifiManager::class.java)
    private val multicastLock = wifi.createMulticastLock("BlurRecoveryMdns").apply {
        setReferenceCounted(false)
    }

    val pairingEndpoints = CopyOnWriteArrayList<AdbEndpoint>()
    val connectEndpoints = CopyOnWriteArrayList<AdbEndpoint>()

    @Volatile private var started = false
    @Volatile private var closed = false
    private val listeners = ConcurrentHashMap<String, NsdManager.DiscoveryListener>()
    private val infoCallbacks = ConcurrentHashMap<String, NsdManager.ServiceInfoCallback>()
    private val resolving = ConcurrentHashMap.newKeySet<String>()

    @Synchronized
    fun start() {
        if (started || closed) return
        started = true
        runCatching { multicastLock.acquire() }
            .onFailure { Log.w(MDNS_TAG, "Could not acquire multicast lock", it) }
        discover(TYPE_PAIRING)
        discover(TYPE_CONNECT)
    }

    @Suppress("DEPRECATION")
    private fun discover(type: String) {
        val listener = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(serviceType: String) {
                Log.i(MDNS_TAG, "mDNS discovery started: $serviceType")
            }

            override fun onServiceFound(serviceInfo: NsdServiceInfo) {
                if (!started || closed) return
                val key = "$type|${serviceInfo.serviceName}"
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    registerInfoCallback(key, type, serviceInfo)
                } else {
                    resolveLegacy(key, type, serviceInfo)
                }
            }

            override fun onServiceLost(serviceInfo: NsdServiceInfo) {
                removeEndpoint(type, serviceInfo.serviceName)
                unregisterInfoCallback("$type|${serviceInfo.serviceName}")
            }

            override fun onDiscoveryStopped(serviceType: String) {
                Log.i(MDNS_TAG, "mDNS discovery stopped: $serviceType")
            }

            override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
                Log.e(MDNS_TAG, "mDNS start failed for $serviceType: $errorCode")
                runCatching { nsd.stopServiceDiscovery(this) }
                listeners.remove(type, this)
            }

            override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) {
                Log.w(MDNS_TAG, "mDNS stop failed for $serviceType: $errorCode")
                runCatching { nsd.stopServiceDiscovery(this) }
            }
        }

        listeners[type] = listener
        try {
            nsd.discoverServices(type, NsdManager.PROTOCOL_DNS_SD, listener)
        } catch (error: Throwable) {
            listeners.remove(type, listener)
            Log.e(MDNS_TAG, "Could not start mDNS for $type", error)
        }
    }

    private fun registerInfoCallback(key: String, type: String, serviceInfo: NsdServiceInfo) {
        if (infoCallbacks.containsKey(key)) return
        val callback = object : NsdManager.ServiceInfoCallback {
            override fun onServiceInfoCallbackRegistrationFailed(errorCode: Int) {
                infoCallbacks.remove(key, this)
                Log.w(MDNS_TAG, "Service info callback registration failed for $key: $errorCode")
            }

            override fun onServiceUpdated(updatedInfo: NsdServiceInfo) {
                updateEndpoint(type, updatedInfo)
            }

            override fun onServiceLost() {
                removeEndpoint(type, serviceInfo.serviceName)
                unregisterInfoCallback(key)
            }

            override fun onServiceInfoCallbackUnregistered() {
                infoCallbacks.remove(key, this)
            }
        }
        if (infoCallbacks.putIfAbsent(key, callback) != null) return
        try {
            nsd.registerServiceInfoCallback(serviceInfo, appContext.mainExecutor, callback)
        } catch (error: Throwable) {
            infoCallbacks.remove(key, callback)
            Log.w(MDNS_TAG, "Could not register service info callback for $key", error)
        }
    }

    @Suppress("DEPRECATION")
    private fun resolveLegacy(key: String, type: String, serviceInfo: NsdServiceInfo) {
        if (!resolving.add(key)) return
        try {
            nsd.resolveService(serviceInfo, object : NsdManager.ResolveListener {
                override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) {
                    resolving.remove(key)
                    Log.w(MDNS_TAG, "Resolve failed for ${info.serviceName}: $errorCode")
                }

                override fun onServiceResolved(info: NsdServiceInfo) {
                    resolving.remove(key)
                    updateEndpoint(type, info)
                }
            })
        } catch (error: Throwable) {
            resolving.remove(key)
            Log.w(MDNS_TAG, "Unable to resolve ${serviceInfo.serviceName}", error)
        }
    }

    private fun updateEndpoint(type: String, serviceInfo: NsdServiceInfo) {
        if (!started || closed) return
        val address = serviceInfo.host?.hostAddress ?: return
        val endpoint = AdbEndpoint(serviceInfo.serviceName, address, serviceInfo.port)
        val target = if (type == TYPE_PAIRING) pairingEndpoints else connectEndpoints
        target.removeAll { it.serviceName == serviceInfo.serviceName }
        target.add(endpoint)
        Log.d(MDNS_TAG, "Discovered ${serviceInfo.serviceName} at $address:${serviceInfo.port}")
    }

    private fun removeEndpoint(type: String, name: String) {
        val target = if (type == TYPE_PAIRING) pairingEndpoints else connectEndpoints
        target.removeAll { it.serviceName == name }
    }

    private fun unregisterInfoCallback(key: String) {
        val callback = infoCallbacks.remove(key) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            runCatching { nsd.unregisterServiceInfoCallback(callback) }
        }
    }

    @Synchronized
    override fun close() {
        if (closed) return
        closed = true
        started = false
        infoCallbacks.keys.toList().forEach(::unregisterInfoCallback)
        listeners.values.toList().forEach { listener ->
            runCatching { nsd.stopServiceDiscovery(listener) }
        }
        listeners.clear()
        resolving.clear()
        pairingEndpoints.clear()
        connectEndpoints.clear()
        runCatching { if (multicastLock.isHeld) multicastLock.release() }
    }

    companion object {
        const val TYPE_CONNECT = "_adb-tls-connect._tcp."
        const val TYPE_PAIRING = "_adb-tls-pairing._tcp."
    }
}
