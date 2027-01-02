package io.github.jkusa87art.mail

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONArray
import java.io.ByteArrayInputStream

/** Okno programu. Rysuje listę i wiadomości, a wszystko inne robi Engine. Treść wiadomości jest w zamkniętej ramce bez skryptów. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var engine: Engine
    private lateinit var stage: FrameLayout
    private var ready = false
    private val later = ArrayList<String>()
    private var asked = false
    private val home = "file:///android_asset/ui/index.html"

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        engine = Engine.get(this); engine.window = this
        web = WebView(this); stage = FrameLayout(this); val fill = ViewGroup.LayoutParams.MATCH_PARENT
        (engine.view.parent as? ViewGroup)?.removeView(engine.view); engine.view.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS; engine.view.isFocusable = false
        stage.addView(engine.view, FrameLayout.LayoutParams(1, 1)); stage.addView(PakerEdge.wrap(this, web), FrameLayout.LayoutParams(fill, fill)) // silnik pod oknem, żeby Android nie spowalniał jego zegarów
        web.setBackgroundColor(Color.TRANSPARENT); web.overScrollMode = View.OVER_SCROLL_NEVER
        web.settings.apply { javaScriptEnabled = true; domStorageEnabled = true; allowContentAccess = false; textZoom = 100; setSupportZoom(false); setSupportMultipleWindows(true); setNeedInitialFocus(false) }
        web.webViewClient = object : WebViewClient() {
            /* Gdy systemowi zabraknie pamięci, zamyka proces strony. Bez tej obsługi Android zamykał wtedy cały program. */
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean { engine.lost(); lost(); return true } // silnik poczty działa w tym samym procesie
            override fun onReceivedError(v: WebView, r: WebResourceRequest, e: WebResourceError) { Log.w(Engine.TAG, "okno: ${e.errorCode} ${e.description} ${r.url.scheme} ${r.isForMainFrame}") }
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean { val u = r.url.toString(); if (if (r.isForMainFrame) u.substringBefore('#') == home else r.url.host == HOST) return false; // okno programu i ramka z wiadomością
                if (Regex("^(https?|mailto):", RegexOption.IGNORE_CASE).containsMatchIn(u) && r.url.host != HOST) link(u); return true }
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? {
                val u = r.url; if (u.host != HOST) return if ((r.requestHeaders["Accept"] ?: "").startsWith("text/html") && u.scheme != "file") empty(403) else null
                val p = engine.pages[u.path ?: ""] ?: return empty(404); val h = HashMap<String, String>(); h["X-Content-Type-Options"] = "nosniff"; h["Referrer-Policy"] = "no-referrer"; h["Cache-Control"] = "no-store"; if (p.mime == "text/html") h["Content-Security-Policy"] = p.csp.ifEmpty { "sandbox; default-src 'none'" }
                return WebResourceResponse(p.mime, if (p.mime == "text/html") "utf-8" else null, 200, "OK", h, ByteArrayInputStream(p.data))
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(m: ConsoleMessage): Boolean { if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) Log.w(Engine.TAG, "okno: " + m.message().take(300)); return true }
            /** Link „w nowym oknie” z wiadomości: bierzemy z niego tylko adres i pytamy silnik. */
            override fun onCreateWindow(v: WebView, dialog: Boolean, gesture: Boolean, m: Message): Boolean {
                if (!gesture) return false; val t = WebView(this@MainActivity); t.settings.blockNetworkLoads = true
                t.webViewClient = object : WebViewClient() { override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean { view.destroy(); return true }; override fun shouldOverrideUrlLoading(w: WebView, r: WebResourceRequest): Boolean { link(r.url.toString()); w.post { w.destroy() }; return true } }
                (m.obj as WebView.WebViewTransport).webView = t; m.sendToTarget(); return true
            }
        }
        web.addJavascriptInterface(Ui(), "PakerUi"); web.addJavascriptInterface(PakerFolder.Js(this), "PakerFolderAndroid")
        val outer = FrameLayout(this); outer.addView(stage, FrameLayout.LayoutParams(fill, fill))
        outer.setOnApplyWindowInsetsListener { v, i ->
            if (Build.VERSION.SDK_INT < 30) i else {
                val all = WindowInsets.Type.systemBars() or WindowInsets.Type.ime(); val x = i.getInsets(all); v.setPadding(x.left, x.top, x.right, x.bottom)
                WindowInsets.Builder(i).setInsets(all, android.graphics.Insets.NONE).build() // miejsce na belki jest już odjęte: strona nie może odjąć go drugi raz
            }
        }
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false)
        setContentView(outer)
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(0) { back() }
        web.loadUrl(home); CheckJob.plan(this); handle(intent)
    }
    private fun empty(code: Int) = WebResourceResponse("text/plain", "utf-8", code, if (code == 404) "Brak" else "Zablokowane", emptyMap(), ByteArrayInputStream(ByteArray(0)))
    private fun link(u: String) { engine.call(0, JSONArray().put("link").put(u).toString()) }

    /** Zabrakło pamięci i system zamknął proces strony: wołane razem z silnikiem, może przyjść dwa razy. */
    fun lost() { if (gone || isDestroyed) return; gone = true; ready = false; (web.parent as? ViewGroup)?.removeView(web); if (shown) window.decorView.post { revive() } }
    private var gone = false
    /** Okno od nowa: od razu, gdy je widać, a w tle dopiero po powrocie. */
    private fun revive() {
        if (!gone || isFinishing || isDestroyed) return
        gone = false; val now = android.os.SystemClock.elapsedRealtime(); val again = now - goneAt < 10_000; goneAt = now
        if (again) finish() else recreate() // pada raz za razem: nie kręcimy się w kółko
    }
    private var shown = false
    override fun onStart() { super.onStart(); shown = true; if (gone) window.decorView.post { revive() } }
    override fun onStop() { shown = false; super.onStop() }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); handle(i) }
    private fun handle(i: Intent?) {
        if (i == null || i.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0 || gone || i.getBooleanExtra("paker.otwarte", false)) return
        i.putExtra("paker.otwarte", true) // okno wczytane od nowa nie otwiera tego samego drugi raz
        i.getStringExtra("klucz")?.let { engine.open(it) }
        val d = i.data; if (d?.scheme.equals("mailto", true) && (i.action == Intent.ACTION_SENDTO || i.action == Intent.ACTION_VIEW)) web.postDelayed({ engine.mailto(d.toString().take(8000)) }, if (ready) 0 else 1500)
    }
    /** Zdarzenie dla okna; do czasu wczytania strony czeka w kolejce. */
    fun event(code: String) { if (ready) web.evaluateJavascript(code, null) else later.add(code) }

    override fun onResume() { super.onResume(); engine.window = this; engine.focused = true; engine.resume() }
    override fun onPause() { engine.focused = false; engine.pause(); super.onPause() }
    override fun onDestroy() { if (engine.window === this) engine.window = null; stage.removeView(engine.view); web.destroy(); super.onDestroy() }
    @Deprecated("Deprecated in Java") @SuppressLint("MissingSuperCall") override fun onBackPressed() { back() }
    private fun back() { web.evaluateJavascript("!!(window.pakerBack&&pakerBack())") { if (it != "true") moveTaskToBack(true) } }
    override fun onConfigurationChanged(c: Configuration) { super.onConfigurationChanged(c) }

    fun pick() { try { @Suppress("DEPRECATION") startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), 5) } catch (e: Exception) { engine.chosen(emptyList()) } }
    @Deprecated("Deprecated in Java")
    override fun onActivityResult(q: Int, r: Int, d: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(q, r, d); if (q != 5) return
        val l = ArrayList<Uri>(); if (r == RESULT_OK) { d?.clipData?.let { c -> for (i in 0 until c.itemCount) l.add(c.getItemAt(i).uri) } ?: d?.data?.let { l.add(it) } }
        Thread { val f = l.take(30).mapNotNull { engine.copy(it) }; runOnUiThread { engine.chosen(f) } }.start()
    }

    @Suppress("unused")
    inner class Ui {
        @JavascriptInterface fun version(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "" } catch (e: Exception) { "" }
        /** „Aktualizuj” przy nowej wersji: Menedżer aplikacji Paker instaluje sam; bez niego program otwiera plik z wydania. */
        @JavascriptInterface fun openManager(): Boolean {
            val p = "io.github.jkusa87art.pakermenedzer"; val i = packageManager.getLaunchIntentForPackage(p) ?: packageManager.getLeanbackLaunchIntentForPackage(p) ?: return false
            runOnUiThread { try { startActivity(i) } catch (e: android.content.ActivityNotFoundException) { } }; return true
        }
        /** Tylko pliki i strona Paker: w tym oknie działa wyłącznie strona zapisana w programie. */
        @JavascriptInterface fun openUrl(url: String) {
            if (!url.startsWith("https://github.com/jkusa87-art/") && !url.startsWith("https://pakersoft.com/")) return
            runOnUiThread { try { startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))) } catch (e: android.content.ActivityNotFoundException) { } }
        }
        @JavascriptInterface fun call(id: Int, json: String) { engine.call(id, json) }
        @JavascriptInterface fun ready() { runOnUiThread { ready = true; later.forEach { web.evaluateJavascript(it, null) }; later.clear(); Log.i(Engine.TAG, "okno gotowe") } }
        /** O zgodę na powiadomienia pytamy dopiero, gdy jest już jakieś konto. */
        @JavascriptInterface fun askNotify() { runOnUiThread { if (!asked && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) { asked = true; requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 6) } } }
    }
    companion object { private var goneAt = -60_000L; const val HOST = "wiadomosc.paker.invalid" }
}
