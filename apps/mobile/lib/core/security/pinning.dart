import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:dio/dio.dart';
import 'package:dio/io.dart';

/// Certificate pinning on the server's public key (SPKI), so a pin survives certificate
/// renewals that keep the same key. Ship at least two pins (current key + backup key)
/// so a key rotation never locks users out.
///
/// The system trust store still has to accept the certificate: pinning is an extra check,
/// not a replacement.
HttpClientAdapter pinnedAdapter(List<String> pins) {
  final allowed = pins.toSet();
  return IOHttpClientAdapter(
    createHttpClient: () => HttpClient()..connectionTimeout = const Duration(seconds: 15),
    validateCertificate: (cert, host, port) {
      if (allowed.isEmpty) return true;
      if (cert == null) return false;
      final spki = spkiSha256(cert.der);
      return spki != null && allowed.contains(spki);
    },
  );
}

/// Base64 SHA-256 of the DER-encoded SubjectPublicKeyInfo inside an X.509 certificate,
/// in the same format as `openssl x509 -pubkey | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64`.
String? spkiSha256(Uint8List certDer) {
  try {
    final cert = _Der(certDer).readTlv(0); // Certificate ::= SEQUENCE
    final tbs = _Der(certDer).readTlv(cert.contentStart); // tbsCertificate ::= SEQUENCE
    var pos = tbs.contentStart;
    final r = _Der(certDer);
    var t = r.readTlv(pos);
    if (t.tag == 0xA0) {
      pos = t.end; // [0] version
      t = r.readTlv(pos);
    }
    // serialNumber, signature, issuer, validity, subject
    for (var i = 0; i < 5; i++) {
      t = r.readTlv(pos);
      pos = t.end;
    }
    final spki = r.readTlv(pos);
    if (spki.tag != 0x30) return null;
    return base64.encode(sha256.convert(certDer.sublist(spki.start, spki.end)).bytes);
  } catch (_) {
    return null;
  }
}

class _Tlv {
  const _Tlv(this.tag, this.start, this.contentStart, this.end);
  final int tag;
  final int start;
  final int contentStart;
  final int end;
}

class _Der {
  const _Der(this.b);
  final Uint8List b;

  _Tlv readTlv(int pos) {
    final tag = b[pos];
    var p = pos + 1;
    var len = b[p++];
    if (len & 0x80 != 0) {
      final n = len & 0x7f;
      if (n == 0 || n > 4) throw const FormatException('Unsupported DER length');
      len = 0;
      for (var i = 0; i < n; i++) {
        len = (len << 8) | b[p++];
      }
    }
    if (p + len > b.length) throw const FormatException('Truncated DER');
    return _Tlv(tag, pos, p, p + len);
  }
}
