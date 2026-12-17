package com.navofficer.pro

import android.app.Activity
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebSettings
import android.graphics.Color
import android.os.Build
import android.net.ConnectivityManager
import android.net.NetworkCapabilities

class MainActivity : Activity() {
    private lateinit var web: WebView

    inner class NavBridge {
        @JavascriptInterface
        fun isOnline(): Boolean = hasNetworkConnection()
    }

    @Suppress("DEPRECATION")
    private fun hasNetworkConnection(): Boolean {
        val manager = getSystemService(CONNECTIVITY_SERVICE) as ConnectivityManager
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val network = manager.activeNetwork ?: return false
            val capabilities = manager.getNetworkCapabilities(network) ?: return false
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        } else {
            manager.activeNetworkInfo?.isConnected == true
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(5, 11, 19)
        window.navigationBarColor = Color.rgb(5, 11, 19)
        if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false

        web = WebView(this)
        web.setBackgroundColor(Color.rgb(5, 11, 19))
        web.webViewClient = WebViewClient()
        web.webChromeClient = WebChromeClient()
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.cacheMode = WebSettings.LOAD_DEFAULT
        web.settings.allowFileAccess = true
        web.settings.allowContentAccess = false
        web.settings.javaScriptCanOpenWindowsAutomatically = false
        web.addJavascriptInterface(NavBridge(), "NavBridge")
        setContentView(web)
        web.loadUrl("file:///android_asset/index.html")
    }

    override fun onResume() {
        super.onResume()
        if (::web.isInitialized) {
            web.post {
                web.evaluateJavascript("window.refreshConnectionStatus && window.refreshConnectionStatus();", null)
            }
        }
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }
}
