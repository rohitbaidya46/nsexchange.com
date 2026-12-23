import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import '../../api/generated/api.g.dart';
import '../../api/generated/models.g.dart';
import '../../config/site.dart';

/// Firebase Cloud Messaging. Push text comes from the server and never contains OTPs,
/// balances or amounts (see docs/store/privacy-labels.md); the app only shows it.
class PushService {
  PushService(this.api, {required this.enabled});
  final NsApi api;
  final bool enabled;
  bool _ready = false;

  /// Call after login. Asks permission once, then registers the FCM token with the server.
  Future<void> register({void Function(RemoteMessage)? onForeground, void Function(String link)? onOpen}) async {
    if (!enabled) return;
    try {
      if (!_ready) {
        await Firebase.initializeApp();
        _ready = true;
        FirebaseMessaging.onMessage.listen((m) => onForeground?.call(m));
        FirebaseMessaging.onMessageOpenedApp.listen((m) {
          final link = m.data['link'];
          if (link is String && link.startsWith('/')) onOpen?.call(link);
        });
        FirebaseMessaging.instance.onRegistered.listen(_send);
      }
      final settings = await FirebaseMessaging.instance.requestPermission();
      if (settings.authorizationStatus == AuthorizationStatus.denied) return;
      // The token arrives on onRegistered (also after every refresh).
      await FirebaseMessaging.instance.register();
    } catch (e) {
      // Missing google-services.json / GoogleService-Info.plist, or no Play services.
      debugPrint('[push] disabled: $e');
    }
  }

  Future<void> _send(String token) => api.postDevices(
        body: RegisterDeviceRequest(
          platform: Platform.isIOS ? RegisterDeviceRequestPlatform.ios : RegisterDeviceRequestPlatform.android,
          fcmToken: token,
          appVersion: Site.appVersion,
        ),
      );

  Future<void> unregister() async {
    if (!enabled || !_ready) return;
    try {
      await FirebaseMessaging.instance.unregister();
    } catch (_) {}
  }
}
