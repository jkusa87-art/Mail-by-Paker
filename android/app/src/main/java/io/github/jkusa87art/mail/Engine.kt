package io.github.jkusa87art.mail

import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.DnsResolver
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import java.net.URL
import java.net.UnknownHostException
import java.security.KeyStore
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.Semaphore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.net.ssl.SSLException
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory

/**
 * Silnik poczty: ten sam kod co na komputerze (desktop/main.js), uruchomiony w niewidocznym widoku. Ta klasa daje mu to, czego strona nie ma:
 * szyfrowane połączenia, prywatne pliki, sejf na hasła, powiadomienia. Okno programu (MainActivity) rozmawia z nim tylko poleceniami.
 */
class Engine private constructor(private val app: Context) {
    companion object {
        const val TAG = "PakerMail"
        @SuppressLint("StaticFieldLeak") private var one: Engine? = null
        /** Tylko z głównego wątku. */
        fun get(c: Context): Engine = one ?: Engine(c.applicationContext).also { one = it }
        private val HOSTS = setOf("hole.cert.pl", "gitlab.com", "cdn.jsdelivr.net", "raw.githubusercontent.com", "autoconfig.thunderbird.net", "api.github.com")
    }

    private val main = Handler(Looper.getMainLooper())
    private val pool = Executors.newCachedThreadPool()
    private val dir = File(app.filesDir, "dane").apply { mkdirs() }
    private val picked = File(app.cacheDir, "wybrane")
    private val waiting = ArrayList<() -> Unit>()
    private var ready = false
    /** Okno programu, gdy jest otwarte. */
    var window: MainActivity? = null
    @Volatile var focused = false
    private val jobs = HashMap<Int, () -> Unit>()
    class Page(val mime: String, val csp: String, val data: ByteArray)
    val pages = ConcurrentHashMap<String, Page>()
    val view: WebView

    init {
        picked.deleteRecursively()
        @SuppressLint("DiscouragedApi") val probe = app.resources.getIdentifier("proba", "bool", app.packageName) != 0; if (probe) WebView.setWebContentsDebuggingEnabled(true) // zasób dokłada tylko android/test/proba.sh; w wydaniu go nie ma
        view = @SuppressLint("SetJavaScriptEnabled") WebView(app).apply {
            settings.javaScriptEnabled = true; settings.allowContentAccess = false; settings.blockNetworkLoads = true
            webViewClient = object : WebViewClient() {
                override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean { Log.w(TAG, "silnik zamknięty przez system, awaria=" + detail.didCrash()); lost(); return true }
                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = true
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? = if (r.url.scheme == "file") null else WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
            }
            webChromeClient = object : WebChromeClient() { override fun onConsoleMessage(m: ConsoleMessage): Boolean { if (m.messageLevel() >= ConsoleMessage.MessageLevel.WARNING) Log.w(TAG, "silnik: " + m.message().take(300)); return true } }
            addJavascriptInterface(Js(), "PakerNative"); loadUrl("file:///android_asset/engine.html")
        }
    }

    private fun js(code: String, done: (() -> Unit)? = null) = main.post { if (!dead) view.evaluateJavascript(code) { done?.invoke() } }
    private var dead = false
    /** Zabrakło pamięci: ten silnik już nie wróci. Sprzątamy po nim, a okno albo następne sprawdzenie poczty uruchomi nowy. */
    fun lost() {
        if (dead) return; dead = true; ready = false; if (one === this) one = null
        links.values.toList().forEach { it.close() }; waiting.clear(); val l = jobs.values.toList(); jobs.clear(); l.forEach { it() }
        val w = window; window = null; w?.lost(); (view.parent as? android.view.ViewGroup)?.removeView(view); main.post { view.destroy() }
    }
    private fun whenReady(f: () -> Unit) { if (ready) f() else waiting.add(f) }
    private fun q(s: String): String = JSONObject.quote(s)

