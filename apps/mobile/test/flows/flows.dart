import 'package:clock/clock.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:ns_exchange/api/generated/models.g.dart';
import 'package:ns_exchange/api/mock/mock_backend.dart';
import 'package:ns_exchange/core/format.dart';
import 'package:ns_exchange/state/providers.dart';

import 'harness.dart';

/// Smoke flows over the whole app. Each takes a fresh [WidgetTester].
final flows = <String, Future<void> Function(WidgetTester)>{
  'waitlist sign-up on the Coming soon page': waitlist,
  'countdown switches to the app at zero': countdownSwitch,
  'sign-up, 2FA setup and full KYC': signupTwoFaKyc,
  'spot limit buy and market sell with TDS': spotOrder,
  'swap INR to USDT': swap,
  'sell to bank with re-auth and receipt': sellToBank,
  'P2P buy released by the merchant, P2P sell I release': p2pBuyAndRelease,
  'P2P dispute with a reason and description': p2pDispute,
  'crypto withdrawal with Travel Rule, OTP and 2FA': cryptoWithdrawal,
};

Future<void> waitlist(WidgetTester t) async {
  final app = await App.launch(t, comingSoon: true, launchAt: clock.now().add(const Duration(days: 30)));
  expect(app.location, '/coming-soon');
  await app.seesSoon(en.waitlistTitle);
  await app.tap(en.joinWaitlist);
  await app.seesSoon(en.errEmail); // validation before any request
  await app.enter(en.fieldName, 'Asha Verma');
  await app.enter(en.fieldEmail, 'asha@example.com');
  await app.check(en.waitlistConsent);
  await app.tap(en.joinWaitlist);
  await app.seesSoon(en.waitlistSuccessTitle);
  // Private pages stay behind the gate.
  await app.open('/wallet');
  expect(app.location, '/coming-soon');
  await app.close();
}

Future<void> countdownSwitch(WidgetTester t) async {
  final app = await App.launch(t, comingSoon: true, launchAt: clock.now().add(const Duration(seconds: 5)));
  expect(app.location, '/coming-soon');
  await app.settle(const Duration(seconds: 7));
  expect(app.location, '/home');
  await app.close();
}

Future<void> signupTwoFaKyc(WidgetTester t) async {
  final app = await App.launch(t);
  await app.open('/signup');
  await app.enter(en.emailOrMobile, 'priya@example.com');
  await app.enter(en.password, 'Strong#Pass12');
  await app.enter(en.confirmPassword, 'Strong#Pass12');
  await app.check(en.acceptTerms);
  await app.check(en.acceptRisk);
  await app.tap(en.signup);
  await app.codeStep(MockBackend.demoOtp);
  // 2FA is mandatory before anything else.
  expect(app.location, '/auth/2fa-setup');
  await app.codeStep(MockBackend.demoTotp);
  await app.seesSoon(en.backupCodesSaved);
  await app.check(en.backupCodesSaved);
  await app.tap(en.continueLabel);
  expect(app.location, '/home');

  await app.open('/kyc');
  // PAN
  await app.enter(en.panNumber, 'ABCDE1234F');
  await app.enter(en.nameAsOnPan, 'Priya Nair');
  await app.tap(en.dob);
  final dob = find.byType(TextField).hitTestable().last;
  await t.enterText(dob, '15/08/1995');
  await app.tap('OK');
  await app.tap(en.verifyPan);
  // Second ID through DigiLocker
  await app.tap(en.continueDigilocker);
  // Liveness
  await app.tap(en.takeSelfie);
  // Location
  await app.tap(en.allowLocation);
  // Profile
  await app.tap(en.occupation);
  await app.tap(en.occSalaried);
  await app.tap(en.incomeRange);
  await app.tap(en.inc5l10l);
  await app.tap(en.continueLabel);
  // Bank: a mismatched name first, then the right account.
  await app.enter(en.accountNumber, '123456780000');
  await app.enter(en.confirmAccountNumber, '123456780000');
  await app.enter(en.ifsc, 'HDFC0001234');
  await app.tap(en.verifyBank);
  await app.seesSoon('RAHUL SHARMA');
  await app.enter(en.accountNumber, '123456781234');
  await app.enter(en.confirmAccountNumber, '123456781234');
  await app.tap(en.verifyBank);
  // Review
  await app.check(en.kycDeclaration);
  await app.tap(en.kycSubmit);
  await app.seesSoon(en.kycPendingTitle);
  await app.tapKey('mock-kyc-approved');
  await app.seesSoon(en.kycApprovedTitle);
  await app.close();
}

Future<void> spotOrder(WidgetTester t) async {
  final app = await App.launch(t);
  await app.login();
  await app.open('/trade/BTC-INR');
  // Limit buy: the price is prefilled from the last trade.
  await app.enter(en.quantity('BTC'), '0.001');
  await app.tap(en.buyAsset('BTC'));
  await app.seesSoon(en.confirmOrderTitle);
  await app.seesSoon(en.gstOnFee);
  app.doesNotSee(en.tdsEstimated); // TDS only applies to sells
  await app.tap(en.buyAsset('BTC'));
  expect(app.showing(en.orderPlaced) || app.showing(en.orderFilled), isTrue);
  // Market sell shows 1% TDS before confirming.
  await app.tap(en.sell);
  await app.tap(en.market);
  await app.enter(en.quantity('BTC'), '0.001');
  await app.tap(en.sellAsset('BTC'));
  await app.seesSoon(en.tdsEstimated);
  await app.tap(en.sellAsset('BTC'));
  await app.seesSoon(en.orderFilled);
  await app.close();
}

