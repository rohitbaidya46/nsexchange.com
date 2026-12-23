part of 'mock_backend.dart';

extension on MockBackend {
  String _sentTo(MockUser u) => u.email != null ? _maskEmail(u.email!) : _maskPhone(u.mobile ?? '');

  String _maskEmail(String e) {
    final i = e.indexOf('@');
    final user = e.substring(0, i);
    final vis = user.substring(0, math.min(2, user.length));
    return '$vis${'•' * math.max(1, user.length - vis.length)}${e.substring(i)}';
  }

  String _maskPhone(String p) {
    final d = p.replaceAll(RegExp(r'\D'), '');
    final local = d.length > 10 ? d.substring(d.length - 10) : d;
    return '+91 ${'•' * math.max(0, local.length - 4)}${local.substring(math.max(0, local.length - 4))}';
  }

  MockUser? _findUser(String identifier) {
    final idf = identifier.trim().toLowerCase();
    final digits = idf.replaceAll(RegExp(r'\D'), '');
    return _db.users.where((u) {
      if (u.email == idf) return true;
      final m = u.mobile?.replaceAll(RegExp(r'\D'), '');
      return m != null && digits.length >= 10 && RegExp(r'^\+?\d').hasMatch(idf) && m.endsWith(digits.substring(digits.length - 10));
    }).firstOrNull;
  }

  _Challenge _challenge(String userId, String next, [String? then]) {
    final c = _Challenge(newId('chl'), userId, next, then);
    _db.challenges.add(c);
    return c;
  }

  MockResponse _done(MockUser u, {bool newDevice = false}) =>
      MockResponse(200, {'step': 'done', 'user': u.toPublic(), 'newDevice': newDevice, 'tokens': issueTokens(u)});

  void _registerAuth() {
    _on('GET', '/time', (c) => MockResponse(200, {'now': nowIso()}));

    _on('GET', '/config', (c) => MockResponse(200, {
          'comingSoon': comingSoon,
          'launchAt': launchAt.toUtc().toIso8601String(),
          'features': {'spot': true, 'swap': true, 'sell': true, 'p2p': true, 'otc': true},
          'otcMinInr': '2500000',
          'swapQuoteTtlSec': 12,
          'minAppVersion': {'ios': '1.0.0', 'android': '1.0.0'},
        }));

    _on('POST', '/waitlist', (c) {
      final t = now();
      _db.waitlistHits.removeWhere((h) => t.difference(h) > const Duration(minutes: 1));
      if (_db.waitlistHits.length >= 10) throw const MockError(429, 'rate_limited', 'Too many requests', retryAfterSec: 60);
      _db.waitlistHits.add(t);
      final b = c.body;
      final name = '${b['name'] ?? ''}'.trim();
      final email = '${b['email'] ?? ''}'.trim().toLowerCase();
      final mobile = b['mobile'] as String?;
      final fe = <String, String>{
        if (name.length < 2 || name.length > 80) 'name': 'Invalid value',
        if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) 'email': 'Invalid value',
        if (mobile != null && !RegExp(r'^\+91[6-9]\d{9}$').hasMatch(mobile)) 'mobile': 'Invalid value',
        if (b['consent'] != true) 'consent': 'Invalid value',
      };
      if (fe.isNotEmpty) throw MockError(422, 'validation_failed', 'Invalid input', fieldErrors: fe);
      if (_db.waitlist.contains(email) || email.startsWith('taken@')) throw const MockError(409, 'already_joined', 'This email is already on the waitlist.');
      if (email.endsWith('@fail.test')) throw const MockError(500, 'server_error', 'Internal error');
      _db.waitlist.add(email);
      final code = newId('ref').substring(4).toUpperCase();
      return MockResponse(201, {'ok': true, 'position': 4821 + _db.waitlist.length, 'referralCode': email.endsWith('@noref.test') ? null : code});
    });

    _on('GET', '/me', (c) => MockResponse(200, c.user.toPublic()));

    _on('POST', '/auth/signup', (c) {
      final b = c.body;
      final idf = '${b['identifier'] ?? ''}'.trim();
      if (idf.isEmpty || '${b['password'] ?? ''}'.isEmpty || b['acceptTerms'] != true || b['acceptRisk'] != true) {
        throw const MockError(422, 'validation_failed', 'Missing fields');
      }
      if (_findUser(idf) != null) throw const MockError(409, 'account_exists', 'An account with this email or mobile already exists. Log in instead.');
      final u = _Db.newUser(this, idf.contains('@') ? idf : '+91${idf.replaceAll(RegExp(r'\D'), '').substring(math.max(0, idf.replaceAll(RegExp(r'\D'), '').length - 10))}', '${b['password']}');
      _db.users.add(u);
      return MockResponse(200, {'step': 'otp', 'challengeId': _challenge(u.id, 'otp').id, 'otpSentTo': _sentTo(u)});
    });

    _on('POST', '/auth/login', (c) {
      final u = _findUser('${c.body['identifier'] ?? ''}');
      if (u == null || u.password != c.body['password']) throw const MockError(401, 'invalid_credentials', 'Incorrect email/mobile or password.');
      // Mock: every login is treated as a new device, so an OTP is always required first.
      final ch = _challenge(u.id, 'otp', u.twoFactorEnabled ? 'totp' : null);
      return MockResponse(200, {'step': 'otp', 'challengeId': ch.id, 'otpSentTo': _sentTo(u), 'newDevice': true});
    });

