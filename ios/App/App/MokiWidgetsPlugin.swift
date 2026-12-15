import Foundation
import Capacitor
import WidgetKit
import WatchConnectivity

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
        RelojPuente.shared.enviar() // la app del Apple Watch muestra lo mismo que los widgets
        call.resolve()
    }

    /// Entrega el agua sumada desde el widget y la borra: [{d:'2026-11-28', ml:250}, …]
    @objc func takeWater(_ call: CAPPluginCall) {
        DispatchQueue.main.async { // misma cola que sumarPendiente
            let ud = UserDefaults(suiteName: Self.group)
            let claves = (ud?.dictionaryRepresentation().keys.filter { $0 == "pend" || $0.hasPrefix("pend.") }) ?? []
            let a = Self.pendiente(claves)
            claves.forEach { ud?.removeObject(forKey: $0) } // solo lo leído: un toque que llegue ahora queda para la próxima
            let j = (try? JSONSerialization.data(withJSONObject: a)) ?? Data("[]".utf8)
            call.resolve(["items": String(data: j, encoding: .utf8) ?? "[]"])
        }
    }

    override public func load() { RelojPuente.shared.plugin = self; RelojPuente.shared.activar() }

    static func hoy() -> String { let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f.string(from: Date()) }

    /// Un vaso por clave («pend.<id>»): la app, el widget y el reloj escriben a la vez sin pisarse. «pend» es la cola de versiones anteriores.
    static func pendiente(_ claves: [String]? = nil) -> [[String: Any]] {
        guard let ud = UserDefaults(suiteName: group) else { return [] }
        let k = claves ?? ud.dictionaryRepresentation().keys.filter { $0 == "pend" || $0.hasPrefix("pend.") }
        return k.flatMap { c -> [[String: Any]] in
            (try? JSONSerialization.jsonObject(with: Data((ud.string(forKey: c) ?? "[]").utf8))) as? [[String: Any]] ?? []
        }
    }

    /// Agua sumada fuera de la app (widget o reloj) que la app aún no recoge, de hoy
    static func pendHoy() -> Int { pendiente().filter { $0["d"] as? String == hoy() }.reduce(0) { $0 + (($1["ml"] as? NSNumber)?.intValue ?? 0) } }

    /// Misma cola que el botón de agua del widget: la app la recoge al abrirse (takeWater)
    static func sumarPendiente(_ d: String, _ ml: Int) {
        if let j = try? JSONSerialization.data(withJSONObject: [["d": d, "ml": ml]]) { UserDefaults(suiteName: group)?.set(String(data: j, encoding: .utf8), forKey: "pend." + UUID().uuidString) }
    }

    func avisarAgua() { notifyListeners("agua", data: [:]) }
}

/// Puente con la app del Apple Watch: le manda los datos de los widgets (y la imagen de Moki cuando cambia)
/// y recibe el agua que se suma en el reloj, que entra a la misma cola del widget de agua.
final class RelojPuente: NSObject, WCSessionDelegate {
    static let shared = RelojPuente()
    weak var plugin: MokiWidgetsPlugin?

    func activar() {
        guard WCSession.isSupported(), WCSession.default.delegate == nil else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// Datos para el reloj. Sin bienvenida terminada van valores por defecto: el reloj muestra el agua y el botón igual
    func contexto() -> String {
        let ud = UserDefaults(suiteName: MokiWidgetsPlugin.group)
        var d = (try? JSONSerialization.jsonObject(with: Data((ud?.string(forKey: "data") ?? "{}").utf8))) as? [String: Any] ?? [:]
        d["pend"] = MokiWidgetsPlugin.pendHoy()
        if d["d"] as? String != MokiWidgetsPlugin.hoy() { d["d"] = MokiWidgetsPlugin.hoy(); d["kcal"] = 0; d["water"] = 0 } // la app no se ha abierto hoy: día nuevo en cero
        if d["waterGoal"] == nil { d["waterGoal"] = 2000 }
        if d["w1"] == nil { d["w1"] = 250 }
        d["ts"] = Date().timeIntervalSince1970 // siempre distinto: el sistema no descarta un contexto repetido
        let j = (try? JSONSerialization.data(withJSONObject: d)) ?? Data("{}".utf8)
        return String(data: j, encoding: .utf8) ?? "{}"
    }

    func enviar() {
        guard WCSession.isSupported() else { return }
        let w = WCSession.default
        guard w.activationState == .activated else { activar(); return }
        // reloj sin la app: al reinstalarla se vuelve a mandar la imagen de Moki
        guard w.isPaired, w.isWatchAppInstalled else { UserDefaults.standard.removeObject(forKey: "mokiReloj"); return }
        try? w.updateApplicationContext(["data": contexto()])
        // Moki: solo cuando la imagen cambió (o el reloj aún no la tiene)
        guard let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: MokiWidgetsPlugin.group) else { return }
        let f = dir.appendingPathComponent("moki.png")
        guard let fecha = (try? FileManager.default.attributesOfItem(atPath: f.path))?[.modificationDate] as? Date else { return }
        let marca = "\(fecha.timeIntervalSince1970)"
        if UserDefaults.standard.string(forKey: "mokiReloj") == marca { return }
        let copia = FileManager.default.temporaryDirectory.appendingPathComponent("moki-\(marca).png")
        try? FileManager.default.copyItem(at: f, to: copia)
        w.outstandingFileTransfers.forEach { $0.cancel() }
        w.transferFile(copia, metadata: nil)
        UserDefaults.standard.set(marca, forKey: "mokiReloj")
    }

    func session(_ s: WCSession, activationDidCompleteWith st: WCSessionActivationState, error: Error?) {
        if st == .activated { DispatchQueue.main.async { self.enviar() } }
    }
    func sessionDidBecomeInactive(_ s: WCSession) {}
    func sessionDidDeactivate(_ s: WCSession) { s.activate() } // cambió de reloj
    func sessionWatchStateDidChange(_ s: WCSession) { DispatchQueue.main.async { self.enviar() } } // recién instalada en el reloj
    /// Imagen de Moki enviada: se borra la copia temporal; si falló, se reintenta en el próximo envío
    func session(_ s: WCSession, didFinish f: WCSessionFileTransfer, error: Error?) {
        try? FileManager.default.removeItem(at: f.file.fileURL)
        if error != nil { UserDefaults.standard.removeObject(forKey: "mokiReloj") }
    }
    func sessionReachabilityDidChange(_ s: WCSession) { if s.isReachable { DispatchQueue.main.async { self.enviar() } } }
    /// El reloj pide los datos al abrirse (despierta al iPhone en segundo plano) y los recibe en la respuesta
    func session(_ s: WCSession, didReceiveMessage m: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
        DispatchQueue.main.async { replyHandler(["data": self.contexto()]); self.enviar() }
    }

    func session(_ s: WCSession, didReceiveUserInfo info: [String: Any] = [:]) {
        guard let ml = (info["agua"] as? NSNumber)?.intValue, ml > 0, ml <= 5000 else { return }
        DispatchQueue.main.async {
            MokiWidgetsPlugin.sumarPendiente(info["d"] as? String ?? MokiWidgetsPlugin.hoy(), ml)
            WidgetCenter.shared.reloadAllTimelines()
            self.enviar()
            self.plugin?.avisarAgua() // si la app está abierta la recoge al instante
        }
    }
}

/// Registra el puente al arrancar (los plugins propios de la app no se descubren solos)
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MokiWidgetsPlugin())
        bridge?.registerPluginInstance(MokiPasosPlugin())
    }
}
