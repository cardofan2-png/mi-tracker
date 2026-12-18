# App del reloj (Wear OS): R8 activado (requisito de Google Play desde feb-2027).
# Actividad, tile, complicación y receptor de datos se declaran en el manifiesto (R8 ya los conserva); por seguridad se conserva el paquete.
-keep class com.ricardo.mitracker.** { *; }
# Health Services habla en protobuf y lee los campos por su nombre
-keepclassmembers class androidx.health.services.client.proto.** { <fields>; }
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
