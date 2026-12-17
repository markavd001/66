package com.navofficer.pro

import android.app.Activity
import android.os.Bundle
import android.content.pm.PackageManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebSettings
import android.graphics.Color
import android.os.Build
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.content.Intent
import android.net.Uri

class MainActivity : Activity() {
    private lateinit var web: WebView
    private var pendingGeoCallback: GeolocationPermissions.Callback? = null
    private var pendingGeoOrigin: String? = null
    private val locationRequestCode = 4107

    inner class NavBridge {
        @JavascriptInterface
        fun isOnline(): Boolean = hasNetworkConnection()

        @JavascriptInterface
        fun openResource(id: String) {
            val urls = mapOf(
                "imo" to "https://www.imo.org/en/OurWork/Safety/Pages/Default.aspx",
                "iho" to "https://iho.int/en/standards-and-specifications",
                "nga" to "https://msi.nga.mil/",
                "ukho" to "https://www.admiralty.co.uk/publications/publications-and-reference-guides/weekly-notices-to-mariners",
                "iala" to "https://www.iala-aism.org/",
                "noaa" to "https://www.nauticalcharts.noaa.gov/"
            )
            val url = urls[id] ?: return
            runOnUiThread {
                if (!hasNetworkConnection()) return@runOnUiThread
                try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (_: Exception) { }
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun hasNetworkConnection(): Boolean {
        val manager = getSystemService(CONNECTIVITY_SERVICE) as ConnectivityManager
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val network = manager.activeNetwork ?: return false
            val capabilities = manager.getNetworkCapabilities(network) ?: return false
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
                capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) &&
                capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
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
        web.settings.setGeolocationEnabled(true)
        web.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                val fine = checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                val coarse = checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
                if (fine || coarse) callback.invoke(origin, true, false)
                else {
                    pendingGeoOrigin = origin
                    pendingGeoCallback = callback
                    requestPermissions(arrayOf(android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION), locationRequestCode)
                }
            }
        }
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

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == locationRequestCode) {
            val granted = grantResults.any { it == PackageManager.PERMISSION_GRANTED }
            pendingGeoCallback?.invoke(pendingGeoOrigin, granted, false)
            pendingGeoCallback = null
            pendingGeoOrigin = null
            if (!granted && ::web.isInitialized) {
                web.evaluateJavascript("document.getElementById('astroGpsStatus')?.textContent='Доступ к GPS не разрешён. Проверь разрешения Android.';", null)
            }
        }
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
        if (!::web.isInitialized) {
            super.onBackPressed()
            return
        }
        web.evaluateJavascript("window.handleAndroidBack ? window.handleAndroidBack() : false") { handled ->
            if (handled != "true") finish()
        }
    }
}
