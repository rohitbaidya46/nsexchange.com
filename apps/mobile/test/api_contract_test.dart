import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ns_exchange/api/api_error.dart';
import 'package:ns_exchange/api/generated/api.g.dart';
import 'package:ns_exchange/api/generated/models.g.dart';
import 'package:ns_exchange/api/http.dart';
import 'package:ns_exchange/api/mock/mock_backend.dart';
import 'package:ns_exchange/api/token_store.dart';
import 'package:ns_exchange/config/env.dart';

/// Drives the generated client against the in-app mock backend. Every response is parsed
/// by the generated models, so a mock that drifts from openapi.yaml fails here.
void main() {
  late NsApi api;
  late MemoryTokenStore tokens;
  late MockBackend backend;

  setUp(() {
    backend = MockBackend(latency: Duration.zero, simDelay: Duration.zero);
    tokens = MemoryTokenStore();
    final dio = buildDio(
      env: AppEnv.forFlavor(Flavor.dev).copyWith(useMocks: true),
      tokens: tokens,
      locale: () => 'en',
      onSessionExpired: () {},
      mock: backend,
    );
    api = NsApi(dio);
  });

  Future<void> login() async {
    final c1 = await api.postAuthLogin(body: const LoginRequest(identifier: MockBackend.demoEmail, password: MockBackend.demoPassword));
    expect(c1.step, AuthStep.otp);
    final c2 = await api.postAuthOtpVerify(body: VerifyOtpRequest(challengeId: c1.challengeId!, code: MockBackend.demoOtp));
    expect(c2.step, AuthStep.totp);
    final c3 = await api.postAuthTotpVerify(body: VerifyTotpRequest(challengeId: c2.challengeId!, code: MockBackend.demoTotp));
    expect(c3.step, AuthStep.done);
    expect(c3.user!.kycStatus, KycStatus.approved);
    await tokens.write(c3.tokens!);
  }

  Future<String> reauth(String purpose) async =>
      (await api.postAuthReauth(body: ReauthRequest(totp: MockBackend.demoTotp, purpose: purpose))).reauthToken;

  test('public endpoints parse', () async {
    await api.getTime();
    final cfg = await api.getConfig();
    expect(cfg.features.p2p, isTrue);
    expect(await api.getAssets(), isNotEmpty);
    final pairs = await api.getPairs();
    expect(pairs.map((p) => p.symbol), contains('BTC-INR'));
    final tickers = await api.getTickers();
    expect(tickers.first.sparkline, hasLength(24));
    final book = await api.getOrderbookBySymbol('BTC-INR');
    expect(book.bids.first.price, isNotEmpty);
    await api.getTradesBySymbol('BTC-INR');
    expect(await api.getCandlesBySymbol('ETH-INR', interval: CandleInterval.v1h), hasLength(300));
    await api.getFees();
    await api.getContentAnnouncements();
    await api.getContentNewsBySlug((await api.getContentNews()).first.slug);
    await api.getSupportArticles();
    final w = await api.postWaitlist(body: const WaitlistRequest(name: 'Test User', email: 'test@example.com', consent: true));
    expect(w.position, greaterThan(0));
  });

  test('waitlist sends consent and maps field errors', () async {
    try {
      await api.postWaitlist(body: const WaitlistRequest(name: 'A', email: 'bad', consent: false));
      fail('expected an error');
    } on DioException catch (e) {
      final err = ApiException.from(e);
      expect(err.status, 422);
      expect(err.fieldErrors.keys, containsAll(['name', 'email', 'consent']));
    }
  });

  test('auth, account and wallet endpoints parse', () async {
    await login();
    final me = await api.getMe();
    expect(me.name, 'Arjun Mehta');
    await api.getKyc();
    final balances = await api.getWalletBalances();
    expect(balances.firstWhere((b) => b.asset == 'BTC').inrValue, isNot('0'));
    await api.getWalletInrDepositDetails();
    await api.getWalletInrWithdrawInfo();
    await api.getWalletCryptoByAssetAddress('USDT', network: 'TRC20');
    await api.getWalletWhitelist();
    await api.getTravelRuleVasps();
    await api.getFavourites();
    await api.putFavouritesBySymbol('BTC-USDT');
    await api.getOrdersOpen();
    await api.getOrdersHistory();
    await api.getHistoryTrades();
    await api.getHistoryDeposits();
    await api.getHistoryWithdrawals();
    await api.getHistoryTds();
    await api.getHistorySwaps();
    await api.getHistorySells();
    await api.getP2pOrders();
    await api.getAccountProfile();
    await api.getAccountSessions();
    await api.getAccountSecurityEvents();
    await api.getAccountApiKeys();
    await api.getAccountNotifications();
    await api.getAccountBankAccounts();
    await api.getAccountUpiIds();
    final n = await api.getNotifications();
    expect(n.items, isNotEmpty);
    await api.getOtcRequests();
  });

  test('spot order, swap, sell to bank', () async {
    await login();
    final o = await api.postOrders(body: const PlaceOrderRequest(symbol: 'ETH-INR', side: Side.buy, type: OrderType.market, qty: '0.01', clientOrderId: 'c1'));
    expect(o.status, OrderStatus.filled);

    final q = await api.postSwapQuotes(body: const SwapQuoteRequest(from: 'USDT', to: 'INR', amountFrom: '100'));
    expect(double.parse(q.tdsInr), greaterThan(0));
    final s = await api.postSwapQuotesByIdAccept(q.id);
    expect(s.status, TxStatus.completed);

    final sq = await api.postSellQuotes(body: const SellQuoteRequest(asset: 'ETH', amount: '0.1'));
    final bank = (await api.getAccountBankAccounts()).first;
    final sell = await api.postSellQuotesByIdAccept(sq.id, body: SellAcceptRequest(bankAccountId: bank.id), reauthToken: await reauth('sell'));
    expect(sell.utr, isNotNull);
  });

  test('crypto withdrawal with Travel Rule', () async {
    await login();
    final w = await api.postWalletCryptoWithdrawals(
      body: const CryptoWithdrawRequest(
        asset: 'USDT',
        network: 'TRC20',
        address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbDnX',
        amount: '20',
        travelRule: TravelRuleDestinationExchange(exchangeId: 'binance', beneficiaryName: 'ARJUN MEHTA'),
        totp: MockBackend.demoTotp,
        otp: MockBackend.demoOtp,
      ),
      reauthToken: await reauth('withdrawal'),
    );
    expect(w.status, TxStatus.pending);
  });

  test('P2P buy with escrow release, and a dispute', () async {
    await login();
    final offers = await api.getP2pOffers(side: P2pSide.buy, method: P2pPaymentMethod.upi);
    final offer = offers.firstWhere((o) => o.merchant.online);
    final upi = (await api.getAccountUpiIds()).first;
    var order = await api.postP2pOrders(body: CreateP2pOrderRequest(offerId: offer.id, amountInr: '2000', paymentMethodId: upi.id));
    expect(order.status, P2pOrderStatus.pendingPayment);
    order = await api.postP2pOrdersByIdPaid(order.id);
    expect(order.status, P2pOrderStatus.paid);
    await Future<void>.delayed(const Duration(milliseconds: 5));
    order = await api.getP2pOrdersById(order.id);
    expect(order.status, P2pOrderStatus.released);
    expect(await api.getP2pOrdersByIdMessages(order.id), isNotEmpty);

    // Second order: mark paid, then dispute before the simulated release.
    final b2 = MockBackend(latency: Duration.zero, simDelay: const Duration(hours: 1));
    final api2 = NsApi(buildDio(env: AppEnv.forFlavor(Flavor.dev).copyWith(useMocks: true), tokens: tokens, locale: () => 'en', onSessionExpired: () {}, mock: b2));
    final c1 = await api2.postAuthLogin(body: const LoginRequest(identifier: MockBackend.demoEmail, password: MockBackend.demoPassword));
    final c2 = await api2.postAuthOtpVerify(body: VerifyOtpRequest(challengeId: c1.challengeId!, code: MockBackend.demoOtp));
    final c3 = await api2.postAuthTotpVerify(body: VerifyTotpRequest(challengeId: c2.challengeId!, code: MockBackend.demoTotp));
    await tokens.write(c3.tokens!);
    var d = await api2.postP2pOrders(body: CreateP2pOrderRequest(offerId: offer.id, amountInr: '1500', paymentMethodId: upi.id));
    d = await api2.postP2pOrdersByIdPaid(d.id);
    d = await api2.postP2pOrdersByIdDispute(d.id, body: const OpenDisputeRequest(reason: OpenDisputeRequestReason.notReleased, description: 'Paid by UPI but nothing released.'));
    expect(d.status, P2pOrderStatus.disputed);
    expect(d.dispute!.status, P2pDisputeStatus.open);
  });

  test('expired access token is refreshed once', () async {
    await login();
    final t = (await tokens.read())!;
    await tokens.write(AuthTokens(accessToken: 'stale', refreshToken: t.refreshToken, accessExpiresAt: t.accessExpiresAt));
    final me = await api.getMe();
    expect(me.id, 'usr_demo');
    expect((await tokens.read())!.accessToken, isNot('stale'));
  });

  test('errors map to ApiException', () async {
    try {
      await api.postAuthLogin(body: const LoginRequest(identifier: 'x@y.z', password: 'nope'));
      fail('expected an error');
    } on DioException catch (e) {
      final err = ApiException.from(e);
      expect(err.status, 401);
      expect(err.code, 'invalid_credentials');
    }
  });
}
