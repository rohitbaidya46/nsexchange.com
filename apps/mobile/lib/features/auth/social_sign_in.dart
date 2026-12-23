import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

import '../../api/generated/api.g.dart';
import '../../api/generated/models.g.dart';
import '../../config/env.dart';

/// Thrown when the user closes the Google / Apple sheet; not an error to show.
class SignInCancelled implements Exception {}

/// Native Google / Apple sign-in. The ID token goes to /auth/oauth/{provider}/callback,
/// which verifies it and returns the usual challenge (2FA is still required).
class SocialSignIn {
  SocialSignIn(this.env, this.api);
  final AppEnv env;
  final NsApi api;
  bool _googleReady = false;

  bool get googleAvailable => env.useMocks || env.googleServerClientId.isNotEmpty;
  bool get appleAvailable => env.useMocks || Platform.isIOS;

  Future<AuthChallenge> google() async {
    if (env.useMocks) return api.postAuthOauthByProviderCallback('google', body: {'idToken': 'mock'});
    if (!_googleReady) {
      await GoogleSignIn.instance.initialize(serverClientId: env.googleServerClientId);
      _googleReady = true;
    }
    final GoogleSignInAccount account;
    try {
      account = await GoogleSignIn.instance.authenticate();
    } on GoogleSignInException catch (e) {
      if (e.code == GoogleSignInExceptionCode.canceled) throw SignInCancelled();
      rethrow;
    }
    final idToken = account.authentication.idToken;
    if (idToken == null) throw SignInCancelled();
    return api.postAuthOauthByProviderCallback('google', body: {'idToken': idToken});
  }

  Future<AuthChallenge> apple() async {
    if (env.useMocks) return api.postAuthOauthByProviderCallback('apple', body: {'idToken': 'mock'});
    // The raw nonce goes to the server; Apple embeds its SHA-256 in the token.
    final rnd = Random.secure();
    final nonce = base64Url.encode(List.generate(32, (_) => rnd.nextInt(256)));
    try {
      final cred = await SignInWithApple.getAppleIDCredential(
        scopes: [AppleIDAuthorizationScopes.email, AppleIDAuthorizationScopes.fullName],
        nonce: sha256.convert(utf8.encode(nonce)).toString(),
      );
      return await api.postAuthOauthByProviderCallback('apple', body: {
        'idToken': cred.identityToken,
        'authorizationCode': cred.authorizationCode,
        'nonce': nonce,
        if (cred.givenName != null) 'name': [cred.givenName, cred.familyName].whereType<String>().join(' '),
      });
    } on SignInWithAppleAuthorizationException catch (e) {
      if (e.code == AuthorizationErrorCode.canceled) throw SignInCancelled();
      rethrow;
    }
  }
}
