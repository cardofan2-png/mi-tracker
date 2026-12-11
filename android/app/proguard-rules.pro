# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile

# ---- MokiFit: R8 activado (requisito de Google Play desde feb-2027) ----
# Capacitor y sus complementos se llaman por reflexión desde el WebView: se conservan completos
# (lo grande —androidx, Kotlin, Google Play Services, ML Kit— sí se reduce y optimiza).
-keep class com.ricardo.mitracker.** { *; }
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.** { *; }
-keep class io.ionic.** { *; }
-keep class io.capawesome.** { *; }
-keep class app.capgo.** { *; }
-keep class com.revenuecat.purchases.capacitor.** { *; }
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }
# Clases opcionales que algunas bibliotecas nombran pero no traen (evita que la compilación se detenga)
-dontwarn org.slf4j.**
-dontwarn javax.annotation.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
