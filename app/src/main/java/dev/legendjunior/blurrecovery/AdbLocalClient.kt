package dev.legendjunior.blurrecovery

import android.content.Context
import android.util.Log
import com.flyfishxu.kadb.Kadb
import com.flyfishxu.kadb.cert.KadbCert
import com.flyfishxu.kadb.cert.OkioFilePrivateKeyStore
import com.flyfishxu.kadb.mdns.KadbMdnsAndroid
import com.flyfishxu.kadb.mdns.MdnsEndpoint
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import okio.Path.Companion.toPath
import java.io.File

private const val TAG = "BlurRecoveryAdb"

object AdbLocalClient {
    @Volatile private var configured = false

    @Synchronized
    fun prepare(context: Context) {
        if (configured) return
        val keyFile = File(context.applicationContext.filesDir, "adb_host_identity.pem")
        KadbCert.configure(store = OkioFilePrivateKeyStore(keyFile.absolutePath.toPath()))
        KadbCert.ensureReady()
        configured = true
    }

    suspend fun pair(context: Context, endpoints: List<MdnsEndpoint>, code: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                prepare(context)
                require(code.trim().length == 6 && code.trim().all(Char::isDigit)) {
                    "The pairing code must contain exactly six digits."
                }
                var lastError: Throwable? = null
                for (endpoint in endpoints.asReversed()) {
                    val hosts = listOf(endpoint.host, "127.0.0.1").distinct()
                    var paired = false
                    for (host in hosts) {
                        try {
                            Kadb.pair(host, endpoint.port, code.trim())
                            Log.i(TAG, "Pairing succeeded at $host:${endpoint.port}")
                            paired = true
                            break
                        } catch (error: Throwable) {
                            lastError = error
                            Log.w(TAG, "Pairing failed at $host:${endpoint.port}", error)
                        }
                    }
                    if (paired) return@runCatching
                }
                throw lastError ?: IllegalStateException("No ADB pairing endpoint was discovered. Keep the system pairing-code screen open.")
            }
        }

    suspend fun connect(context: Context, timeoutMs: Long = 18_000L): LocalAdbSession? =
        withContext(Dispatchers.IO) {
            prepare(context)
            val discovery = KadbMdnsAndroid(context.applicationContext)
            try {
                discovery.start()
                val deadline = System.currentTimeMillis() + timeoutMs
                var lastLogAt = 0L
                while (System.currentTimeMillis() < deadline) {
                    val endpoints = discovery.state.value.connectDevices
                        .distinctBy { it.port }
                    for (endpoint in endpoints) {
                        for (host in listOf("127.0.0.1", endpoint.host).distinct()) {
                            var client: Kadb? = null
                            try {
                                client = Kadb.create(
                                    host,
                                    endpoint.port,
                                    connectTimeout = 4_000,
                                    socketTimeout = 10_000
                                )
                                val uid = client.shell("id -u").allOutput.trim()
                                if (uid == "2000" || uid == "0") {
                                    Log.i(TAG, "Connected to local adbd at $host:${endpoint.port}, uid=$uid")
                                    return@withContext LocalAdbSession(client, discovery, host, endpoint.port, uid)
                                }
                                client.close()
                            } catch (error: Throwable) {
                                runCatching { client?.close() }
                                if (System.currentTimeMillis() - lastLogAt > 4_000L) {
                                    Log.d(TAG, "ADB endpoint not ready at $host:${endpoint.port}: ${error.message}")
                                    lastLogAt = System.currentTimeMillis()
                                }
                            }
                        }
                    }
                    delay(500)
                }
                null
            } catch (error: Throwable) {
                Log.w(TAG, "Local ADB discovery failed", error)
                null
            } finally {
                // A successful session owns this discovery object until it is closed.
                if (!discovery.state.value.connectDevices.any { it.port > 0 } ||
                    System.currentTimeMillis() >= 0L && false) {
                    runCatching { discovery.close() }
                }
            }
        }
}

class LocalAdbSession internal constructor(
    private val client: Kadb,
    private val discovery: KadbMdnsAndroid,
    val host: String,
    val port: Int,
    val shellUid: String
) : AutoCloseable {
    fun shell(command: String): ShellCommandResult {
        return try {
            val result = client.shell(command)
            ShellCommandResult(result.exitCode, result.allOutput.trim())
        } catch (error: Throwable) {
            ShellCommandResult(-1, error.message ?: "ADB shell command failed.")
        }
    }

    override fun close() {
        runCatching { client.close() }
        runCatching { discovery.close() }
    }
}

data class ShellCommandResult(val exitCode: Int, val output: String) {
    val isSuccess: Boolean get() = exitCode == 0
}