    _on('POST', '/auth/otp/verify', (c) {
      final ch = _db.challenges.where((x) => x.id == c.body['challengeId'] && x.next == 'otp').firstOrNull;
      if (ch == null) throw const MockError(410, 'challenge_expired', 'This code has expired. Start again.');
      if (c.body['code'] != MockBackend.demoOtp) throw const MockError(400, 'invalid_otp', 'Incorrect code. Check the code and try again.');
      final u = _db.users.firstWhere((x) => x.id == ch.userId);
      if (ch.then == 'totp') {
        ch.next = 'totp';
        return MockResponse(200, {'step': 'totp', 'challengeId': ch.id, 'newDevice': true});
      }
      _db.challenges.remove(ch);
      return _done(u, newDevice: true);
    });

    _on('POST', '/auth/otp/resend', (c) {
      final ch = _db.challenges.where((x) => x.id == c.body['challengeId']).firstOrNull;
      if (ch == null) throw const MockError(410, 'challenge_expired', 'Start again.');
      return MockResponse(200, {'sentTo': _sentTo(_db.users.firstWhere((x) => x.id == ch.userId)), 'expiresInSec': 300});
    });

    _on('POST', '/auth/otp/send', (c) => MockResponse(200, {'sentTo': _sentTo(c.user), 'expiresInSec': 300}));

    _on('POST', '/auth/totp/verify', (c) {
      final ch = _db.challenges.where((x) => x.id == c.body['challengeId'] && x.next == 'totp').firstOrNull;
      if (ch == null) throw const MockError(410, 'challenge_expired', 'Start again.');
      if (c.body['code'] != MockBackend.demoTotp) throw const MockError(400, 'invalid_totp', 'Incorrect authenticator code.');
      _db.challenges.remove(ch);
      return _done(_db.users.firstWhere((x) => x.id == ch.userId), newDevice: true);
    });

    _on('POST', '/auth/oauth/:provider/start', (c) =>
        MockResponse(200, {'redirectUrl': 'nsexchange://auth/callback/${c.p('provider')}?code=mock_code&state=mock_state'}));

    // Google / Apple sign-in lands on the demo account, which then needs its authenticator code.
    _on('POST', '/auth/oauth/:provider/callback', (c) {
      final u = _db.users.firstWhere((x) => x.id == 'usr_demo');
      return MockResponse(200, {'step': 'totp', 'challengeId': _challenge(u.id, 'totp').id});
    });

    _on('POST', '/auth/beta', (c) {
      if ('${c.body['inviteCode'] ?? ''}'.trim().toUpperCase() != MockBackend.betaInvite) {
        throw const MockError(403, 'invalid_invite', 'This invite code is not valid for this email.');
      }
      final email = '${c.body['email'] ?? ''}'.trim().toLowerCase();
      var u = _findUser(email);
      if (u == null) {
        u = _Db.newUser(this, email, 'beta');
        _db.users.add(u);
      }
      u.betaAccess = true;
      final ch = _challenge(u.id, 'otp', u.twoFactorEnabled ? 'totp' : null);
      return MockResponse(200, {'step': 'otp', 'challengeId': ch.id, 'otpSentTo': _sentTo(u)});
    });

    _on('POST', '/auth/token/refresh', (c) {
      final userId = _db.refreshTokens.remove('${c.body['refreshToken'] ?? ''}');
      if (userId == null) throw const MockError(401, 'invalid_refresh_token', 'Your session has ended. Log in again.');
      return MockResponse(200, issueTokens(_db.users.firstWhere((u) => u.id == userId)));
    });

    _on('POST', '/auth/logout', (c) {
      _db.accessTokens.remove(c.req.token);
      return MockResponse.noContent;
    });

    _on('POST', '/auth/2fa/setup', (c) {
      final u = c.user;
      const secret = 'JBSWY3DPEHPK3PXP';
      _db.pendingTotp[u.id] = secret;
      final label = Uri.encodeComponent('NS Exchange:${u.email ?? u.mobile}');
      return MockResponse(200, {'secret': secret, 'otpauthUrl': 'otpauth://totp/$label?secret=$secret&issuer=NS%20Exchange&digits=6&period=30'});
    });

    _on('POST', '/auth/2fa/enable', (c) {
      final u = c.user;
      if (c.body['code'] != MockBackend.demoTotp) throw const MockError(400, 'invalid_totp', 'That code is incorrect or expired. Try the current code.');
      u.twoFactorEnabled = true;
      String part() => newId('x').substring(2, 7).toUpperCase();
      return MockResponse(200, {'backupCodes': [for (var i = 0; i < 8; i++) '${part()}-${part()}']});
    });

    _on('POST', '/auth/reauth', (c) {
      final u = c.user;
      if (c.body['totp'] != MockBackend.demoTotp) throw const MockError(400, 'invalid_totp', 'Incorrect authenticator code.');
      if (c.body['password'] != null && c.body['password'] != u.password) throw const MockError(400, 'invalid_password', 'Incorrect password.');
      final token = newId('reauth');
      _db.reauthTokens.add(token);
      return MockResponse(200, {'reauthToken': token, 'expiresAt': now().add(const Duration(minutes: 5)).toIso8601String()});
    });

    _on('POST', '/devices', (c) {
      c.user;
      return MockResponse.noContent;
    });
  }
}