Future<void> swap(WidgetTester t) async {
  final app = await App.launch(t);
  await app.login();
  await app.open('/swap?from=INR&to=USDT');
  await t.enterText(find.byType(TextField).first, '5000');
  await app.settle(); // quotes itself after a short pause in typing
  await app.seesSoon(en.confirmSwap);
  await app.tap(en.confirmSwap);
  await app.seesSoon(en.swapDone);
  await app.tap(en.done);
  await app.close();
}

Future<void> sellToBank(WidgetTester t) async {
  final app = await App.launch(t);
  await app.login();
  await app.open('/sell?asset=USDT');
  await app.enter(en.amount, '50');
  await app.tap(en.getQuote);
  await app.seesSoon(en.netPayout);
  await app.seesSoon(en.tds);
  await app.tap(en.sellNow);
  await app.reauth();
  expect(app.location, startsWith('/sell/'));
  await app.close();
}

Future<P2pOffer> _offer(App app, P2pSide side) async {
  final offers = await app.wait(app.container.read(apiProvider).getP2pOffers(side: side));
  return offers.firstWhere((o) => o.merchant.online && o.paymentMethods.contains(P2pPaymentMethod.upi));
}

Future<void> _startP2p(App app, P2pOffer o) async {
  await app.open('/p2p/offers/${o.id}');
  await app.enter(en.amountInr, (double.parse(o.minInr) + 500).toStringAsFixed(0));
  await app.settle();
  await app.tap(en.createOrder);
  expect(app.location, startsWith('/p2p/orders/'));
}

Future<void> p2pBuyAndRelease(WidgetTester t) async {
  final app = await App.launch(t);
  await app.login();
  await app.open('/p2p');
  await app.seesSoon(en.p2pTitle);

  // Buy: I pay the merchant, the merchant releases USDT from escrow.
  await _startP2p(app, await _offer(app, P2pSide.buy));
  await app.seesSoon(en.p2pPending);
  await app.seesSoon(en.payTo);
  await app.tap(en.iHavePaid);
  await app.tap(en.confirm);
  await app.seesSoon(en.p2pPaid);
  await app.settle(const Duration(seconds: 5)); // simulated merchant + 3 s polling
  await app.seesSoon(en.p2pReleased);

  // Sell: my USDT goes to escrow, the merchant pays, I release after re-auth.
  await _startP2p(app, await _offer(app, P2pSide.sell));
  await app.settle(const Duration(seconds: 5));
  await app.seesSoon(en.p2pPaid);
  await app.tap(en.releaseUsdt);
  await app.check(en.releaseCheck);
  await app.tap(en.confirm);
  await app.reauth();
  await app.settle(const Duration(seconds: 4));
  await app.seesSoon(en.p2pReleased);
  await app.close();
}

Future<void> p2pDispute(WidgetTester t) async {
  // A slow merchant, so the order stays "paid" long enough to dispute.
  final app = await App.launch(t, simDelay: const Duration(minutes: 10));
  await app.login();
  await _startP2p(app, await _offer(app, P2pSide.buy));
  await app.tap(en.iHavePaid);
  await app.tap(en.confirm);
  await app.seesSoon(en.p2pPaid);
  await app.tap(en.openDispute);
  await app.tap(en.openDispute); // too-short description is rejected
  await app.seesSoon(en.errDescription);
  await app.enter(en.describeProblem, 'Paid by UPI 20 minutes ago, USDT not released.');
  await app.tap(en.openDispute);
  await app.seesSoon(en.p2pDisputed);
  await app.seesSoon(en.addEvidence);
  await app.close();
}

Future<void> cryptoWithdrawal(WidgetTester t) async {
  final app = await App.launch(t);
  await app.login();
  await app.open('/wallet/BTC/withdraw');
  await app.enter(en.address, 'not-an-address');
  await app.enter(en.amount, '0.001');
  await app.tap(en.next);
  expect(find.text(en.travelRuleTitle).hitTestable(), findsNothing); // bad address stops step 1
  await app.enter(en.address, 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh');
  await app.tap(en.next);
  // Travel Rule: sending to another exchange needs the VASP and beneficiary.
  await app.seesSoon(en.travelRuleTitle);
  await app.tap(en.next);
  await app.seesSoon(en.errRequired);
  final vasp = (await app.wait(app.container.read(apiProvider).getTravelRuleVasps())).first;
  await app.tap(en.exchangeName);
  await app.tap('${vasp.name} · ${vasp.country}');
  await app.enter(en.beneficiaryName, 'Priya Nair');
  await app.tap(en.next);
  // Review: e-mail OTP + authenticator code.
  await app.seesSoon(en.reviewWithdrawal);
  await app.seesSoon(Fmt.shortAddress('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh').substring(0, 6));
  await app.tap(en.sendCode);
  await app.enter(en.emailSmsCode, MockBackend.demoOtp);
  await t.enterText(app.field(en.totpTitle), MockBackend.demoTotp);
  await app.settle();
  await app.tap(en.withdraw);
  await app.seesSoon(en.withdrawalSubmitted);
  await app.close();
}
