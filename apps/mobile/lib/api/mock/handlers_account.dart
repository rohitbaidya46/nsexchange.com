part of 'mock_backend.dart';

extension on MockBackend {
  void _registerAccount() {
    _on('GET', '/account/profile', (c) {
      final u = c.user;
      return MockResponse(200, {'name': u.name ?? '', 'email': u.email, 'mobile': u.mobile, 'panLast4': (u.kyc['pan'] as Map?)?['last4'], 'createdAt': u.createdAt});
    });

    _on('GET', '/account/sessions', (c) => MockResponse(200, c.user.sessions));
    _on('DELETE', '/account/sessions/:id', (c) {
      c.user.sessions.removeWhere((s) => s['id'] == c.p('id') && s['current'] != true);
      return MockResponse.noContent;
    });

    _on('GET', '/account/security-events', (c) {
      c.user;
      final t = now();
      return MockResponse(200, [
        {'id': 'ev1', 'type': 'new_device', 'description': 'New login from the NS Exchange app', 'ip': '49.36.xx.xx', 'location': 'Mumbai, IN', 'ts': t.toIso8601String()},
        {'id': 'ev2', 'type': 'login', 'description': 'Login from Chrome on Windows', 'ip': '106.51.xx.xx', 'location': 'Bengaluru, IN', 'ts': t.subtract(const Duration(days: 2)).toIso8601String()},
        {'id': 'ev3', 'type': '2fa_enabled', 'description': 'Authenticator app 2FA enabled', 'ip': '49.36.xx.xx', 'location': 'Mumbai, IN', 'ts': t.subtract(const Duration(days: 39)).toIso8601String()},
      ]);
    });

    _on('POST', '/account/password', (c) {
      final u = c.user;
      if (c.body['currentPassword'] != u.password) throw const MockError(400, 'invalid_password', 'Current password is incorrect.', fieldErrors: {'currentPassword': 'Current password is incorrect.'});
      if (c.body['totp'] != MockBackend.demoTotp) throw const MockError(400, 'invalid_totp', 'Incorrect authenticator code.', fieldErrors: {'totp': 'Incorrect authenticator code.'});
      u.password = '${c.body['newPassword']}';
      return MockResponse.noContent;
    });

    // API keys are web-only; the app lists them read-only so users can see what exists.
    _on('GET', '/account/api-keys', (c) {
      c.user;
      return MockResponse(200, [
        {'id': 'key_1', 'label': 'Trading bot', 'keyPrefix': 'nsx_live_8f2a', 'permissions': ['read', 'trade'], 'ipAllowlist': ['203.0.113.10'], 'createdAt': now().subtract(const Duration(days: 25)).toIso8601String(), 'lastUsedAt': now().subtract(const Duration(hours: 1)).toIso8601String()},
      ]);
    });

    _on('GET', '/account/notifications', (c) => MockResponse(200, c.user.notificationSettings));
    _on('PUT', '/account/notifications', (c) {
      final u = c.user..notificationSettings = Map.of(c.body);
      return MockResponse(200, u.notificationSettings);
    });

    _on('POST', '/account/closure', (c) {
      c.user;
      if (!_db.reauthTokens.contains(c.body['reauthToken'])) throw const MockError(403, 'reauth_required', 'Please confirm with 2FA.');
      return const MockResponse(202);
    });

    _on('GET', '/account/bank-accounts', (c) {
      final b = c.user.kyc['bank'];
      return MockResponse(200, b == null ? const [] : [b]);
    });

    _on('GET', '/account/upi-ids', (c) => MockResponse(200, [for (final x in c.user.upiIds) Map.of(x)..remove('vpa')]));

    _on('POST', '/account/upi-ids', (c) {
      final u = c.user;
      requireKyc(u);
      final vpa = '${c.body['vpa'] ?? ''}'.trim().toLowerCase();
      MockError fe(String m, String code, [int status = 400]) => MockError(status, code, m, fieldErrors: {'vpa': m});
      if (!RegExp(r'^[a-z0-9._-]{2,256}@[a-z]{2,64}$').hasMatch(vpa)) throw fe('Enter a valid UPI ID, like name@bank.', 'invalid_vpa');
      if (u.upiIds.any((x) => x['vpa'] == vpa)) throw fe('You have already added this UPI ID.', 'duplicate', 409);
      if (u.upiIds.length >= 3) throw const MockError(400, 'limit', 'You can add up to 3 UPI IDs.');
      // Mock name check: any VPA containing "other" belongs to someone else.
      if (vpa.contains('other')) {
        throw const MockError(400, 'name_mismatch', 'This UPI ID is registered to a different name. You can add only UPI IDs in your own KYC name.', fieldErrors: {'vpa': 'Registered to a different name.'});
      }
      final x = {'id': newId('upi'), 'vpa': vpa, 'vpaMasked': maskVpa(vpa), 'holderName': (u.kyc['pan'] as Map?)?['nameOnPan'] ?? u.name ?? '', 'verified': true};
      u.upiIds.add(x);
      return MockResponse(201, Map.of(x)..remove('vpa'));
    });

    _on('GET', '/notifications', (c) => page(c.user.notificationsFeed));
    _on('POST', '/notifications/read', (c) {
      for (final n in c.user.notificationsFeed) {
        n['read'] = true;
      }
      return MockResponse.noContent;
    });
  }
}
