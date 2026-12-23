import 'package:flutter/services.dart';
import 'package:local_auth/local_auth.dart';
import 'package:material_ui/material_ui.dart';

/// Talks to MainActivity.kt / NsSecurityPlugin.swift.
class DeviceSecurity {
  DeviceSecurity({MethodChannel? channel, LocalAuthentication? auth})
      : _ch = channel ?? const MethodChannel('ns.exchange/security'),
        _auth = auth ?? LocalAuthentication();

  final MethodChannel _ch;
  final LocalAuthentication _auth;
  int _secureCount = 0;

  /// Screens can nest (a KYC step opens the 2FA sheet), so this counts.
  Future<void> pushSecure() async {
    _secureCount++;
    if (_secureCount == 1) await _set(true);
  }

  Future<void> popSecure() async {
    if (_secureCount == 0) return;
    _secureCount--;
    if (_secureCount == 0) await _set(false);
  }

  Future<void> _set(bool secure) async {
    try {
      await _ch.invokeMethod<void>('setSecure', {'secure': secure});
    } on MissingPluginException {
      // Tests and desktop: no native side.
    } on PlatformException catch (e) {
      debugPrint('setSecure failed: $e');
    }
  }

  /// Rooted / jailbroken device. Best effort: shown as a warning, never used to block.
  Future<bool> isCompromised() async {
    try {
      return await _ch.invokeMethod<bool>('isCompromised') ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }

  Future<bool> canUseBiometrics() async {
    try {
      return await _auth.isDeviceSupported() && (await _auth.getAvailableBiometrics()).isNotEmpty;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }

  /// Fingerprint / Face ID, falling back to the device PIN.
  Future<bool> authenticate(String reason) async {
    try {
      return await _auth.authenticate(localizedReason: reason, persistAcrossBackgrounding: true);
    } on PlatformException {
      return false;
    } on LocalAuthException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }
}

/// Wrap a sensitive screen (KYC, 2FA, backup codes) to block screenshots and
/// screen recording while it is on screen.
class SecureScreen extends StatefulWidget {
  const SecureScreen({super.key, required this.security, required this.child});
  final DeviceSecurity security;
  final Widget child;

  @override
  State<SecureScreen> createState() => _SecureScreenState();
}

class _SecureScreenState extends State<SecureScreen> {
  @override
  void initState() {
    super.initState();
    widget.security.pushSecure();
  }

  @override
  void dispose() {
    widget.security.popSecure();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
