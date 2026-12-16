import Foundation
import Capacitor
import CoreMotion

/// Pasos en vivo con la app abierta (sensor de movimiento del iPhone). No guarda ni envía nada:
/// solo avisa a la pantalla con «paso» {pasos: acumulados desde iniciar()}.
@objc(MokiPasosPlugin)
public class MokiPasosPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MokiPasosPlugin"
    public let jsName = "MokiPasos"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "disponible", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "iniciar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "parar", returnType: CAPPluginReturnPromise),
    ]
    private var ped: CMPedometer? // solo se toca en el hilo principal

    @objc func disponible(_ call: CAPPluginCall) { call.resolve(["hay": CMPedometer.isStepCountingAvailable()]) }

    /// La primera vez iOS muestra su ventana de permiso (la lanza la consulta); si se niega, rechaza con código PERMISO
    @objc func iniciar(_ call: CAPPluginCall) {
        guard CMPedometer.isStepCountingAvailable() else { call.reject("Sin sensor de pasos", "SENSOR"); return }
        if !call.getBool("pide", false) && CMPedometer.authorizationStatus() != .authorized { call.reject("Sin permiso de movimiento", "PERMISO"); return } // al volver a la app nunca se pide solo
        DispatchQueue.main.async {
            self.ped?.stopUpdates()
            let p = CMPedometer(), ahora = Date()
            self.ped = p
            p.queryPedometerData(from: ahora.addingTimeInterval(-1), to: ahora) { _, _ in
                DispatchQueue.main.async {
                    let st = CMPedometer.authorizationStatus()
                    if st == .denied || st == .restricted {
                        if self.ped === p { self.ped = nil }
                        call.reject("Sin permiso de movimiento", "PERMISO"); return
                    }
                    guard self.ped === p else { call.reject("Detenido", "PARADO"); return } // se pausó mientras tanto
                    p.startUpdates(from: Date()) { d, _ in
                        guard let n = d?.numberOfSteps.intValue else { return }
                        DispatchQueue.main.async { if self.ped === p { self.notifyListeners("paso", data: ["pasos": n]) } }
                    }
                    call.resolve()
                }
            }
        }
    }

    @objc func parar(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.ped?.stopUpdates(); self.ped = nil; call.resolve() }
    }
}
