package com.navofficer.pro
import android.app.Activity
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebSettings
import android.graphics.Color
import android.os.Build

class MainActivity : Activity() {
 private lateinit var web: WebView
 override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  window.statusBarColor = Color.rgb(8,11,19)
  window.navigationBarColor = Color.rgb(8,11,19)
  if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
  web = WebView(this)
  web.setBackgroundColor(Color.rgb(8,11,19))
  web.webViewClient = WebViewClient()
  web.webChromeClient = WebChromeClient()
  web.settings.javaScriptEnabled = true
  web.settings.domStorageEnabled = true
  web.settings.cacheMode = WebSettings.LOAD_CACHE_ELSE_NETWORK
  web.settings.allowFileAccess = true
  web.settings.allowContentAccess = false
  web.loadUrl("file:///android_asset/index.html")
  setContentView(web)
 }
 override fun onBackPressed() {
  if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
 }
}