    fun call(id: Int, json: String) = main.post { whenReady { js("PakerCall($id,${q(json)})") } }
    fun check(id: Int, done: () -> Unit) { jobs[id] = done; whenReady { js("PakerCheck($id)") } }
    fun resume() = whenReady { js("PakerResume()") }
    fun pause() = whenReady { js("PakerPause()") }
    fun open(key: String) = whenReady { js("PakerOpen(${q(key)})") }
    fun mailto(u: String) = whenReady { js("PakerMailto(${q(u)})") }
    fun chosen(files: List<String>) = js("PakerPicked(${q(files.joinToString("\n"))})")

    /** Kopia wskazanego pliku w pamięci programu; po ponownym starcie znika. */
    fun copy(u: Uri): String? = try {
        var name = "plik"; app.contentResolver.query(u, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) name = it.getString(0) ?: name }
        val d = File(picked, System.nanoTime().toString()).apply { mkdirs() }; val f = File(d, name.replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001f]"), "_").trimStart('.').takeLast(150).ifEmpty { "plik" })
        app.contentResolver.openInputStream(u)!!.use { i -> f.outputStream().use { o -> val b = ByteArray(65536); var sum = 0L; while (true) { val n = i.read(b); if (n < 0) break; sum += n; if (sum > 30_000_000) error("za duży"); o.write(b, 0, n) } } }
        "/wybrane/" + d.name + "/" + f.name
    } catch (e: Exception) { Log.w(TAG, "załącznik: $e"); null }

    /* ───── połączenia ───── */
    private inner class Link(val id: Int, val host: String) {
        @Volatile var socket: Socket? = null; @Volatile var dead = false; @Volatile var upgrading = false
        val out = Executors.newSingleThreadExecutor(); private val flow = Semaphore(8); val parked = Semaphore(0)
        fun tell(what: String, d: String = "") = js("PakerSock($id,'$what',${q(d)})")
        fun fail(e: Throwable) {
            if (dead) return; val code = when { e is UnknownHostException -> "ENOTFOUND"; e is SocketTimeoutException -> "ETIMEDOUT"; e is SSLException && generateSequence<Throwable>(e) { it.cause }.any { it is java.security.cert.CertificateException || it is java.security.cert.CertPathValidatorException || it.message.orEmpty().contains("not verified") || it.message.orEmpty().contains("Hostname") } -> "ECERT"; e is SSLException -> "ESSL"; else -> "ECONNRESET" }
            tell("err", if (code == "ECERT") "ECERT certificate: " + e.message.orEmpty().take(150) else code + " " + e.message.orEmpty().take(150)); close()
        }
        /** Szyfrowanie z pełnym sprawdzeniem: zaufany wystawca i zgodna nazwa serwera. */
        fun secure(s: Socket): SSLSocket {
            val t = (SSLSocketFactory.getDefault() as SSLSocketFactory).createSocket(s, host, s.port, true) as SSLSocket
            t.sslParameters = t.sslParameters.apply { endpointIdentificationAlgorithm = "HTTPS" }; t.enabledProtocols = t.supportedProtocols.filter { it == "TLSv1.2" || it == "TLSv1.3" }.toTypedArray()
            t.soTimeout = 20000; t.startHandshake(); t.soTimeout = 0; return t
        }
        fun connect(port: Int, tls: Boolean) = pool.execute {
            try { val s = Socket(); socket = s; s.connect(InetSocketAddress(host, port), 20000); s.tcpNoDelay = true; s.keepAlive = true; if (dead) { s.close(); return@execute }; val t = if (tls) secure(s) else s; socket = t; if (dead) { t.close(); return@execute }; tell("open"); read(t, !tls) } catch (e: Exception) { fail(e) }
        }
        fun read(s: Socket, plain: Boolean) {
            val i = s.getInputStream(); val b = ByteArray(49152); if (plain) s.soTimeout = 200 // zwykłe gniazdo musi umieć oddać kolejkę szyfrowaniu (STARTTLS)
            while (!dead) { if (plain && upgrading) { parked.release(); return }; val n = try { i.read(b) } catch (e: SocketTimeoutException) { if (plain) continue; throw e }; if (n < 0) { tell("end"); return }; flow.acquire(); val d = Base64.encodeToString(b, 0, n, Base64.NO_WRAP); js("PakerSock($id,'data','$d')") { flow.release() } }
        }
        fun startTls() = pool.execute { try { upgrading = true; parked.acquire(); val s = socket!!; s.soTimeout = 0; val t = secure(s); socket = t; if (dead) { t.close(); return@execute }; tell("open"); read(t, false) } catch (e: Exception) { fail(e) } }
        fun write(d: ByteArray) { if (!dead) out.execute { try { socket?.getOutputStream()?.apply { write(d); flush() } } catch (e: Exception) { fail(e) } } }
        fun end() { if (!dead) out.execute { try { (socket as? SSLSocket)?.close() ?: socket?.shutdownOutput() } catch (e: Exception) { /* już zamknięte */ } } }
        fun close() { if (dead) return; dead = true; links.remove(id); flow.release(1000); parked.release(); out.shutdown(); pool.execute { try { socket?.close() } catch (e: Exception) { /* już zamknięte */ } } }
    }
    private val links = ConcurrentHashMap<Int, Link>()

    /* ───── sejf: klucz w Android Keystore nigdy nie opuszcza telefonu ───── */
    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }; (ks.getKey("poczta", null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply { init(KeyGenParameterSpec.Builder("poczta", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build()) }.generateKey()
    }

    private fun file(p: String): File? {
        val parts = p.split('/').drop(1); if (parts.any { it.isEmpty() || it == ".." || it == "." }) return null
        return when (parts.first()) { "dane" -> File(dir, parts.drop(1).joinToString("/")); "wybrane" -> File(picked, parts.drop(1).joinToString("/")); else -> null }
    }

    /** Dostępne tylko dla silnika; strona z wiadomością nie ma tu dostępu. */
    @Suppress("unused")
    inner class Js {
        @JavascriptInterface fun ready() { main.post { ready = true; val l = ArrayList(waiting); waiting.clear(); l.forEach { it() }; Log.i(TAG, "silnik gotowy") } }
        @JavascriptInterface fun version(): String = app.packageManager.getPackageInfo(app.packageName, 0).versionName ?: "0"
        @JavascriptInterface fun locale(): String = android.content.res.Resources.getSystem().configuration.locales[0].toLanguageTag()
        @JavascriptInterface fun focused(): Boolean = focused
        @JavascriptInterface fun read(p: String): String? = try { file(p)?.readText() } catch (e: Exception) { null }
        @JavascriptInterface fun readBytes(p: String): String? = try { Base64.encodeToString(file(p)!!.readBytes(), Base64.NO_WRAP) } catch (e: Exception) { null }
        @JavascriptInterface fun write2(p: String, s: String): Boolean = try { file(p)!!.apply { parentFile?.mkdirs() }.writeText(s); true } catch (e: Exception) { false }
        @JavascriptInterface fun rename(a: String, b: String): Boolean = try { java.nio.file.Files.move(file(a)!!.toPath(), file(b)!!.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING); true } catch (e: Exception) { false }
        @JavascriptInterface fun remove(p: String): Boolean = try { file(p)!!.delete() } catch (e: Exception) { false }
        @JavascriptInterface fun stat(p: String): String { val f = file(p); return if (f != null && f.isFile) "${f.length()} ${f.lastModified()}" else "" }
        @JavascriptInterface fun save(name: String, d: String): Boolean {
            val data = Base64.decode(d, Base64.DEFAULT); val mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase()) ?: "application/octet-stream"
            if (PakerFolder.save(app, name, mime) { it.write(data) } != null) return true
            return try { val o = File(app.getExternalFilesDir(null), "Paker").apply { mkdirs() }; var f = File(o, name); var n = 2; while (f.exists()) f = File(o, "${n++}-$name"); f.writeBytes(data); true } catch (e: Exception) { false } // Android 8 i 9
        }
        @JavascriptInterface fun canEncrypt(): Boolean = try { key(); true } catch (e: Exception) { Log.w(TAG, "sejf: $e"); false }
        @JavascriptInterface fun encrypt(s: String): String { val c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, key()); return Base64.encodeToString(c.iv + c.doFinal(s.toByteArray()), Base64.NO_WRAP) }
        @JavascriptInterface fun decrypt(s: String): String? = try { val b = Base64.decode(s, Base64.DEFAULT); val c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, b, 0, 12)); String(c.doFinal(b, 12, b.size - 12)) } catch (e: Exception) { null }

        @JavascriptInterface fun connect(id: Int, host: String, port: Int, tls: Boolean) { val l = Link(id, host); links[id] = l; l.connect(port, tls) }
        @JavascriptInterface fun startTls(id: Int, host: String) { links[id]?.startTls() }
        @JavascriptInterface fun write(id: Int, d: String) { links[id]?.write(Base64.decode(d, Base64.DEFAULT)) }
        @JavascriptInterface fun end(id: Int) { links[id]?.end() }
        @JavascriptInterface fun close(id: Int) { links[id]?.close() }

        /** Tylko listy ostrzeżeń, ustawienia serwerów poczty i sprawdzenie wersji. */
        @JavascriptInterface fun http(id: Int, u: String) = pool.execute {
            try {
                var url = URL(u); var body = ""; var code = 0
                for (hop in 0..3) { if (url.protocol != "https" || url.host !in HOSTS) error("adres"); val c = url.openConnection() as HttpURLConnection; c.connectTimeout = 20000; c.readTimeout = 60000; c.instanceFollowRedirects = false; c.setRequestProperty("User-Agent", "Mail-by-Paker"); code = c.responseCode; if (code in 301..308 && code != 304) { url = URL(url, c.getHeaderField("Location")); c.disconnect(); continue }; if (code == 200) body = c.inputStream.use { i -> val o = java.io.ByteArrayOutputStream(); val b = ByteArray(65536); while (true) { val n = i.read(b); if (n < 0) break; o.write(b, 0, n); if (o.size() > 20_000_000) error("za duże") }; o.toString("UTF-8") }; c.disconnect(); break }
                js("PakerHttp($id,$code,${q(body)})")
            } catch (e: Exception) { js("PakerHttp($id,0,${q(e.javaClass.simpleName)})") }
        }
        /** Wypisanie z listy (RFC 8058), dopiero po zgodzie użytkownika: jeden krótki POST po https, bez przekierowań, ciasteczek i czytania odpowiedzi, nigdy do sieci domowej. */
        @JavascriptInterface fun post(id: Int, u: String, d: String) = pool.execute {
            try {
                val url = URL(u); if (url.protocol != "https" || url.userInfo != null || d.length > 200) error("adres")
                if (java.net.InetAddress.getAllByName(url.host).any { it.isLoopbackAddress || it.isAnyLocalAddress || it.isSiteLocalAddress || it.isLinkLocalAddress || it.isMulticastAddress || (it is java.net.Inet6Address && (it.address[0].toInt() and 0xfe) == 0xfc) }) error("sieć domowa")
                val c = url.openConnection() as HttpURLConnection; c.requestMethod = "POST"; c.connectTimeout = 20000; c.readTimeout = 25000; c.instanceFollowRedirects = false; c.useCaches = false; c.doOutput = true; c.setRequestProperty("User-Agent", "Mail-by-Paker"); c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
                c.outputStream.use { it.write(d.toByteArray()) }; val code = c.responseCode; c.disconnect(); js("PakerHttp($id,$code,'')")
            } catch (e: Exception) { js("PakerHttp($id,0,${q(e.javaClass.simpleName)})") }
        }
        /** Serwery poczty domeny (rekord MX), żeby rozpoznać firmową skrzynkę u Google albo Microsoftu. */
        @JavascriptInterface fun mx(id: Int, domain: String) {
            val none = { js("PakerMx($id,'')"); Unit }; if (Build.VERSION.SDK_INT < 29) { none(); return }
            try {
                val name = java.net.IDN.toASCII(domain); val w = java.io.ByteArrayOutputStream(); w.write(byteArrayOf(0x12, 0x34, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0)); for (p in name.split('.')) { w.write(p.length); w.write(p.toByteArray()) }; w.write(byteArrayOf(0, 0, 15, 0, 1))
                DnsResolver.getInstance().rawQuery((app.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager).activeNetwork, w.toByteArray(), 0, pool, null, object : DnsResolver.Callback<ByteArray> {
                    override fun onAnswer(a: ByteArray, r: Int) { val out = try { Mx.parse(a) } catch (e: Exception) { emptyList() }; js("PakerMx($id,${q(out.joinToString(" "))})") }
                    override fun onError(e: DnsResolver.DnsException) = none()
                })
            } catch (e: Exception) { none() }
        }

        @JavascriptInterface fun ui(name: String, d: String) { main.post { window?.event("PakerEvent(${q(name)},$d)") } }
        @JavascriptInterface fun reply(id: Int, d: String) { main.post { window?.event("PakerReply($id,$d)") } }
        @JavascriptInterface fun clearPages() { pages.clear() }
        @JavascriptInterface fun page(path: String, mime: String, csp: String, d: String) { pages[path] = Page(mime, csp, Base64.decode(d, Base64.DEFAULT)) }
        @JavascriptInterface fun pick() { main.post { window?.pick() ?: chosen(emptyList()) } }
        @JavascriptInterface fun openUrl(u: String) { main.post { try { app.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { /* brak przeglądarki */ } } }
        @JavascriptInterface fun done(id: Int) { main.post { jobs.remove(id)?.invoke() } }
        @JavascriptInterface fun notify(id: Int, title: String, text: String, key: String) {
            val m = app.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager; m.createNotificationChannel(NotificationChannel("poczta", app.getString(R.string.nowe), NotificationManager.IMPORTANCE_DEFAULT))
            val i = Intent(app, MainActivity::class.java).setAction("otworz").putExtra("klucz", key).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val n = android.app.Notification.Builder(app, "poczta").setSmallIcon(R.drawable.ic_mail).setColor(0xFFE06A10.toInt()).setContentTitle(title).setContentText(text).setAutoCancel(true).setVisibility(android.app.Notification.VISIBILITY_PRIVATE).setContentIntent(PendingIntent.getActivity(app, key.hashCode(), i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            Log.i(TAG, "powiadomienie"); try { m.notify(key.hashCode(), n.build()) } catch (e: SecurityException) { /* brak zgody */ }
        }
    }
}

/** Odczyt odpowiedzi DNS: nazwy serwerów z rekordów MX. */
object Mx {
    fun parse(a: ByteArray): List<String> {
        fun u8(i: Int): Int = a[i].toInt() and 255
        fun u16(i: Int): Int = (u8(i) shl 8) or u8(i + 1)
        fun name(at: Int): Pair<String, Int> {
            val s = ArrayList<String>(); var i = at; var end = -1; var hops = 0
            while (true) {
                val n = u8(i)
                if (n == 0) { i++; break }
                if (n >= 192) { if (end < 0) end = i + 2; i = ((n and 63) shl 8) or u8(i + 1); if (++hops > 20) error("pętla"); continue }
                s.add(String(a, i + 1, n, Charsets.US_ASCII)); i += n + 1
            }
            return s.joinToString(".") to (if (end < 0) i else end)
        }
        var i = 12; repeat(u16(4)) { i = name(i).second + 4 }; val out = ArrayList<Pair<Int, String>>()
        repeat(u16(6)) { i = name(i).second; val type = u16(i); val len = u16(i + 8); i += 10; if (type == 15) out.add(u16(i) to name(i + 2).first.lowercase()); i += len }
        return out.sortedBy { it.first }.map { it.second }.filter { Regex("[a-z0-9.-]{3,253}").matches(it) }
    }
}
