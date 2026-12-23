# Consumer ProGuard rules for @react-native-seoul/naver-login.
#
# AGP applies these automatically to any app that depends on this library once
# code shrinking/obfuscation (minifyEnabled true) is enabled, so consumers do
# not have to copy them into their own proguard-rules.pro.

# com.navercorp.nid:oauth ships no rules of its own, and it maps its API
# responses onto its model classes through reflection (Gson and Moshi).
-keep class com.navercorp.nid.** { *; }
-keepattributes Signature,InnerClasses,EnclosingMethod
-keepattributes RuntimeVisibleAnnotations,RuntimeInvisibleAnnotations,RuntimeVisibleParameterAnnotations,RuntimeInvisibleParameterAnnotations,AnnotationDefault

# Optional TLS providers referenced by OkHttp. Releases of OkHttp before 4.10 do
# not silence them, and R8 then fails the build with "Missing classes".
-dontwarn org.bouncycastle.jsse.**
-dontwarn org.conscrypt.*
-dontwarn org.openjsse.**

# The Naver SDK stores its tokens with androidx.security:security-crypto. The
# Tink release behind it refers to compile-time annotations that no app has at
# run time, and R8 fails the build with "Missing classes".
-dontwarn com.google.errorprone.annotations.**

# The Naver SDK pins Retrofit 2.9.0, whose bundled rules predate the R8 full-mode
# hardening added in 2.10/2.11. Without it R8 full mode, the AGP default since
# 8.0, erases the generic return types of the service interfaces. This is that
# difference, verbatim from Retrofit 2.11.0:
# https://github.com/square/retrofit/blob/2.11.0/retrofit/src/main/resources/META-INF/proguard/retrofit2.pro
-if interface * { @retrofit2.http.* <methods>; }
-keep,allowobfuscation interface <1>
-if interface * { @retrofit2.http.* <methods>; }
-keep,allowobfuscation interface * extends <1>
-keep,allowobfuscation,allowshrinking class kotlin.coroutines.Continuation
-if interface * { @retrofit2.http.* public *** *(...); }
-keep,allowoptimization,allowshrinking,allowobfuscation class <3>
-keep,allowobfuscation,allowshrinking class retrofit2.Response
