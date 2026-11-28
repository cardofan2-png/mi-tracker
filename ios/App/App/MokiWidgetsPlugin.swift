import Foundation
import Capacitor
import WidgetKit

/// Puente con los widgets del iPhone: la app guarda los datos (ya calculados y traducidos) en el grupo
/// compartido y el widget solo los pinta. El agua sumada desde el widget queda pendiente hasta que la app la recoge.
@objc(MokiWidgetsPlugin)
public class MokiWidgetsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MokiWidgetsPlugin"
    public let jsName = "MokiWidgets"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeWater", returnType: CAPPluginReturnPromise),
    ]
    static let group = "group.com.ricardo.mitracker"

    /// data: JSON con los valores del día; moki / mokiSed: PNG en base64 (solo cuando cambian)
    @objc func update(_ call: CAPPluginCall) {
        guard let ud = UserDefaults(suiteName: Self.group),
              let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.group) else {
            call.reject("Sin grupo compartido"); return
        }
        ud.set(call.getString("data") ?? "{}", forKey: "data")
        for (k, f) in [("moki", "moki.png"), ("mokiSed", "moki_sed.png")] {
            if let s = call.getString(k), let i = s.firstIndex(of: ","),
               let d = Data(base64Encoded: String(s[s.index(after: i)...])) { try? d.write(to: dir.appendingPathComponent(f)) }
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    /// Entrega el agua sumada desde el widget y la borra: [{d:'2026-11-28', ml:250}, …]
    @objc func takeWater(_ call: CAPPluginCall) {
        let ud = UserDefaults(suiteName: Self.group)
        let items = ud?.string(forKey: "pend") ?? "[]"
        ud?.removeObject(forKey: "pend")
        call.resolve(["items": items])
    }
}

/// Registra el puente al arrancar (los plugins propios de la app no se descubren solos)
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MokiWidgetsPlugin())
    }
}
