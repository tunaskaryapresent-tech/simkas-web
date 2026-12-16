# ProGuard rules for SIMKAS WebView bridge
-keepclassmembers class id.go.kpusukabumi.simkas.MainActivity$SimkasJsBridge {
    @android.webkit.JavascriptInterface <methods>;
}
