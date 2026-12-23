// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class L10nEn extends L10n {
  L10nEn([String locale = 'en']) : super(locale);

  @override
  String get appName => 'NS Exchange';

  @override
  String get riskWarning =>
      'Crypto prices can move sharply. Trade only what you can afford to lose. Crypto assets are unregulated and highly risky.';

  @override
  String get copyright => '© NS Exchange · Nuvsera Technology Pvt Ltd';

  @override
  String fiuRegistered(String regNo) {
    return 'Registered with FIU-IND as a Reporting Entity (Reg. No. $regNo)';
  }

  @override
  String get continueLabel => 'Continue';

  @override
  String get cancel => 'Cancel';

  @override
  String get close => 'Close';

  @override
  String get confirm => 'Confirm';

  @override
  String get retry => 'Try again';

  @override
  String get save => 'Save';

  @override
  String get done => 'Done';

  @override
  String get back => 'Back';

  @override
  String get next => 'Next';

  @override
  String get copy => 'Copy';

  @override
  String get copied => 'Copied';

  @override
  String get share => 'Share';

  @override
  String get search => 'Search';

  @override
  String get viewAll => 'View all';

  @override
  String get loading => 'Loading…';

  @override
  String get emptyTitle => 'Nothing here yet';

  @override
  String get errorTitle => 'Something went wrong';

  @override
  String get offlineBanner =>
      'You\'re offline. Prices and balances may be out of date.';

  @override
  String get reconnecting => 'Reconnecting to live prices…';

  @override
  String get required => 'Required';

  @override
  String get optional => 'Optional';

  @override
  String get learnMore => 'Learn more';

  @override
  String get status => 'Status';

  @override
  String get amount => 'Amount';

  @override
  String get price => 'Price';

  @override
  String get total => 'Total';

  @override
  String get fee => 'Fee';

  @override
  String get gstOnFee => '18% GST on fee';

  @override
  String get tdsEstimated => 'Estimated 1% TDS';

  @override
  String get tdsNote =>
      '1% TDS (Section 194S) is deducted when you sell crypto for INR. It appears in your TDS statement.';

  @override
  String get available => 'Available';

  @override
  String get inEscrow => 'In escrow';

  @override
  String get inOrders => 'In orders';

  @override
  String get buy => 'Buy';

  @override
  String get sell => 'Sell';

  @override
  String get max => 'Max';

  @override
  String get date => 'Date';

  @override
  String get reference => 'Reference';

  @override
  String get timeIst => 'Times are in IST';

  @override
  String get sessionExpired => 'Your session ended. Please log in again.';

  @override
  String get idleLocked =>
      'For your security we locked this screen after 15 minutes of inactivity.';

  @override
  String get rootWarningTitle => 'This device may be rooted or jailbroken';

  @override
  String get rootWarningBody =>
      'Apps on modified devices are easier to attack. Your account and funds are safer on a device with the original operating system. You can continue, but we recommend you don\'t trade or withdraw from this device.';

  @override
  String get rootWarningContinue => 'I understand, continue';

  @override
  String get updateRequiredTitle => 'Update required';

  @override
  String get updateRequiredBody =>
      'This version of NS Exchange is no longer supported. Please update from the store to continue.';

  @override
  String get navHome => 'Home';

  @override
  String get navMarkets => 'Markets';

  @override
  String get navTrade => 'Trade';

  @override
  String get navP2p => 'P2P';

  @override
  String get navWallet => 'Wallet';

  @override
  String get account => 'Account';

  @override
  String get notifications => 'Notifications';

  @override
  String get comingSoonTitle => 'NS Exchange is coming soon';

  @override
  String get comingSoonSub =>
      'India\'s compliant crypto exchange. Launching 19 February 2027.';

  @override
  String get launchTime => 'Launch time: 10:00 AM IST';

  @override
  String get countdownDays => 'Days';

  @override
  String get countdownHours => 'Hours';

  @override
  String get countdownMinutes => 'Minutes';

  @override
  String get countdownSeconds => 'Seconds';

  @override
  String countdownLabel(
    String days,
    String hours,
    String minutes,
    String seconds,
  ) {
    return '$days days, $hours hours, $minutes minutes and $seconds seconds until launch';
  }

  @override
  String get waitlistTitle => 'Join the waitlist';

  @override
  String get waitlistSub =>
      'Be first to know when we open. We\'ll only email you about the launch.';

  @override
  String get fieldName => 'Full name';

  @override
  String get fieldEmail => 'Email';

  @override
  String get fieldMobileOptional => 'Mobile (optional)';

  @override
  String get waitlistConsent =>
      'I agree to NS Exchange contacting me about the launch, as described in the Privacy Policy.';

  @override
  String get privacyPolicy => 'Privacy Policy';

  @override
  String get joinWaitlist => 'Join waitlist';

  @override
  String get waitlistSuccessTitle => 'You\'re on the list';

  @override
  String waitlistSuccessBody(String email) {
    return 'We\'ll email $email when NS Exchange opens.';
  }

  @override
  String waitlistPosition(String position) {
    return 'Your place in line: #$position';
  }

  @override
  String waitlistReferral(String code) {
    return 'Your referral code: $code';
  }

  @override
  String get waitlistAlready => 'This email is already on the waitlist.';

  @override
  String get waitlistTooMany =>
      'Too many attempts. Please wait a minute and try again.';

  @override
  String get errName => 'Enter your full name (2–80 characters).';

  @override
  String get errEmail => 'Enter a valid email address.';

  @override
  String get errMobile =>
      'Enter a 10-digit Indian mobile number starting with 6–9.';

  @override
  String get errConsent => 'Please accept to join the waitlist.';

  @override
  String get betaLoginLink => 'Have an invite? Beta login';

  @override
  String get betaLoginTitle => 'Beta login';

  @override
  String get betaLoginSub =>
      'For invited testers only. Enter the email your invite was sent to and your invite code.';

  @override
  String get inviteCode => 'Invite code';

  @override
  String get launchedTitle => 'We\'re live!';

  @override
  String get login => 'Log in';

  @override
  String get logout => 'Log out';

  @override
  String get signup => 'Create account';

  @override
  String get loginTitle => 'Welcome back';

  @override
  String get signupTitle => 'Create your account';

  @override
  String get emailOrMobile => 'Email or mobile number';

  @override
  String get password => 'Password';

  @override
  String get showPassword => 'Show password';

  @override
  String get hidePassword => 'Hide password';

  @override
  String get forgotPassword => 'Forgot password?';

  @override
  String get forgotPasswordBody =>
      'Reset your password from the login page at nsexchange.com, or email support from your registered address. You\'ll need a one-time code and your authenticator app. Crypto withdrawals pause for 24 hours after a reset.';

  @override
  String get noAccount => 'New to NS Exchange? Create account';

  @override
  String get haveAccount => 'Already have an account? Log in';

  @override
  String get orContinueWith => 'or';

  @override
  String get continueGoogle => 'Continue with Google';

  @override
  String get continueApple => 'Sign in with Apple';

  @override
  String get passwordRules =>
      'At least 10 characters, with upper and lower case letters, a number and a symbol.';

  @override
  String get errPassword =>
      'Use at least 10 characters, with upper and lower case letters, a number and a symbol.';

  @override
  String get errIdentifier => 'Enter an email or a 10-digit mobile number.';

  @override
  String get acceptTerms => 'I accept the Terms of Use and Privacy Policy.';

  @override
  String get acceptRisk =>
      'I have read the Risk Disclosure and understand crypto is high risk.';

  @override
  String get errAccept => 'Please accept to continue.';

  @override
  String get otpTitle => 'Enter the 6-digit code';

  @override
  String otpSentTo(String target) {
    return 'We sent a code to $target.';
  }

  @override
  String get otpCode => 'One-time code';

  @override
  String get resendCode => 'Resend code';

  @override
  String resendIn(String seconds) {
    return 'Resend in ${seconds}s';
  }

  @override
  String get codeResent => 'A new code is on its way.';

  @override
  String get totpTitle => 'Authenticator code';

  @override
  String get totpSub =>
      'Open your authenticator app and enter the 6-digit code for NS Exchange.';

  @override
  String get errCode => 'Enter the 6-digit code.';

  @override
  String get newDeviceNotice =>
      'New device: we\'ve emailed you about this login. If it wasn\'t you, change your password straight away.';

  @override
  String get demoHint =>
      'Demo mode: use demo@nsexchange.test / Demo@12345, and 123456 for every code.';

  @override
  String get twoFaSetupTitle => 'Set up two-factor authentication';

  @override
  String get twoFaSetupSub =>
      '2FA is required for every NS Exchange account. Scan this QR code with Google Authenticator, Microsoft Authenticator or Authy.';

  @override
  String get twoFaManualKey => 'Can\'t scan? Enter this key manually:';

  @override
  String get twoFaOpenApp => 'Open authenticator app';

  @override
  String get twoFaEnterCode => 'Enter the 6-digit code from the app to finish.';

  @override
  String get twoFaEnable => 'Turn on 2FA';

  @override
  String get backupCodesTitle => 'Save your backup codes';

  @override
  String get backupCodesSub =>
      'Each code works once if you lose your phone. Store them offline, somewhere safe. We won\'t show them again.';

  @override
  String get backupCodesSaved => 'I\'ve saved my backup codes';

  @override
  String get reauthTitle => 'Confirm it\'s you';

  @override
  String get reauthSub => 'Enter your authenticator code to continue.';

  @override
  String get reauthWithPassword =>
      'Enter your password and authenticator code to continue.';

  @override
  String get emailSmsCode => 'Email/SMS code';

  @override
  String get sendCode => 'Send code';

  @override
  String get unlockTitle => 'NS Exchange is locked';

  @override
  String get unlockSub => 'Unlock with your fingerprint, face or device PIN.';

  @override
  String get unlock => 'Unlock';

  @override
  String get unlockReason => 'Unlock NS Exchange';

  @override
  String get biometricToggle => 'Biometric unlock';

  @override
  String get biometricToggleSub =>
      'Ask for fingerprint or Face ID when you open the app.';

  @override
  String get biometricUnavailable =>
      'Biometric unlock isn\'t set up on this device.';

  @override
  String get usePasswordInstead => 'Log out and use password';

  @override
  String get language => 'Language';

  @override
  String get theme => 'Theme';

  @override
  String get themeDark => 'Dark';

  @override
  String get themeLight => 'Light';

  @override
  String get themeSystem => 'System';

  @override
  String get errPasswordEmpty => 'Enter your password.';

  @override
  String get confirmPassword => 'Confirm password';

  @override
  String get errPasswordMatch => 'Passwords do not match.';

  @override
  String get navMore => 'More';

  @override
  String get pushPermissionTitle => 'Get order and security alerts';

  @override
  String get pushPermissionBody =>
      'We\'ll tell you when orders fill, deposits arrive and someone logs in from a new device. Alerts never contain codes or balances.';

  @override
  String get kycRequiredTitle => 'Complete KYC to continue';

  @override
  String get kycRequiredBody =>
      'Verify your identity to trade, deposit and withdraw. It takes about 5 minutes.';

  @override
  String get kycPendingBody =>
      'Your KYC is under review. Most applications are reviewed within 24 hours.';

  @override
  String get startKyc => 'Start KYC';

  @override
  String get viewKyc => 'View KYC status';

  @override
  String get loginRequiredTitle => 'Log in to continue';

  @override
  String get loginRequiredBody =>
      'Create a free account or log in to use this feature.';

  @override
  String get marketsInr => 'INR';

  @override
  String get marketsUsdt => 'USDT';

  @override
  String get marketsFavourites => 'Favourites';

  @override
  String get searchCoins => 'Search coins';

  @override
  String get sortBy => 'Sort by';

  @override
  String get sortVolume => 'Volume';

  @override
  String get sortChange => '24h change';

  @override
  String get sortPrice => 'Price';

  @override
  String get sortName => 'Name';

  @override
  String get pair => 'Pair';

  @override
  String get lastPrice => 'Last price';

  @override
  String get change24h => '24h change';

  @override
  String get high24h => '24h high';

  @override
  String get low24h => '24h low';

  @override
  String get volume24h => '24h volume';

  @override
  String addFavourite(String pair) {
    return 'Add $pair to favourites';
  }

  @override
  String removeFavourite(String pair) {
    return 'Remove $pair from favourites';
  }

  @override
  String get noFavourites =>
      'No favourites yet. Tap the star on any pair to add it here.';

  @override
  String noResults(String query) {
    return 'No coins match \"$query\".';
  }

  @override
  String priceA11y(String pair, String price, String change) {
    return '$pair, price $price, $change in 24 hours';
  }

  @override
  String homeGreeting(String name) {
    return 'Hello, $name';
  }

  @override
  String get homeGuest => 'India\'s compliant crypto exchange';

  @override
  String get portfolioValue => 'Estimated portfolio value';

  @override
  String get hideBalances => 'Hide balances';

  @override
  String get showBalances => 'Show balances';

  @override
  String get deposit => 'Deposit';

  @override
  String get withdraw => 'Withdraw';

  @override
  String get swap => 'Swap';

  @override
  String get sellToBank => 'Sell to bank';

  @override
  String get otc => 'OTC desk';

  @override
  String get history => 'History';

  @override
  String get help => 'Help';

  @override
  String get announcements => 'Announcements';

  @override
  String get news => 'News';

  @override
  String get fees => 'Fees';

  @override
  String get faq => 'FAQ';

  @override
  String get contactUs => 'Contact us';

  @override
  String get topMovers => 'Top movers';

  @override
  String get quickActions => 'Quick actions';

  @override
  String get seeMarkets => 'See all markets';

  @override
  String get chart => 'Chart';

  @override
  String get orderBook => 'Order book';

  @override
  String get recentTrades => 'Recent trades';

  @override
  String get openOrders => 'Open orders';

  @override
  String get orderHistory => 'Order history';

  @override
  String get limit => 'Limit';

  @override
  String get market => 'Market';

  @override
  String get stopLimit => 'Stop-limit';

  @override
  String get stopPrice => 'Stop price';

  @override
  String get limitPrice => 'Limit price';

  @override
  String get marketPriceHint => 'Best available market price';

  @override
  String quantity(String asset) {
    return 'Amount ($asset)';
  }

  @override
  String spendTotal(String asset) {
    return 'Total ($asset)';
  }

  @override
  String percentOfBalance(String percent) {
    return '$percent% of available balance';
  }

  @override
  String buyAsset(String asset) {
    return 'Buy $asset';
  }

  @override
  String sellAsset(String asset) {
    return 'Sell $asset';
  }

  @override
  String estFee(String rate) {
    return 'Est. fee ($rate)';
  }

  @override
  String get youReceiveEst => 'You receive (est.)';

  @override
  String get confirmOrderTitle => 'Confirm order';

  @override
  String get orderPlaced => 'Order placed';

  @override
  String get orderFilled => 'Order filled';

  @override
  String get orderCancelled => 'Order cancelled';

  @override
  String get cancelOrder => 'Cancel order';

  @override
  String cancelOrderA11y(String side, String qty, String price) {
    return 'Cancel $side order for $qty at $price';
  }

  @override
  String get noOpenOrders => 'No open orders';

  @override
  String get noOrderHistory => 'No past orders yet';

  @override
  String get filled => 'Filled';

  @override
  String get side => 'Side';

  @override
  String get type => 'Type';

  @override
  String get errAmount => 'Enter a valid amount.';

  @override
  String get errPrice => 'Enter a valid price.';

  @override
  String errInsufficient(String asset) {
    return 'Not enough $asset available.';
  }

  @override
  String errMinNotional(String min) {
    return 'Minimum order value is $min.';
  }

  @override
  String errMinQty(String min) {
    return 'Minimum amount is $min.';
  }

  @override
  String get selectPair => 'Select pair';

  @override
  String get spread => 'Spread';

  @override
  String depthA11y(String side, String qty, String price) {
    return '$side $qty at $price';
  }

  @override
  String get bids => 'Bids';

  @override
  String get asks => 'Asks';

  @override
  String get time => 'Time';

  @override
  String get statusOpen => 'Open';

  @override
  String get statusPartial => 'Partly filled';

  @override
  String get statusFilled => 'Filled';

  @override
  String get statusCancelled => 'Cancelled';

  @override
  String get statusRejected => 'Rejected';

  @override
  String get statusTriggered => 'Triggered';

  @override
  String get chartUnavailable => 'Chart unavailable';

  @override
  String get walletTitle => 'Wallet';

  @override
  String get totalValue => 'Total value';

  @override
  String get assets => 'Assets';

  @override
  String get hideZero => 'Hide zero balances';

  @override
  String get escrowExplain =>
      'In escrow: locked for open P2P orders until they complete or are cancelled.';

  @override
  String get inOrdersExplain =>
      'In orders: reserved for your open spot orders.';

  @override
  String get noBalances => 'No balances yet. Deposit INR to get started.';

  @override
  String get inrDepositTitle => 'Deposit INR';

  @override
  String get inrDepositIntro =>
      'Transfer by IMPS, NEFT or RTGS to the account below. Use only your verified bank account:';

  @override
  String get thirdPartyWarning =>
      'Payments from any other person\'s account, including family members, will be refunded within 7 working days, minus bank charges. Never mention crypto in the payment remarks.';

  @override
  String get beneficiary => 'Beneficiary';

  @override
  String get accountNumber => 'Account number';

  @override
  String get ifsc => 'IFSC';

  @override
  String get bank => 'Bank';

  @override
  String get modes => 'Modes';

  @override
  String get minDeposit => 'Minimum deposit';

  @override
  String get yourBank => 'Your verified bank';

  @override
  String get reportDeposit => 'Already paid? Report your transfer';

  @override
  String get reportDepositSub =>
      'Enter the UTR / reference number from your bank so we can match it faster.';

  @override
  String get utr => 'UTR / reference number';

  @override
  String get errUtr => 'Enter the 12–22 character UTR from your bank.';

  @override
  String get depositReported =>
      'Thanks. We\'ll credit your wallet once the transfer is matched.';

  @override
  String get submit => 'Submit';

  @override
  String get inrWithdrawTitle => 'Withdraw INR';

  @override
  String get withdrawTo => 'Withdraw to';

  @override
  String get withdrawFee => 'Withdrawal fee';

  @override
  String get minAmount => 'Minimum';

  @override
  String get dailyLimit => 'Daily limit';

  @override
  String get processingTime => 'Processing time';

  @override
  String get youWillReceive => 'You will receive';

  @override
  String get withdrawalSubmitted =>
      'Withdrawal submitted. We\'ll notify you when it\'s sent.';

  @override
  String get otpSendTo => 'Send a code to your email';

  @override
  String get codeSent => 'Code sent';

  @override
  String cryptoDepositTitle(String asset) {
    return 'Deposit $asset';
  }

  @override
  String get network => 'Network';

  @override
  String get address => 'Address';

  @override
  String get memo => 'Memo / tag';

  @override
  String memoWarning(String label) {
    return 'This network needs the $label as well as the address. Deposits without it may be lost.';
  }

  @override
  String networkWarning(String asset, String network) {
    return 'Send only $asset on the $network network to this address. Other coins or networks will be lost.';
  }

  @override
  String confirmationsNeeded(String count) {
    return 'Credited after $count network confirmations.';
  }

  @override
  String get shareAddress => 'Share address';

  @override
  String cryptoWithdrawTitle(String asset) {
    return 'Withdraw $asset';
  }

  @override
  String get pasteAddress => 'Paste';

  @override
  String get fromWhitelist => 'Saved addresses';

  @override
  String errAddress(String network) {
    return 'This is not a valid $network address.';
  }

  @override
  String get networkFee => 'Network fee';

  @override
  String get travelRuleTitle => 'Where is this going?';

  @override
  String get travelRuleSub =>
      'Indian law (the FATF Travel Rule) requires us to record who receives crypto you send.';

  @override
  String get toExchange => 'Another exchange';

  @override
  String get toSelfHosted => 'My own wallet';

  @override
  String get exchangeName => 'Exchange';

  @override
  String get beneficiaryName => 'Account holder\'s name at that exchange';

  @override
  String get errRequired => 'This is required.';

  @override
  String get selfHostedDeclaration =>
      'I declare that I own and control this wallet, and I am not sending to someone else.';

  @override
  String get ownershipProof => 'Proof of ownership';

  @override
  String get proofSignature => 'Signed message';

  @override
  String get proofScreenshot => 'Screenshot';

  @override
  String get signThisMessage =>
      'Sign this message in your wallet app and paste the signature:';

  @override
  String get signature => 'Signature';

  @override
  String get uploadScreenshot =>
      'Upload a screenshot of your wallet showing this address';

  @override
  String get chooseImage => 'Choose image';

  @override
  String get uploaded => 'Uploaded';

  @override
  String get saveToWhitelist => 'Save this address';

  @override
  String get whitelistLabel => 'Label (e.g. My Ledger)';

  @override
  String get reviewWithdrawal => 'Review withdrawal';

  @override
  String get withdrawIrreversible =>
      'Crypto withdrawals can\'t be reversed. Check the address and network carefully.';

  @override
  String get whitelistTitle => 'Saved addresses';

  @override
  String get removeAddress => 'Remove address';

  @override
  String get noWhitelist => 'No saved addresses';

  @override
  String get withdrawDisabled => 'Withdrawals on this network are paused.';

  @override
  String get depositDisabled => 'Deposits on this network are paused.';

  @override
  String step(String current, String total) {
    return 'Step $current of $total';
  }

  @override
  String get swapTitle => 'Swap';

  @override
  String get swapSub =>
      'Convert between INR, USDT, BTC and ETH at a fixed quote.';

  @override
  String get from => 'From';

  @override
  String get to => 'To';

  @override
  String get youPay => 'You pay';

  @override
  String get youGet => 'You get';

  @override
  String get switchAssets => 'Switch assets';

  @override
  String get getQuote => 'Get quote';

  @override
  String get rate => 'Rate';

  @override
  String get spreadIncluded => 'Spread (included in rate)';

  @override
  String get gst => 'GST';

  @override
  String get tds => 'TDS (1%)';

  @override
  String quoteExpiresIn(String seconds) {
    return 'Quote expires in ${seconds}s';
  }

  @override
  String get quoteExpired => 'Quote expired. Refreshing…';

  @override
  String get refreshQuote => 'Refresh quote';

  @override
  String get confirmSwap => 'Confirm swap';

  @override
  String get swapDone => 'Swap complete';

  @override
  String get minSwap => 'Minimum swap is ₹100.';

  @override
  String get sellTitle => 'Sell to bank';

  @override
  String get sellSub =>
      'Sell crypto and get INR straight to your verified bank account by IMPS.';

  @override
  String get coin => 'Coin';

  @override
  String get payoutTo => 'Payout to';

  @override
  String get grossValue => 'Sale value';

  @override
  String get platformFee => 'Platform fee (0.5%)';

  @override
  String get netPayout => 'You receive in bank';

  @override
  String get sellNow => 'Sell now';

  @override
  String get minSell => 'Minimum sale is ₹500.';

  @override
  String get noVerifiedBank => 'Add and verify a bank account in KYC first.';

  @override
  String get sellReceiptTitle => 'Sale receipt';

  @override
  String get sellPaid => 'INR sent to your bank';

  @override
  String get utrShort => 'UTR';

  @override
  String get orderId => 'Order ID';

  @override
  String get downloadReceipt => 'Share receipt';

  @override
  String get p2pTitle => 'P2P';

  @override
  String get p2pSub =>
      'Buy and sell USDT directly with verified merchants. NS Exchange holds the USDT in escrow until payment is confirmed.';

  @override
  String get buyUsdt => 'Buy USDT';

  @override
  String get sellUsdt => 'Sell USDT';

  @override
  String get myOrders => 'My orders';

  @override
  String get allMethods => 'All methods';

  @override
  String get amountInr => 'Amount (INR)';

  @override
  String limitsToday(String used, String limit, String perOrder) {
    return 'Today: $used of $limit used · up to $perOrder per order';
  }

  @override
  String get merchantVerified => 'Verified merchant';

  @override
  String get online => 'Online';

  @override
  String get offline => 'Offline';

  @override
  String tradesCompletion(String trades, String rate) {
    return '$trades trades · $rate% completion';
  }

  @override
  String avgRelease(String minutes) {
    return 'Avg. release $minutes min';
  }

  @override
  String get limits => 'Limits';

  @override
  String get availableQty => 'Available';

  @override
  String paymentWindow(String minutes) {
    return 'Pay within $minutes min';
  }

  @override
  String get noOffers =>
      'No offers match. Try another amount or payment method.';

  @override
  String offerTitle(String side, String merchant) {
    return '$side USDT from $merchant';
  }

  @override
  String get merchantTerms => 'Merchant terms';

  @override
  String get payFrom => 'Pay from your own account';

  @override
  String get receiveTo => 'Receive INR in your own account';

  @override
  String get noPaymentMethods => 'Add a verified UPI ID or bank account first.';

  @override
  String get addUpi => 'Add UPI ID';

  @override
  String p2pFee(String pct) {
    return 'Fee ($pct%)';
  }

  @override
  String get youReceiveUsdt => 'You receive';

  @override
  String get youSendUsdt => 'You sell';

  @override
  String get createOrder => 'Open order';

  @override
  String get ownAccountRule =>
      'Pay only from an account in your own KYC name. Payments from anyone else are refunded and may lead to suspension.';

  @override
  String get noCryptoRemarks =>
      'Never write \'crypto\', \'USDT\' or \'NS Exchange\' in the payment remarks.';

  @override
  String get orderTitle => 'P2P order';

  @override
  String get p2pPending => 'Waiting for payment';

  @override
  String get p2pPaid => 'Paid · awaiting release';

  @override
  String get p2pReleased => 'Completed';

  @override
  String get p2pDisputed => 'In dispute';

  @override
  String get p2pCancelled => 'Cancelled';

  @override
  String get p2pExpired => 'Expired';

  @override
  String payWithin(String time) {
    return 'Pay within $time';
  }

  @override
  String buyerPaysWithin(String time) {
    return 'Buyer pays within $time';
  }

  @override
  String get payTo => 'Pay to';

  @override
  String get name => 'Name';

  @override
  String get upiId => 'UPI ID';

  @override
  String get method => 'Method';

  @override
  String get iHavePaid => 'I have paid';

  @override
  String get confirmPaidTitle => 'Confirm you\'ve paid';

  @override
  String get confirmPaidBody =>
      'Only confirm after the money has left your account. Marking as paid without paying can lead to account suspension.';

  @override
  String get cancelP2pTitle => 'Cancel this order?';

  @override
  String get cancelP2pBody =>
      'Don\'t cancel if you\'ve already paid. Frequent cancellations limit your P2P access.';

  @override
  String get releaseUsdt => 'Release USDT';

  @override
  String releaseTitle(String qty) {
    return 'Release $qty USDT?';
  }

  @override
  String releaseBody(String amount, String name) {
    return 'Open your bank or UPI app and check that $amount has arrived from $name. Never release on a screenshot alone. Release can\'t be undone.';
  }

  @override
  String get releaseCheck =>
      'I\'ve checked my account and the money has arrived';

  @override
  String get openDispute => 'Open dispute';

  @override
  String get disputeReason => 'Reason';

  @override
  String get reasonNotReceived => 'I haven\'t received the payment';

  @override
  String get reasonNotReleased => 'I paid but USDT wasn\'t released';

  @override
  String get reasonWrongAmount => 'Wrong amount';

  @override
  String get reasonThirdParty => 'Payment from someone else';

  @override
  String get reasonOther => 'Other';

  @override
  String get describeProblem => 'Describe what happened';

  @override
  String get errDescription =>
      'Describe what happened (at least 10 characters).';

  @override
  String get disputeOpen => 'Dispute open. Our team replies within 24 hours.';

  @override
  String disputeStatusLabel(String status) {
    return 'Dispute: $status';
  }

  @override
  String get addEvidence => 'Add evidence';

  @override
  String evidenceCount(String count) {
    return '$count files attached';
  }

  @override
  String get uploadProof => 'Upload payment proof';

  @override
  String get chat => 'Chat';

  @override
  String get typeMessage => 'Type a message';

  @override
  String get send => 'Send';

  @override
  String get chatSafety =>
      'Never share OTPs, passwords or pay to details sent in chat. Payment details are only those shown above.';

  @override
  String get fromSystem => 'NS Exchange';

  @override
  String get fromSupport => 'Support';

  @override
  String get fromCounterparty => 'Counterparty';

  @override
  String get noP2pOrders => 'No P2P orders yet';

  @override
  String get statusUnderReview => 'under review';

  @override
  String get statusResolved => 'resolved';

  @override
  String get otcTitle => 'OTC desk';

  @override
  String get otcSub =>
      'Large trades of ₹25,00,000 or more, priced by our desk and settled from your verified bank account.';

  @override
  String get otcApply => 'Apply for OTC access';

  @override
  String get otcPending =>
      'Your OTC application is under review. We\'ll email you within 2 working days.';

  @override
  String get expectedVolume => 'Expected monthly volume (INR)';

  @override
  String get sourceOfFunds => 'Source of funds';

  @override
  String get entityType => 'Applying as';

  @override
  String get notes => 'Notes';

  @override
  String get otcRequestQuote => 'Request a quote';

  @override
  String get otcAmountCurrency => 'Amount in';

  @override
  String get settlement => 'Settlement';

  @override
  String get contactName => 'Contact name';

  @override
  String get contactPhone => 'Contact mobile';

  @override
  String get otcSubmitted =>
      'Request sent. A desk trader will call you shortly.';

  @override
  String get otcMin => 'The OTC minimum is ₹25,00,000.';

  @override
  String get yourRequests => 'Your requests';

  @override
  String get srcBusiness => 'Business income';

  @override
  String get srcSalary => 'Salary / savings';

  @override
  String get srcInvestments => 'Investments';

  @override
  String get srcProperty => 'Property sale';

  @override
  String get entIndividual => 'Individual';

  @override
  String get entCompany => 'Company';

  @override
  String get entFamilyOffice => 'Family office';

  @override
  String get settleBank => 'INR to my bank';

  @override
  String get settleUsdt => 'USDT';

  @override
  String get settleWallet => 'My NS Exchange wallet';

  @override
  String get otcStatusSubmitted => 'Submitted';

  @override
  String get otcStatusInReview => 'In review';

  @override
  String get otcStatusQuoted => 'Quoted';

  @override
  String get otcStatusSettled => 'Settled';

  @override
  String get otcStatusDeclined => 'Declined';

  @override
  String get historyTitle => 'History & reports';

  @override
  String get tabTrades => 'Trades';

  @override
  String get tabDeposits => 'Deposits';

  @override
  String get tabWithdrawals => 'Withdrawals';

  @override
  String get tabSwaps => 'Swaps';

  @override
  String get tabSells => 'Sell to bank';

  @override
  String get tabP2p => 'P2P';

  @override
  String get tabTds => 'TDS';

  @override
  String get dateRange => 'Date range';

  @override
  String get clearRange => 'Clear dates';

  @override
  String get export => 'Export';

  @override
  String get exportCsv => 'Download CSV';

  @override
  String get exportPdf => 'Download PDF';

  @override
  String get taxStatement => 'Annual tax statement';

  @override
  String get taxStatementSub =>
      'Trades, gains and TDS for a financial year (April–March), for your ITR.';

  @override
  String get financialYear => 'Financial year';

  @override
  String get noHistory => 'No records for this period';

  @override
  String get saleValue => 'Sale value';

  @override
  String tdsTotal(String amount) {
    return 'Total TDS deducted: $amount';
  }

  @override
  String get statusPending => 'Pending';

  @override
  String get statusProcessing => 'Processing';

  @override
  String get statusCompleted => 'Completed';

  @override
  String get statusFailed => 'Failed';

  @override
  String get statusRefunded => 'Refunded';

  @override
  String get notificationsTitle => 'Notifications';

  @override
  String get markAllRead => 'Mark all as read';

  @override
  String get noNotifications => 'You\'re all caught up';

  @override
  String get unread => 'Unread';

  @override
  String get helpTitle => 'Help centre';

  @override
  String get searchHelp => 'Search help articles';

  @override
  String get noArticles => 'No articles match your search.';

  @override
  String get stillNeedHelp => 'Still need help?';

  @override
  String get raiseTicket => 'Raise a ticket';

  @override
  String get category => 'Category';

  @override
  String get subject => 'Subject';

  @override
  String get message => 'Message';

  @override
  String get catAccount => 'Account & login';

  @override
  String get catKyc => 'KYC';

  @override
  String get catDeposit => 'Deposits & withdrawals';

  @override
  String get catTrading => 'Trading';

  @override
  String get catP2p => 'P2P';

  @override
  String get catOther => 'Other';

  @override
  String ticketCreated(String id) {
    return 'Ticket $id created. We\'ll reply by email within 24 hours.';
  }

  @override
  String get errMessage => 'Tell us a bit more (at least 10 characters).';

  @override
  String get contactTitle => 'Contact';

  @override
  String get supportEmail => 'Support';

  @override
  String get grievanceOfficer => 'Grievance Officer';

  @override
  String get grievanceDetails =>
      'Details will be published here before launch.';

  @override
  String get institutional => 'Institutions & market makers';

  @override
  String get company => 'Company';

  @override
  String get monthlyVolume => 'Monthly volume';

  @override
  String get enquirySent => 'Thanks. Our institutional team will be in touch.';

  @override
  String get instMarketMaker => 'Market maker';

  @override
  String get instInstitution => 'Institution';

  @override
  String get instBroker => 'Broker';

  @override
  String get feesTitle => 'Fees';

  @override
  String get tier => 'Tier';

  @override
  String get maker => 'Maker';

  @override
  String get taker => 'Taker';

  @override
  String get volume30d => '30-day volume';

  @override
  String get yourTier => 'Your tier';

  @override
  String get feesNotes =>
      '18% GST applies to all fees. 1% TDS (Section 194S) is deducted on every sale of crypto. INR deposits are free; INR withdrawals cost ₹10. Crypto withdrawal fees are shown per network when you withdraw.';

  @override
  String get faqTitle => 'Frequently asked questions';

  @override
  String get announcementsTitle => 'Announcements';

  @override
  String get pinned => 'Pinned';

  @override
  String get newsTitle => 'News';

  @override
  String get catListing => 'Listing';

  @override
  String get catProduct => 'Product';

  @override
  String get catMaintenance => 'Maintenance';

  @override
  String get catCompliance => 'Compliance';

  @override
  String get newsDisclaimer =>
      'News is for information only and is not investment advice.';

  @override
  String lastUpdated(String date) {
    return 'Last updated $date';
  }

  @override
  String get legalEnglishOnly =>
      'This document is available in English. A Hindi version will be published after legal review.';

  @override
  String get legalPages => 'Legal';

  @override
  String get accountTitle => 'Account';

  @override
  String get profile => 'Profile';

  @override
  String memberSince(String date) {
    return 'Member since $date';
  }

  @override
  String get kycStatus => 'KYC status';

  @override
  String get kycNotStarted => 'Not started';

  @override
  String get kycInProgress => 'In progress';

  @override
  String get kycPending => 'Under review';

  @override
  String get kycApproved => 'Verified';

  @override
  String get kycRejected => 'Rejected';

  @override
  String get kycReKycDue => 'Re-KYC due';

  @override
  String get security => 'Security';

  @override
  String get paymentMethods => 'Bank & UPI';

  @override
  String get notificationSettings => 'Notification settings';

  @override
  String get sessions => 'Devices & sessions';

  @override
  String get closeAccount => 'Close account';

  @override
  String get appSettings => 'Language & theme';

  @override
  String get about => 'About';

  @override
  String version(String v) {
    return 'Version $v';
  }

  @override
  String get twoFaOn => 'Authenticator app 2FA is on';

  @override
  String get changePassword => 'Change password';

  @override
  String get currentPassword => 'Current password';

  @override
  String get newPassword => 'New password';

  @override
  String get passwordChanged =>
      'Password changed. Crypto withdrawals are paused for 24 hours.';

  @override
  String get securityActivity => 'Recent security activity';

  @override
  String get apiKeys => 'API keys';

  @override
  String get apiKeysWebOnly =>
      'Create and manage API keys on nsexchange.com. Keys are listed here so you can spot any you don\'t recognise.';

  @override
  String get noApiKeys => 'No API keys';

  @override
  String lastUsed(String date) {
    return 'Last used $date';
  }

  @override
  String get thisDevice => 'This device';

  @override
  String get logOutSession => 'Log out this session';

  @override
  String get sessionRemoved => 'Session logged out';

  @override
  String get bankAccounts => 'Bank account';

  @override
  String get upiIds => 'UPI IDs';

  @override
  String get addUpiTitle => 'Add a UPI ID in your own name';

  @override
  String get errUpi => 'Enter a valid UPI ID, like name@bank.';

  @override
  String get upiAdded => 'UPI ID verified and added';

  @override
  String get upiRule =>
      'Only UPI IDs registered in your own KYC name can be added (up to 3).';

  @override
  String get bankChangeNote =>
      'To change your bank account, contact support. A new penny-drop check is required.';

  @override
  String get nsLoginAlerts => 'Login alerts';

  @override
  String get nsNewDevice => 'New device alerts';

  @override
  String get nsDepositWithdrawal => 'Deposits & withdrawals';

  @override
  String get nsOrderFills => 'Order fills';

  @override
  String get nsProduct => 'Product updates';

  @override
  String get email => 'Email';

  @override
  String get sms => 'SMS';

  @override
  String get push => 'Push';

  @override
  String get settingsSaved => 'Settings saved';

  @override
  String get securityAlwaysOn =>
      'Security alerts by email can\'t be turned off.';

  @override
  String get closeTitle => 'Close your account';

  @override
  String get closeBody =>
      'Before closing, withdraw all balances and cancel open orders. We keep KYC and transaction records for 5 years after closure, as the PMLA requires. Closure can\'t be undone.';

  @override
  String get closeConfirm => 'I understand and want to close my account';

  @override
  String get closeRequested =>
      'Closure requested. We\'ll email you to confirm.';

  @override
  String get closeHasBalance => 'You still have balances. Withdraw them first.';

  @override
  String get kycTitle => 'Verify your identity';

  @override
  String get kycIntro =>
      'Indian law (PMLA) requires us to verify every user before deposits or trading. It takes about 5 minutes. Keep your PAN and one more ID ready.';

  @override
  String get kycSecureNote =>
      'Screenshots are blocked on this screen to protect your documents.';

  @override
  String get stepPan => 'PAN';

  @override
  String get stepSecondId => 'Second ID';

  @override
  String get stepSelfie => 'Liveness selfie';

  @override
  String get stepLocation => 'Location';

  @override
  String get stepProfile => 'Profile';

  @override
  String get stepBank => 'Bank account';

  @override
  String get stepReview => 'Review & submit';

  @override
  String get panNumber => 'PAN';

  @override
  String get nameAsOnPan => 'Full name as on PAN';

  @override
  String get dob => 'Date of birth';

  @override
  String get errPan => 'Enter a valid PAN, like ABCDE1234F.';

  @override
  String get errDob => 'Choose your date of birth. You must be 18 or older.';

  @override
  String get verifyPan => 'Verify PAN';

  @override
  String panVerified(String pan, String name) {
    return 'PAN $pan · $name';
  }

  @override
  String get useDigilocker => 'Aadhaar via DigiLocker (recommended)';

  @override
  String get digilockerNote =>
      'You\'ll sign in to DigiLocker and share your Aadhaar. We never see or store your full Aadhaar number.';

  @override
  String get continueDigilocker => 'Continue with DigiLocker';

  @override
  String get orUploadId => 'Or upload a passport or Voter ID';

  @override
  String get passport => 'Passport';

  @override
  String get voterId => 'Voter ID';

  @override
  String get idNumber => 'ID number';

  @override
  String get frontPhoto => 'Front photo';

  @override
  String get backPhoto => 'Back photo';

  @override
  String get chooseFile => 'Choose photo';

  @override
  String get errFront => 'Add a photo of the front of your ID.';

  @override
  String secondIdDone(String type, String last4) {
    return '$type ending $last4';
  }

  @override
  String get aadhaar => 'Aadhaar';

  @override
  String get selfieBody =>
      'Take a selfie in good light. Remove glasses and caps. We check that it\'s a live person and that it matches your ID.';

  @override
  String get takeSelfie => 'Take selfie';

  @override
  String get selfiePassed => 'Liveness check passed';

  @override
  String selfieFailed(String reason) {
    return 'We couldn\'t verify the selfie: $reason';
  }

  @override
  String get locationBody =>
      'We record where you complete KYC, as the law requires. We use your location once, for this step only.';

  @override
  String get allowLocation => 'Share my location';

  @override
  String get locationDenied =>
      'Location is off. We\'ll record your IP address instead.';

  @override
  String locationDone(String place) {
    return 'Recorded: $place';
  }

  @override
  String get continueWithoutLocation => 'Continue without location';

  @override
  String get occupation => 'Occupation';

  @override
  String get incomeRange => 'Annual income';

  @override
  String get occSalaried => 'Salaried';

  @override
  String get occSelfEmployed => 'Self-employed';

  @override
  String get occBusiness => 'Business';

  @override
  String get occProfessional => 'Professional';

  @override
  String get occStudent => 'Student';

  @override
  String get occRetired => 'Retired';

  @override
  String get occHomemaker => 'Homemaker';

  @override
  String get incBelow1l => 'Below ₹1 lakh';

  @override
  String get inc1l5l => '₹1–5 lakh';

  @override
  String get inc5l10l => '₹5–10 lakh';

  @override
  String get inc10l25l => '₹10–25 lakh';

  @override
  String get inc25l1cr => '₹25 lakh – ₹1 crore';

  @override
  String get incAbove1cr => 'Above ₹1 crore';

  @override
  String get bankBody =>
      'Add a savings or current account in your own name. We send ₹1 to check the name matches your PAN.';

  @override
  String get confirmAccountNumber => 'Re-enter account number';

  @override
  String get errAccount => 'Enter 9–18 digits.';

  @override
  String get errAccountMatch => 'The account numbers don\'t match.';

  @override
  String get errIfsc => 'Enter a valid IFSC, like HDFC0001234.';

  @override
  String get verifyBank => 'Verify bank account';

  @override
  String nameMismatch(String bank, String pan) {
    return 'Name at bank ($bank) doesn\'t match your PAN ($pan). Add an account in your own name.';
  }

  @override
  String get kycSubmit => 'Submit for review';

  @override
  String get kycDeclaration =>
      'I confirm the details are mine and correct, and I\'m not acting for anyone else.';

  @override
  String get kycPendingTitle => 'We\'re reviewing your KYC';

  @override
  String kycSubmittedAt(String date) {
    return 'Submitted $date. Most reviews finish within 24 hours.';
  }

  @override
  String get kycApprovedTitle => 'You\'re verified';

  @override
  String get kycApprovedBody =>
      'You can now deposit INR and crypto, trade, swap and use P2P.';

  @override
  String get depositInrNow => 'Deposit INR';

  @override
  String get kycRejectedTitle => 'We couldn\'t verify you';

  @override
  String get kycRetry => 'Fix and resubmit';

  @override
  String get reKycTitle => 'Time to update your KYC';

  @override
  String reKycBody(String date) {
    return 'We periodically re-verify accounts, as the law requires. Please complete it by $date to keep trading.';
  }

  @override
  String get startReKyc => 'Start re-KYC';

  @override
  String get mockControls => 'Demo controls (mock mode only)';

  @override
  String get mockApprove => 'Approve';

  @override
  String get mockReject => 'Reject';

  @override
  String get mockReKyc => 'Re-KYC due';

  @override
  String get stepDone => 'Done';

  @override
  String get goHome => 'Go to home';
}
