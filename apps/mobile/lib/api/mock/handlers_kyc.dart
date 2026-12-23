part of 'mock_backend.dart';

extension on MockBackend {
  void _registerKyc() {
    Map<String, dynamic> steps(MockUser u) => u.kyc['steps'] as Map<String, dynamic>;

    _on('GET', '/kyc', (c) => MockResponse(200, c.user.kyc));

    _on('POST', '/kyc/pan', (c) {
      final u = c.user;
      final pan = '${c.body['pan'] ?? ''}'.toUpperCase();
      if (!RegExp(r'^[A-Z]{5}[0-9]{4}[A-Z]$').hasMatch(pan)) {
        throw const MockError(422, 'invalid_pan', 'PAN format is invalid.', fieldErrors: {'pan': 'PAN format is invalid.'});
      }
      final nameOnPan = '${c.body['name'] ?? ''}'.trim().toUpperCase();
      u.kyc['pan'] = {'last4': pan.substring(6), 'nameOnPan': nameOnPan};
      steps(u)['pan'] = true;
      u.kyc['status'] = 'in_progress';
      u.name ??= '${c.body['name']}'.trim();
      return MockResponse(200, {'valid': true, 'nameOnPan': nameOnPan, 'nameMatch': true});
    });

    _on('POST', '/kyc/digilocker/start', (c) {
      c.user;
      return const MockResponse(200, {'redirectUrl': 'nsexchange://kyc/digilocker?code=mock_code'});
    });

    _on('POST', '/kyc/digilocker/complete', (c) {
      final u = c.user;
      u.kyc['secondId'] = {'type': 'aadhaar_digilocker', 'last4': '9012'};
      steps(u)['secondId'] = true;
      return MockResponse(200, u.kyc);
    });

    _on('POST', '/kyc/uploads', (c) {
      c.user;
      final f = c.form?.files.firstOrNull;
      if (f == null) throw const MockError(400, 'file_required', 'Choose a file.');
      if (f.length > 5 * 1024 * 1024) throw const MockError(413, 'file_too_large', 'Files must be 5 MB or smaller.');
      return MockResponse(200, {'fileId': newId('file')});
    });

    _on('POST', '/kyc/second-id', (c) {
      final u = c.user;
      final number = '${c.body['number'] ?? ''}'.replaceAll(RegExp(r'\s'), '');
      if (number.length < 6) throw const MockError(422, 'invalid_id', 'Check the ID number.', fieldErrors: {'number': 'Check the ID number.'});
      u.kyc['secondId'] = {'type': c.body['type'], 'last4': number.substring(number.length - 4)};
      steps(u)['secondId'] = true;
      return MockResponse(200, u.kyc);
    });

    _on('POST', '/kyc/liveness/session', (c) {
      c.user;
      return MockResponse(200, {'sessionId': newId('lv'), 'vendorToken': 'mock-vendor-token'});
    });

    _on('POST', '/kyc/liveness/result', (c) async {
      final u = c.user;
      if (latency > Duration.zero) await Future<void>.delayed(const Duration(milliseconds: 900));
      steps(u)['selfie'] = true;
      return const MockResponse(200, {'passed': true, 'score': 0.97, 'reason': null});
    });

    _on('POST', '/kyc/location', (c) {
      final u = c.user;
      steps(u)['location'] = true;
      return MockResponse(200, {'ip': '49.36.xx.xx', 'city': c.body['latitude'] == null ? null : 'Mumbai', 'country': 'IN'});
    });

    _on('POST', '/kyc/profile', (c) {
      final u = c.user;
      if (c.body['occupation'] == null || c.body['incomeRange'] == null) {
        throw const MockError(422, 'validation_failed', 'Select occupation and income range.');
      }
      steps(u)['profile'] = true;
      return MockResponse(200, u.kyc);
    });

    MockResponse pennyDrop(_Ctx c, {required bool forKyc}) {
      final u = c.user;
      final acct = '${c.body['accountNumber'] ?? ''}';
      final ifsc = '${c.body['ifsc'] ?? ''}'.toUpperCase();
      if (!RegExp(r'^\d{9,18}$').hasMatch(acct) || !RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$').hasMatch(ifsc)) {
        throw const MockError(422, 'invalid_bank', 'Check the account number and IFSC.');
      }
      final pan = u.kyc['pan'] as Map<String, dynamic>?;
      final nameOnPan = '${pan?['nameOnPan'] ?? (u.name ?? '').toUpperCase()}';
      // Account numbers ending in 0000 simulate a name mismatch.
      final mismatch = acct.endsWith('0000');
      final nameAtBank = mismatch ? 'RAHUL SHARMA' : nameOnPan;
      final account = {
        'id': newId('bank'),
        'bankName': ifsc.startsWith('HDFC') ? 'HDFC Bank' : ifsc.startsWith('ICIC') ? 'ICICI Bank' : ifsc.startsWith('SBIN') ? 'State Bank of India' : 'Your bank',
        'accountLast4': acct.substring(acct.length - 4),
        'ifsc': ifsc,
        'holderName': nameAtBank,
        'verified': !mismatch,
      };
      if (!mismatch && (forKyc || u.kyc['bank'] == null)) {
        u.kyc['bank'] = account;
        steps(u)['bank'] = true;
      }
      return MockResponse(200, {'account': account, 'nameAtBank': nameAtBank, 'nameOnPan': nameOnPan, 'matchScore': mismatch ? 22 : 100, 'matched': !mismatch});
    }

    _on('POST', '/kyc/bank/penny-drop', (c) => pennyDrop(c, forKyc: true));
    _on('POST', '/account/bank-accounts', (c) => pennyDrop(c, forKyc: false));

    _on('POST', '/kyc/submit', (c) {
      final u = c.user;
      if (steps(u).values.any((v) => v != true)) throw const MockError(422, 'incomplete', 'Complete all steps first.');
      u.kyc['status'] = 'pending';
      u.kyc['submittedAt'] = nowIso();
      return MockResponse(200, u.kyc);
    });

    // Dev helper (mock only): approve / reject / re-KYC from the pending screen.
    _on('POST', '/_mock/kyc/:status', (c) {
      final u = c.user;
      final st = c.p('status');
      u.kyc['status'] = st;
      if (st == 'rejected') u.kyc['rejectionReason'] = 'The selfie did not match the photo on your ID. Please retake it in good lighting.';
      if (st == 're_kyc_due') u.kyc['reKycDueAt'] = now().add(const Duration(days: 14)).toIso8601String();
      if (st == 'approved') notify(u, 'kyc_update', 'KYC approved', 'Your account is verified. You can now deposit and trade.', link: '/wallet');
      return MockResponse(200, u.kyc);
    });
  }
}
