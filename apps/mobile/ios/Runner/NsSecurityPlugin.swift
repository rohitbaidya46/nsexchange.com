import Flutter
import UIKit

/// Platform side of lib/core/security/device_security.dart.
/// - "setSecure": marks a sensitive screen (KYC, 2FA). iOS can't block screenshots, so while it is on
///   we cover the app during screen recording and mirroring.
/// - The app is always covered in the app switcher, so balances never show in the snapshot.
/// - "isCompromised": best-effort jailbreak check.
final class NsSecurityPlugin: NSObject, FlutterPlugin {
  private static var secure = false
  private static var cover: UIView?

  static func register(with registrar: FlutterPluginRegistrar) {
    let channel = FlutterMethodChannel(name: "ns.exchange/security", binaryMessenger: registrar.messenger())
    registrar.addMethodCallDelegate(NsSecurityPlugin(), channel: channel)

    let nc = NotificationCenter.default
    nc.addObserver(forName: UIScene.willDeactivateNotification, object: nil, queue: .main) { _ in showCover() }
    nc.addObserver(forName: UIScene.didActivateNotification, object: nil, queue: .main) { _ in
      if !(secure && isCaptured()) { hideCover() }
    }
    nc.addObserver(forName: UIScreen.capturedDidChangeNotification, object: nil, queue: .main) { _ in
      if secure && isCaptured() { showCover() } else { hideCover() }
    }
  }

  func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    switch call.method {
    case "setSecure":
      NsSecurityPlugin.secure = (call.arguments as? [String: Any])?["secure"] as? Bool ?? false
      if NsSecurityPlugin.secure && NsSecurityPlugin.isCaptured() { NsSecurityPlugin.showCover() } else { NsSecurityPlugin.hideCover() }
      result(nil)
    case "isCompromised":
      result(NsSecurityPlugin.isJailbroken())
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private static func window() -> UIWindow? {
    UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }
      .first { $0.isKeyWindow } ?? UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.windows.first }.first
  }

  private static func isCaptured() -> Bool {
    window()?.windowScene?.screen.isCaptured ?? false
  }

  private static func showCover() {
    guard cover == nil, let w = window() else { return }
    let v = UIView(frame: w.bounds)
    v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    v.backgroundColor = UIColor(red: 0x17 / 255, green: 0x19 / 255, blue: 0x1F / 255, alpha: 1)
    let logo = UIImageView(image: UIImage(named: "LaunchImage"))
    logo.contentMode = .scaleAspectFit
    logo.frame = CGRect(x: 0, y: 0, width: 96, height: 96)
    logo.center = v.center
    logo.autoresizingMask = [.flexibleTopMargin, .flexibleBottomMargin, .flexibleLeftMargin, .flexibleRightMargin]
    v.addSubview(logo)
    w.addSubview(v)
    cover = v
  }

  private static func hideCover() {
    cover?.removeFromSuperview()
    cover = nil
  }

  private static func isJailbroken() -> Bool {
    #if targetEnvironment(simulator)
      return false
    #else
      let paths = [
        "/Applications/Cydia.app", "/Applications/Sileo.app", "/Library/MobileSubstrate/MobileSubstrate.dylib",
        "/bin/bash", "/usr/sbin/sshd", "/etc/apt", "/private/var/lib/apt/", "/var/jb", "/usr/bin/ssh",
      ]
      if paths.contains(where: { FileManager.default.fileExists(atPath: $0) }) { return true }
      // Sandboxed apps can't write outside their container.
      let probe = "/private/ns_jb_probe.txt"
      do {
        try "x".write(toFile: probe, atomically: true, encoding: .utf8)
        try? FileManager.default.removeItem(atPath: probe)
        return true
      } catch {
        return false
      }
    #endif
  }
}
