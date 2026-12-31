package dev.legendjunior.blurrecovery

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.util.Log
import java.io.Closeable
import java.util.concurrent.CopyOnWriteArrayList

private const val MDNS_TAG = "BlurRecoveryMdns"

data class AdbEndpoint(
    val serviceName: String,
    val host: String,
    val port: Int
)

/**
 * Discovers Android's Wireless ADB mDNS endpoints. The pairing endpoint and
 * TLS connect endpoint are distinct and have independent, changing ports.
 *
 * The deprecated resolveService API is still available on current Android and
 * is used here for a single small callback wrapper compatible with API 26+.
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

    private val listeners = linkedMapOf<String, NsdManager.DiscoveryListener>()
    private val resolving = CopyOnWriteArrayList<String>()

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
                if (!resolving.add(key)) return
                try {
                    nsd.resolveService(serviceInfo, object : NsdManager.ResolveListener {
                        override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) {
                            resolving.remove(key)
                            Log.w(MDNS_TAG, "Resolve failed for ${info.serviceName}: $errorCode")
                        }

                        override fun onServiceResolved(info: NsdServiceInfo) {
                            resolving.remove(key)
                            if (!started || closed) return
                            val address = info.host?.hostAddress ?: return
                            val endpoint = AdbEndpoint(info.serviceName, address, info.port)
                            val target = if (type == TYPE_PAIRING) pairingEndpoints else connectEndpoints
                            target.removeAll { it.serviceName == info.serviceName }
                            target.add(endpoint)
                            Log.d(MDNS_TAG, "Discovered ${info.serviceName} at $address:${info.port}")
                        }
                    })
                } catch (error: Throwable) {
                    resolving.remove(key)
                    Log.w(MDNS_TAG, "Unable to resolve ${serviceInfo.serviceName}", error)
                }
            }

            override fun onServiceLost(serviceInfo: NsdServiceInfo) {
                pairingEndpoints.removeAll { it.serviceName == serviceInfo.serviceName }
                connectEndpoints.removeAll { it.serviceName == serviceInfo.serviceName }
            }

            override fun onDiscoveryStopped(serviceType: String) {
                Log.i(MDNS_TAG, "mDNS discovery stopped: $serviceType")
            }

            override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
                Log.e(MDNS_TAG, "mDNS start failed for $serviceType: $errorCode")
                runCatching { nsd.stopServiceDiscovery(this) }
                listeners.remove(type)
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
            listeners.remove(type)
            Log.e(MDNS_TAG, "Could not start mDNS for $type", error)
        }
    }

    @Synchronized
    override fun close() {
        if (closed) return
        closed = true
        started = false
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
