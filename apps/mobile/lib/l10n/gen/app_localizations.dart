import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_hi.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of L10n
/// returned by `L10n.of(context)`.
///
/// Applications need to include `L10n.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'gen/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: L10n.localizationsDelegates,
///   supportedLocales: L10n.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the L10n.supportedLocales
/// property.
abstract class L10n {
  L10n(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static L10n of(BuildContext context) {
    return Localizations.of<L10n>(context, L10n)!;
  }

  static const LocalizationsDelegate<L10n> delegate = _L10nDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        ...GlobalMaterialLocalizations.delegates,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('hi'),
  ];

  /// No description provided for @appName.
  ///
  /// In en, this message translates to:
  /// **'NS Exchange'**
  String get appName;

  /// No description provided for @riskWarning.
  ///
  /// In en, this message translates to:
  /// **'Crypto prices can move sharply. Trade only what you can afford to lose. Crypto assets are unregulated and highly risky.'**
  String get riskWarning;

  /// No description provided for @copyright.
  ///
  /// In en, this message translates to:
  /// **'© NS Exchange · Nuvsera Technology Pvt Ltd'**
  String get copyright;

  /// No description provided for @fiuRegistered.
  ///
  /// In en, this message translates to:
  /// **'Registered with FIU-IND as a Reporting Entity (Reg. No. {regNo})'**
  String fiuRegistered(String regNo);

  /// No description provided for @continueLabel.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get continueLabel;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @close.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get close;

  /// No description provided for @confirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get confirm;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @done.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get done;

  /// No description provided for @back.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get back;

  /// No description provided for @next.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get next;

  /// No description provided for @copy.
  ///
  /// In en, this message translates to:
  /// **'Copy'**
  String get copy;

  /// No description provided for @copied.
  ///
  /// In en, this message translates to:
  /// **'Copied'**
  String get copied;

  /// No description provided for @share.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get share;

  /// No description provided for @search.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get search;

  /// No description provided for @viewAll.
  ///
  /// In en, this message translates to:
  /// **'View all'**
  String get viewAll;

  /// No description provided for @loading.
  ///
  /// In en, this message translates to:
  /// **'Loading…'**
  String get loading;

  /// No description provided for @emptyTitle.
  ///
  /// In en, this message translates to:
  /// **'Nothing here yet'**
  String get emptyTitle;

  /// No description provided for @errorTitle.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong'**
  String get errorTitle;

  /// No description provided for @offlineBanner.
  ///
  /// In en, this message translates to:
  /// **'You\'re offline. Prices and balances may be out of date.'**
  String get offlineBanner;

  /// No description provided for @reconnecting.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting to live prices…'**
  String get reconnecting;

  /// No description provided for @required.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get required;

  /// No description provided for @optional.
  ///
  /// In en, this message translates to:
  /// **'Optional'**
  String get optional;

  /// No description provided for @learnMore.
  ///
  /// In en, this message translates to:
  /// **'Learn more'**
  String get learnMore;

  /// No description provided for @status.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get status;

  /// No description provided for @amount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get amount;

  /// No description provided for @price.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get price;

  /// No description provided for @total.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get total;

  /// No description provided for @fee.
  ///
  /// In en, this message translates to:
  /// **'Fee'**
  String get fee;

  /// No description provided for @gstOnFee.
  ///
  /// In en, this message translates to:
  /// **'18% GST on fee'**
  String get gstOnFee;

  /// No description provided for @tdsEstimated.
  ///
  /// In en, this message translates to:
  /// **'Estimated 1% TDS'**
  String get tdsEstimated;

  /// No description provided for @tdsNote.
  ///
  /// In en, this message translates to:
  /// **'1% TDS (Section 194S) is deducted when you sell crypto for INR. It appears in your TDS statement.'**
  String get tdsNote;

  /// No description provided for @available.
  ///
  /// In en, this message translates to:
  /// **'Available'**
  String get available;

  /// No description provided for @inEscrow.
  ///
  /// In en, this message translates to:
  /// **'In escrow'**
  String get inEscrow;

  /// No description provided for @inOrders.
  ///
  /// In en, this message translates to:
  /// **'In orders'**
  String get inOrders;

  /// No description provided for @buy.
  ///
  /// In en, this message translates to:
  /// **'Buy'**
  String get buy;

  /// No description provided for @sell.
  ///
  /// In en, this message translates to:
  /// **'Sell'**
  String get sell;

  /// No description provided for @max.
  ///
  /// In en, this message translates to:
  /// **'Max'**
  String get max;

  /// No description provided for @date.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get date;

  /// No description provided for @reference.
  ///
  /// In en, this message translates to:
  /// **'Reference'**
  String get reference;

  /// No description provided for @timeIst.
  ///
  /// In en, this message translates to:
  /// **'Times are in IST'**
  String get timeIst;

  /// No description provided for @sessionExpired.
  ///
  /// In en, this message translates to:
  /// **'Your session ended. Please log in again.'**
  String get sessionExpired;

  /// No description provided for @idleLocked.
  ///
  /// In en, this message translates to:
  /// **'For your security we locked this screen after 15 minutes of inactivity.'**
  String get idleLocked;

  /// No description provided for @rootWarningTitle.
  ///
  /// In en, this message translates to:
  /// **'This device may be rooted or jailbroken'**
  String get rootWarningTitle;

  /// No description provided for @rootWarningBody.
  ///
  /// In en, this message translates to:
  /// **'Apps on modified devices are easier to attack. Your account and funds are safer on a device with the original operating system. You can continue, but we recommend you don\'t trade or withdraw from this device.'**
  String get rootWarningBody;

  /// No description provided for @rootWarningContinue.
  ///
  /// In en, this message translates to:
  /// **'I understand, continue'**
  String get rootWarningContinue;

  /// No description provided for @updateRequiredTitle.
  ///
  /// In en, this message translates to:
  /// **'Update required'**
  String get updateRequiredTitle;

  /// No description provided for @updateRequiredBody.
  ///
  /// In en, this message translates to:
  /// **'This version of NS Exchange is no longer supported. Please update from the store to continue.'**
  String get updateRequiredBody;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @navMarkets.
  ///
  /// In en, this message translates to:
  /// **'Markets'**
  String get navMarkets;

  /// No description provided for @navTrade.
  ///
  /// In en, this message translates to:
  /// **'Trade'**
  String get navTrade;

  /// No description provided for @navP2p.
  ///
  /// In en, this message translates to:
  /// **'P2P'**
  String get navP2p;

  /// No description provided for @navWallet.
  ///
  /// In en, this message translates to:
  /// **'Wallet'**
  String get navWallet;

  /// No description provided for @account.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get account;

  /// No description provided for @notifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notifications;

  /// No description provided for @comingSoonTitle.
  ///
  /// In en, this message translates to:
  /// **'NS Exchange is coming soon'**
  String get comingSoonTitle;

  /// No description provided for @comingSoonSub.
  ///
  /// In en, this message translates to:
  /// **'India\'s compliant crypto exchange. Launching 19 February 2027.'**
  String get comingSoonSub;

  /// No description provided for @launchTime.
  ///
  /// In en, this message translates to:
  /// **'Launch time: 10:00 AM IST'**
  String get launchTime;

  /// No description provided for @countdownDays.
  ///
  /// In en, this message translates to:
  /// **'Days'**
  String get countdownDays;

  /// No description provided for @countdownHours.
  ///
  /// In en, this message translates to:
  /// **'Hours'**
  String get countdownHours;

  /// No description provided for @countdownMinutes.
  ///
  /// In en, this message translates to:
  /// **'Minutes'**
  String get countdownMinutes;

  /// No description provided for @countdownSeconds.
  ///
  /// In en, this message translates to:
  /// **'Seconds'**
  String get countdownSeconds;

  /// No description provided for @countdownLabel.
  ///
  /// In en, this message translates to:
  /// **'{days} days, {hours} hours, {minutes} minutes and {seconds} seconds until launch'**
  String countdownLabel(
    String days,
    String hours,
    String minutes,
    String seconds,
  );

  /// No description provided for @waitlistTitle.
  ///
  /// In en, this message translates to:
  /// **'Join the waitlist'**
  String get waitlistTitle;

  /// No description provided for @waitlistSub.
  ///
  /// In en, this message translates to:
  /// **'Be first to know when we open. We\'ll only email you about the launch.'**
  String get waitlistSub;

  /// No description provided for @fieldName.
  ///
  /// In en, this message translates to:
  /// **'Full name'**
  String get fieldName;

  /// No description provided for @fieldEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get fieldEmail;

  /// No description provided for @fieldMobileOptional.
  ///
  /// In en, this message translates to:
  /// **'Mobile (optional)'**
  String get fieldMobileOptional;

  /// No description provided for @waitlistConsent.
  ///
  /// In en, this message translates to:
  /// **'I agree to NS Exchange contacting me about the launch, as described in the Privacy Policy.'**
  String get waitlistConsent;

  /// No description provided for @privacyPolicy.
  ///
  /// In en, this message translates to:
  /// **'Privacy Policy'**
  String get privacyPolicy;

  /// No description provided for @joinWaitlist.
  ///
  /// In en, this message translates to:
  /// **'Join waitlist'**
  String get joinWaitlist;

  /// No description provided for @waitlistSuccessTitle.
  ///
  /// In en, this message translates to:
  /// **'You\'re on the list'**
  String get waitlistSuccessTitle;

  /// No description provided for @waitlistSuccessBody.
  ///
  /// In en, this message translates to:
  /// **'We\'ll email {email} when NS Exchange opens.'**
  String waitlistSuccessBody(String email);

  /// No description provided for @waitlistPosition.
  ///
  /// In en, this message translates to:
  /// **'Your place in line: #{position}'**
  String waitlistPosition(String position);

  /// No description provided for @waitlistReferral.
  ///
  /// In en, this message translates to:
  /// **'Your referral code: {code}'**
  String waitlistReferral(String code);

  /// No description provided for @waitlistAlready.
  ///
  /// In en, this message translates to:
  /// **'This email is already on the waitlist.'**
  String get waitlistAlready;

  /// No description provided for @waitlistTooMany.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Please wait a minute and try again.'**
  String get waitlistTooMany;

  /// No description provided for @errName.
  ///
  /// In en, this message translates to:
  /// **'Enter your full name (2–80 characters).'**
  String get errName;

  /// No description provided for @errEmail.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid email address.'**
  String get errEmail;

  /// No description provided for @errMobile.
  ///
  /// In en, this message translates to:
  /// **'Enter a 10-digit Indian mobile number starting with 6–9.'**
  String get errMobile;

  /// No description provided for @errConsent.
  ///
  /// In en, this message translates to:
  /// **'Please accept to join the waitlist.'**
  String get errConsent;

  /// No description provided for @betaLoginLink.
  ///
  /// In en, this message translates to:
  /// **'Have an invite? Beta login'**
  String get betaLoginLink;

  /// No description provided for @betaLoginTitle.
  ///
  /// In en, this message translates to:
  /// **'Beta login'**
  String get betaLoginTitle;

  /// No description provided for @betaLoginSub.
  ///
  /// In en, this message translates to:
  /// **'For invited testers only. Enter the email your invite was sent to and your invite code.'**
  String get betaLoginSub;

  /// No description provided for @inviteCode.
  ///
  /// In en, this message translates to:
  /// **'Invite code'**
  String get inviteCode;

  /// No description provided for @launchedTitle.
  ///
  /// In en, this message translates to:
  /// **'We\'re live!'**
  String get launchedTitle;

  /// No description provided for @login.
  ///
  /// In en, this message translates to:
  /// **'Log in'**
  String get login;

  /// No description provided for @logout.
  ///
  /// In en, this message translates to:
  /// **'Log out'**
  String get logout;

  /// No description provided for @signup.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get signup;

  /// No description provided for @loginTitle.
  ///
  /// In en, this message translates to:
  /// **'Welcome back'**
  String get loginTitle;

  /// No description provided for @signupTitle.
  ///
  /// In en, this message translates to:
  /// **'Create your account'**
  String get signupTitle;

  /// No description provided for @emailOrMobile.
  ///
  /// In en, this message translates to:
  /// **'Email or mobile number'**
  String get emailOrMobile;

  /// No description provided for @password.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get password;

  /// No description provided for @showPassword.
  ///
  /// In en, this message translates to:
  /// **'Show password'**
  String get showPassword;

  /// No description provided for @hidePassword.
  ///
  /// In en, this message translates to:
  /// **'Hide password'**
  String get hidePassword;

  /// No description provided for @forgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot password?'**
  String get forgotPassword;

  /// No description provided for @forgotPasswordBody.
  ///
  /// In en, this message translates to:
  /// **'Reset your password from the login page at nsexchange.com, or email support from your registered address. You\'ll need a one-time code and your authenticator app. Crypto withdrawals pause for 24 hours after a reset.'**
  String get forgotPasswordBody;

  /// No description provided for @noAccount.
  ///
  /// In en, this message translates to:
  /// **'New to NS Exchange? Create account'**
  String get noAccount;

  /// No description provided for @haveAccount.
  ///
  /// In en, this message translates to:
  /// **'Already have an account? Log in'**
  String get haveAccount;

  /// No description provided for @orContinueWith.
  ///
  /// In en, this message translates to:
  /// **'or'**
  String get orContinueWith;

  /// No description provided for @continueGoogle.
  ///
  /// In en, this message translates to:
  /// **'Continue with Google'**
  String get continueGoogle;

  /// No description provided for @continueApple.
  ///
  /// In en, this message translates to:
  /// **'Sign in with Apple'**
  String get continueApple;

  /// No description provided for @passwordRules.
  ///
  /// In en, this message translates to:
  /// **'At least 10 characters, with upper and lower case letters, a number and a symbol.'**
  String get passwordRules;

  /// No description provided for @errPassword.
  ///
  /// In en, this message translates to:
  /// **'Use at least 10 characters, with upper and lower case letters, a number and a symbol.'**
  String get errPassword;

  /// No description provided for @errIdentifier.
  ///
  /// In en, this message translates to:
  /// **'Enter an email or a 10-digit mobile number.'**
  String get errIdentifier;

  /// No description provided for @acceptTerms.
  ///
  /// In en, this message translates to:
  /// **'I accept the Terms of Use and Privacy Policy.'**
  String get acceptTerms;

  /// No description provided for @acceptRisk.
  ///
  /// In en, this message translates to:
  /// **'I have read the Risk Disclosure and understand crypto is high risk.'**
  String get acceptRisk;

  /// No description provided for @errAccept.
  ///
  /// In en, this message translates to:
  /// **'Please accept to continue.'**
  String get errAccept;

  /// No description provided for @otpTitle.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit code'**
  String get otpTitle;

  /// No description provided for @otpSentTo.
  ///
  /// In en, this message translates to:
  /// **'We sent a code to {target}.'**
  String otpSentTo(String target);

  /// No description provided for @otpCode.
  ///
  /// In en, this message translates to:
  /// **'One-time code'**
  String get otpCode;

  /// No description provided for @resendCode.
  ///
  /// In en, this message translates to:
  /// **'Resend code'**
  String get resendCode;

  /// No description provided for @resendIn.
  ///
  /// In en, this message translates to:
  /// **'Resend in {seconds}s'**
  String resendIn(String seconds);

  /// No description provided for @codeResent.
  ///
  /// In en, this message translates to:
  /// **'A new code is on its way.'**
  String get codeResent;

  /// No description provided for @totpTitle.
  ///
  /// In en, this message translates to:
  /// **'Authenticator code'**
  String get totpTitle;

  /// No description provided for @totpSub.
  ///
  /// In en, this message translates to:
  /// **'Open your authenticator app and enter the 6-digit code for NS Exchange.'**
  String get totpSub;

  /// No description provided for @errCode.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit code.'**
  String get errCode;

  /// No description provided for @newDeviceNotice.
  ///
  /// In en, this message translates to:
  /// **'New device: we\'ve emailed you about this login. If it wasn\'t you, change your password straight away.'**
  String get newDeviceNotice;

  /// No description provided for @demoHint.
  ///
  /// In en, this message translates to:
  /// **'Demo mode: use demo@nsexchange.test / Demo@12345, and 123456 for every code.'**
  String get demoHint;

  /// No description provided for @twoFaSetupTitle.
  ///
  /// In en, this message translates to:
  /// **'Set up two-factor authentication'**
  String get twoFaSetupTitle;

  /// No description provided for @twoFaSetupSub.
  ///
  /// In en, this message translates to:
  /// **'2FA is required for every NS Exchange account. Scan this QR code with Google Authenticator, Microsoft Authenticator or Authy.'**
  String get twoFaSetupSub;

  /// No description provided for @twoFaManualKey.
  ///
  /// In en, this message translates to:
  /// **'Can\'t scan? Enter this key manually:'**
  String get twoFaManualKey;

  /// No description provided for @twoFaOpenApp.
  ///
  /// In en, this message translates to:
  /// **'Open authenticator app'**
  String get twoFaOpenApp;

  /// No description provided for @twoFaEnterCode.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit code from the app to finish.'**
  String get twoFaEnterCode;

  /// No description provided for @twoFaEnable.
  ///
  /// In en, this message translates to:
  /// **'Turn on 2FA'**
  String get twoFaEnable;

  /// No description provided for @backupCodesTitle.
  ///
  /// In en, this message translates to:
  /// **'Save your backup codes'**
  String get backupCodesTitle;

  /// No description provided for @backupCodesSub.
  ///
  /// In en, this message translates to:
  /// **'Each code works once if you lose your phone. Store them offline, somewhere safe. We won\'t show them again.'**
  String get backupCodesSub;

  /// No description provided for @backupCodesSaved.
  ///
  /// In en, this message translates to:
  /// **'I\'ve saved my backup codes'**
  String get backupCodesSaved;

  /// No description provided for @reauthTitle.
  ///
  /// In en, this message translates to:
  /// **'Confirm it\'s you'**
  String get reauthTitle;

  /// No description provided for @reauthSub.
  ///
  /// In en, this message translates to:
  /// **'Enter your authenticator code to continue.'**
  String get reauthSub;

  /// No description provided for @reauthWithPassword.
  ///
  /// In en, this message translates to:
  /// **'Enter your password and authenticator code to continue.'**
  String get reauthWithPassword;

  /// No description provided for @emailSmsCode.
  ///
  /// In en, this message translates to:
  /// **'Email/SMS code'**
  String get emailSmsCode;

  /// No description provided for @sendCode.
  ///
  /// In en, this message translates to:
  /// **'Send code'**
  String get sendCode;

  /// No description provided for @unlockTitle.
  ///
  /// In en, this message translates to:
  /// **'NS Exchange is locked'**
  String get unlockTitle;

  /// No description provided for @unlockSub.
  ///
  /// In en, this message translates to:
  /// **'Unlock with your fingerprint, face or device PIN.'**
  String get unlockSub;

  /// No description provided for @unlock.
  ///
  /// In en, this message translates to:
  /// **'Unlock'**
  String get unlock;

  /// No description provided for @unlockReason.
  ///
  /// In en, this message translates to:
  /// **'Unlock NS Exchange'**
  String get unlockReason;

  /// No description provided for @biometricToggle.
  ///
  /// In en, this message translates to:
  /// **'Biometric unlock'**
  String get biometricToggle;

  /// No description provided for @biometricToggleSub.
  ///
  /// In en, this message translates to:
  /// **'Ask for fingerprint or Face ID when you open the app.'**
  String get biometricToggleSub;

  /// No description provided for @biometricUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Biometric unlock isn\'t set up on this device.'**
  String get biometricUnavailable;

  /// No description provided for @usePasswordInstead.
  ///
  /// In en, this message translates to:
  /// **'Log out and use password'**
  String get usePasswordInstead;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @theme.
  ///
  /// In en, this message translates to:
  /// **'Theme'**
  String get theme;

  /// No description provided for @themeDark.
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get themeDark;

  /// No description provided for @themeLight.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get themeLight;

  /// No description provided for @themeSystem.
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get themeSystem;

  /// No description provided for @errPasswordEmpty.
  ///
  /// In en, this message translates to:
  /// **'Enter your password.'**
  String get errPasswordEmpty;

  /// No description provided for @confirmPassword.
  ///
  /// In en, this message translates to:
  /// **'Confirm password'**
  String get confirmPassword;

  /// No description provided for @errPasswordMatch.
  ///
  /// In en, this message translates to:
  /// **'Passwords do not match.'**
  String get errPasswordMatch;

  /// No description provided for @navMore.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get navMore;

  /// No description provided for @pushPermissionTitle.
  ///
  /// In en, this message translates to:
  /// **'Get order and security alerts'**
  String get pushPermissionTitle;

  /// No description provided for @pushPermissionBody.
  ///
  /// In en, this message translates to:
  /// **'We\'ll tell you when orders fill, deposits arrive and someone logs in from a new device. Alerts never contain codes or balances.'**
  String get pushPermissionBody;

  /// No description provided for @kycRequiredTitle.
  ///
  /// In en, this message translates to:
  /// **'Complete KYC to continue'**
  String get kycRequiredTitle;

  /// No description provided for @kycRequiredBody.
  ///
  /// In en, this message translates to:
  /// **'Verify your identity to trade, deposit and withdraw. It takes about 5 minutes.'**
  String get kycRequiredBody;

  /// No description provided for @kycPendingBody.
  ///
  /// In en, this message translates to:
  /// **'Your KYC is under review. Most applications are reviewed within 24 hours.'**
  String get kycPendingBody;

  /// No description provided for @startKyc.
  ///
  /// In en, this message translates to:
  /// **'Start KYC'**
  String get startKyc;

  /// No description provided for @viewKyc.
  ///
  /// In en, this message translates to:
  /// **'View KYC status'**
  String get viewKyc;

  /// No description provided for @loginRequiredTitle.
  ///
  /// In en, this message translates to:
  /// **'Log in to continue'**
  String get loginRequiredTitle;

  /// No description provided for @loginRequiredBody.
  ///
  /// In en, this message translates to:
  /// **'Create a free account or log in to use this feature.'**
  String get loginRequiredBody;

  /// No description provided for @marketsInr.
  ///
  /// In en, this message translates to:
  /// **'INR'**
  String get marketsInr;

  /// No description provided for @marketsUsdt.
  ///
  /// In en, this message translates to:
  /// **'USDT'**
  String get marketsUsdt;

  /// No description provided for @marketsFavourites.
  ///
  /// In en, this message translates to:
  /// **'Favourites'**
  String get marketsFavourites;

  /// No description provided for @searchCoins.
  ///
  /// In en, this message translates to:
  /// **'Search coins'**
  String get searchCoins;

  /// No description provided for @sortBy.
  ///
  /// In en, this message translates to:
  /// **'Sort by'**
  String get sortBy;

  /// No description provided for @sortVolume.
  ///
  /// In en, this message translates to:
  /// **'Volume'**
  String get sortVolume;

  /// No description provided for @sortChange.
  ///
  /// In en, this message translates to:
  /// **'24h change'**
  String get sortChange;

  /// No description provided for @sortPrice.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get sortPrice;

  /// No description provided for @sortName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get sortName;

  /// No description provided for @pair.
  ///
  /// In en, this message translates to:
  /// **'Pair'**
  String get pair;

  /// No description provided for @lastPrice.
  ///
  /// In en, this message translates to:
  /// **'Last price'**
  String get lastPrice;

  /// No description provided for @change24h.
  ///
  /// In en, this message translates to:
  /// **'24h change'**
  String get change24h;

  /// No description provided for @high24h.
  ///
  /// In en, this message translates to:
  /// **'24h high'**
  String get high24h;

  /// No description provided for @low24h.
  ///
  /// In en, this message translates to:
  /// **'24h low'**
  String get low24h;

  /// No description provided for @volume24h.
  ///
  /// In en, this message translates to:
  /// **'24h volume'**
  String get volume24h;

  /// No description provided for @addFavourite.
  ///
  /// In en, this message translates to:
  /// **'Add {pair} to favourites'**
  String addFavourite(String pair);

  /// No description provided for @removeFavourite.
  ///
  /// In en, this message translates to:
  /// **'Remove {pair} from favourites'**
  String removeFavourite(String pair);

  /// No description provided for @noFavourites.
  ///
  /// In en, this message translates to:
  /// **'No favourites yet. Tap the star on any pair to add it here.'**
  String get noFavourites;

  /// No description provided for @noResults.
  ///
  /// In en, this message translates to:
  /// **'No coins match \"{query}\".'**
  String noResults(String query);

  /// No description provided for @priceA11y.
  ///
  /// In en, this message translates to:
  /// **'{pair}, price {price}, {change} in 24 hours'**
  String priceA11y(String pair, String price, String change);

  /// No description provided for @homeGreeting.
  ///
  /// In en, this message translates to:
  /// **'Hello, {name}'**
  String homeGreeting(String name);

  /// No description provided for @homeGuest.
  ///
  /// In en, this message translates to:
  /// **'India\'s compliant crypto exchange'**
  String get homeGuest;

  /// No description provided for @portfolioValue.
  ///
  /// In en, this message translates to:
  /// **'Estimated portfolio value'**
  String get portfolioValue;

  /// No description provided for @hideBalances.
  ///
  /// In en, this message translates to:
  /// **'Hide balances'**
  String get hideBalances;

  /// No description provided for @showBalances.
  ///
  /// In en, this message translates to:
  /// **'Show balances'**
  String get showBalances;

  /// No description provided for @deposit.
  ///
  /// In en, this message translates to:
  /// **'Deposit'**
  String get deposit;

  /// No description provided for @withdraw.
  ///
  /// In en, this message translates to:
  /// **'Withdraw'**
  String get withdraw;

  /// No description provided for @swap.
  ///
  /// In en, this message translates to:
  /// **'Swap'**
  String get swap;

  /// No description provided for @sellToBank.
  ///
  /// In en, this message translates to:
  /// **'Sell to bank'**
  String get sellToBank;

  /// No description provided for @otc.
  ///
  /// In en, this message translates to:
  /// **'OTC desk'**
  String get otc;

  /// No description provided for @history.
  ///
  /// In en, this message translates to:
  /// **'History'**
  String get history;

  /// No description provided for @help.
  ///
  /// In en, this message translates to:
  /// **'Help'**
  String get help;

  /// No description provided for @announcements.
  ///
  /// In en, this message translates to:
  /// **'Announcements'**
  String get announcements;

  /// No description provided for @news.
  ///
  /// In en, this message translates to:
  /// **'News'**
  String get news;

  /// No description provided for @fees.
  ///
  /// In en, this message translates to:
  /// **'Fees'**
  String get fees;

  /// No description provided for @faq.
  ///
  /// In en, this message translates to:
  /// **'FAQ'**
  String get faq;

  /// No description provided for @contactUs.
  ///
  /// In en, this message translates to:
  /// **'Contact us'**
  String get contactUs;

  /// No description provided for @topMovers.
  ///
  /// In en, this message translates to:
  /// **'Top movers'**
  String get topMovers;

  /// No description provided for @quickActions.
  ///
  /// In en, this message translates to:
  /// **'Quick actions'**
  String get quickActions;

  /// No description provided for @seeMarkets.
  ///
  /// In en, this message translates to:
  /// **'See all markets'**
  String get seeMarkets;

  /// No description provided for @chart.
  ///
  /// In en, this message translates to:
  /// **'Chart'**
  String get chart;

  /// No description provided for @orderBook.
  ///
  /// In en, this message translates to:
  /// **'Order book'**
  String get orderBook;

  /// No description provided for @recentTrades.
  ///
  /// In en, this message translates to:
  /// **'Recent trades'**
  String get recentTrades;

  /// No description provided for @openOrders.
  ///
  /// In en, this message translates to:
  /// **'Open orders'**
  String get openOrders;

  /// No description provided for @orderHistory.
  ///
  /// In en, this message translates to:
  /// **'Order history'**
  String get orderHistory;

  /// No description provided for @limit.
  ///
  /// In en, this message translates to:
  /// **'Limit'**
  String get limit;

  /// No description provided for @market.
  ///
  /// In en, this message translates to:
  /// **'Market'**
  String get market;

  /// No description provided for @stopLimit.
  ///
  /// In en, this message translates to:
  /// **'Stop-limit'**
  String get stopLimit;

  /// No description provided for @stopPrice.
  ///
  /// In en, this message translates to:
  /// **'Stop price'**
  String get stopPrice;

  /// No description provided for @limitPrice.
  ///
  /// In en, this message translates to:
  /// **'Limit price'**
  String get limitPrice;

  /// No description provided for @marketPriceHint.
  ///
  /// In en, this message translates to:
  /// **'Best available market price'**
  String get marketPriceHint;

  /// No description provided for @quantity.
  ///
  /// In en, this message translates to:
  /// **'Amount ({asset})'**
  String quantity(String asset);

  /// No description provided for @spendTotal.
  ///
  /// In en, this message translates to:
  /// **'Total ({asset})'**
  String spendTotal(String asset);

  /// No description provided for @percentOfBalance.
  ///
  /// In en, this message translates to:
  /// **'{percent}% of available balance'**
  String percentOfBalance(String percent);

  /// No description provided for @buyAsset.
  ///
  /// In en, this message translates to:
  /// **'Buy {asset}'**
  String buyAsset(String asset);

  /// No description provided for @sellAsset.
  ///
  /// In en, this message translates to:
  /// **'Sell {asset}'**
  String sellAsset(String asset);

  /// No description provided for @estFee.
  ///
  /// In en, this message translates to:
  /// **'Est. fee ({rate})'**
  String estFee(String rate);

  /// No description provided for @youReceiveEst.
  ///
  /// In en, this message translates to:
  /// **'You receive (est.)'**
  String get youReceiveEst;

  /// No description provided for @confirmOrderTitle.
  ///
  /// In en, this message translates to:
  /// **'Confirm order'**
  String get confirmOrderTitle;

  /// No description provided for @orderPlaced.
  ///
  /// In en, this message translates to:
  /// **'Order placed'**
  String get orderPlaced;

  /// No description provided for @orderFilled.
  ///
  /// In en, this message translates to:
  /// **'Order filled'**
  String get orderFilled;

  /// No description provided for @orderCancelled.
  ///
  /// In en, this message translates to:
  /// **'Order cancelled'**
  String get orderCancelled;

  /// No description provided for @cancelOrder.
  ///
  /// In en, this message translates to:
  /// **'Cancel order'**
  String get cancelOrder;

  /// No description provided for @cancelOrderA11y.
  ///
  /// In en, this message translates to:
  /// **'Cancel {side} order for {qty} at {price}'**
  String cancelOrderA11y(String side, String qty, String price);

  /// No description provided for @noOpenOrders.
  ///
  /// In en, this message translates to:
  /// **'No open orders'**
  String get noOpenOrders;

  /// No description provided for @noOrderHistory.
  ///
  /// In en, this message translates to:
  /// **'No past orders yet'**
  String get noOrderHistory;

  /// No description provided for @filled.
  ///
  /// In en, this message translates to:
  /// **'Filled'**
  String get filled;

  /// No description provided for @side.
  ///
  /// In en, this message translates to:
  /// **'Side'**
  String get side;

  /// No description provided for @type.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get type;

  /// No description provided for @errAmount.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid amount.'**
  String get errAmount;

  /// No description provided for @errPrice.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid price.'**
  String get errPrice;

  /// No description provided for @errInsufficient.
  ///
  /// In en, this message translates to:
  /// **'Not enough {asset} available.'**
  String errInsufficient(String asset);

  /// No description provided for @errMinNotional.
  ///
  /// In en, this message translates to:
  /// **'Minimum order value is {min}.'**
  String errMinNotional(String min);

  /// No description provided for @errMinQty.
  ///
  /// In en, this message translates to:
  /// **'Minimum amount is {min}.'**
  String errMinQty(String min);

  /// No description provided for @selectPair.
  ///
  /// In en, this message translates to:
  /// **'Select pair'**
  String get selectPair;

  /// No description provided for @spread.
  ///
  /// In en, this message translates to:
  /// **'Spread'**
  String get spread;

  /// No description provided for @depthA11y.
  ///
  /// In en, this message translates to:
  /// **'{side} {qty} at {price}'**
  String depthA11y(String side, String qty, String price);

  /// No description provided for @bids.
  ///
  /// In en, this message translates to:
  /// **'Bids'**
  String get bids;

  /// No description provided for @asks.
  ///
  /// In en, this message translates to:
  /// **'Asks'**
  String get asks;

  /// No description provided for @time.
  ///
  /// In en, this message translates to:
  /// **'Time'**
  String get time;

  /// No description provided for @statusOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get statusOpen;

  /// No description provided for @statusPartial.
  ///
  /// In en, this message translates to:
  /// **'Partly filled'**
  String get statusPartial;

  /// No description provided for @statusFilled.
  ///
  /// In en, this message translates to:
  /// **'Filled'**
  String get statusFilled;

  /// No description provided for @statusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get statusCancelled;

  /// No description provided for @statusRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get statusRejected;

  /// No description provided for @statusTriggered.
  ///
  /// In en, this message translates to:
  /// **'Triggered'**
  String get statusTriggered;

  /// No description provided for @chartUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Chart unavailable'**
  String get chartUnavailable;

  /// No description provided for @walletTitle.
  ///
  /// In en, this message translates to:
  /// **'Wallet'**
  String get walletTitle;

  /// No description provided for @totalValue.
  ///
  /// In en, this message translates to:
  /// **'Total value'**
  String get totalValue;

  /// No description provided for @assets.
  ///
  /// In en, this message translates to:
  /// **'Assets'**
  String get assets;

  /// No description provided for @hideZero.
  ///
  /// In en, this message translates to:
  /// **'Hide zero balances'**
  String get hideZero;

  /// No description provided for @escrowExplain.
  ///
  /// In en, this message translates to:
  /// **'In escrow: locked for open P2P orders until they complete or are cancelled.'**
  String get escrowExplain;

  /// No description provided for @inOrdersExplain.
  ///
  /// In en, this message translates to:
  /// **'In orders: reserved for your open spot orders.'**
  String get inOrdersExplain;

  /// No description provided for @noBalances.
  ///
  /// In en, this message translates to:
  /// **'No balances yet. Deposit INR to get started.'**
  String get noBalances;

  /// No description provided for @inrDepositTitle.
  ///
  /// In en, this message translates to:
  /// **'Deposit INR'**
  String get inrDepositTitle;

  /// No description provided for @inrDepositIntro.
  ///
  /// In en, this message translates to:
  /// **'Transfer by IMPS, NEFT or RTGS to the account below. Use only your verified bank account:'**
  String get inrDepositIntro;

  /// No description provided for @thirdPartyWarning.
  ///
  /// In en, this message translates to:
  /// **'Payments from any other person\'s account, including family members, will be refunded within 7 working days, minus bank charges. Never mention crypto in the payment remarks.'**
  String get thirdPartyWarning;

  /// No description provided for @beneficiary.
  ///
  /// In en, this message translates to:
  /// **'Beneficiary'**
  String get beneficiary;

  /// No description provided for @accountNumber.
  ///
  /// In en, this message translates to:
  /// **'Account number'**
  String get accountNumber;

  /// No description provided for @ifsc.
  ///
  /// In en, this message translates to:
  /// **'IFSC'**
  String get ifsc;

  /// No description provided for @bank.
  ///
  /// In en, this message translates to:
  /// **'Bank'**
  String get bank;

  /// No description provided for @modes.
  ///
  /// In en, this message translates to:
  /// **'Modes'**
  String get modes;

  /// No description provided for @minDeposit.
  ///
  /// In en, this message translates to:
  /// **'Minimum deposit'**
  String get minDeposit;

  /// No description provided for @yourBank.
  ///
  /// In en, this message translates to:
  /// **'Your verified bank'**
  String get yourBank;

  /// No description provided for @reportDeposit.
  ///
  /// In en, this message translates to:
  /// **'Already paid? Report your transfer'**
  String get reportDeposit;

  /// No description provided for @reportDepositSub.
  ///
  /// In en, this message translates to:
  /// **'Enter the UTR / reference number from your bank so we can match it faster.'**
  String get reportDepositSub;

  /// No description provided for @utr.
  ///
  /// In en, this message translates to:
  /// **'UTR / reference number'**
  String get utr;

  /// No description provided for @errUtr.
  ///
  /// In en, this message translates to:
  /// **'Enter the 12–22 character UTR from your bank.'**
  String get errUtr;

  /// No description provided for @depositReported.
  ///
  /// In en, this message translates to:
  /// **'Thanks. We\'ll credit your wallet once the transfer is matched.'**
  String get depositReported;

  /// No description provided for @submit.
  ///
  /// In en, this message translates to:
  /// **'Submit'**
  String get submit;

  /// No description provided for @inrWithdrawTitle.
  ///
  /// In en, this message translates to:
  /// **'Withdraw INR'**
  String get inrWithdrawTitle;

  /// No description provided for @withdrawTo.
  ///
  /// In en, this message translates to:
  /// **'Withdraw to'**
  String get withdrawTo;

  /// No description provided for @withdrawFee.
  ///
  /// In en, this message translates to:
  /// **'Withdrawal fee'**
  String get withdrawFee;

  /// No description provided for @minAmount.
  ///
  /// In en, this message translates to:
  /// **'Minimum'**
  String get minAmount;

  /// No description provided for @dailyLimit.
  ///
  /// In en, this message translates to:
  /// **'Daily limit'**
  String get dailyLimit;

  /// No description provided for @processingTime.
  ///
  /// In en, this message translates to:
  /// **'Processing time'**
  String get processingTime;

  /// No description provided for @youWillReceive.
  ///
  /// In en, this message translates to:
  /// **'You will receive'**
  String get youWillReceive;

  /// No description provided for @withdrawalSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Withdrawal submitted. We\'ll notify you when it\'s sent.'**
  String get withdrawalSubmitted;

  /// No description provided for @otpSendTo.
  ///
  /// In en, this message translates to:
  /// **'Send a code to your email'**
  String get otpSendTo;

  /// No description provided for @codeSent.
  ///
  /// In en, this message translates to:
  /// **'Code sent'**
  String get codeSent;

  /// No description provided for @cryptoDepositTitle.
  ///
  /// In en, this message translates to:
  /// **'Deposit {asset}'**
  String cryptoDepositTitle(String asset);

  /// No description provided for @network.
  ///
  /// In en, this message translates to:
  /// **'Network'**
  String get network;

  /// No description provided for @address.
  ///
  /// In en, this message translates to:
  /// **'Address'**
  String get address;

  /// No description provided for @memo.
  ///
  /// In en, this message translates to:
  /// **'Memo / tag'**
  String get memo;

  /// No description provided for @memoWarning.
  ///
  /// In en, this message translates to:
  /// **'This network needs the {label} as well as the address. Deposits without it may be lost.'**
  String memoWarning(String label);

  /// No description provided for @networkWarning.
  ///
  /// In en, this message translates to:
  /// **'Send only {asset} on the {network} network to this address. Other coins or networks will be lost.'**
  String networkWarning(String asset, String network);

  /// No description provided for @confirmationsNeeded.
  ///
  /// In en, this message translates to:
  /// **'Credited after {count} network confirmations.'**
  String confirmationsNeeded(String count);

  /// No description provided for @shareAddress.
  ///
  /// In en, this message translates to:
  /// **'Share address'**
  String get shareAddress;

  /// No description provided for @cryptoWithdrawTitle.
  ///
  /// In en, this message translates to:
  /// **'Withdraw {asset}'**
  String cryptoWithdrawTitle(String asset);

  /// No description provided for @pasteAddress.
  ///
  /// In en, this message translates to:
  /// **'Paste'**
  String get pasteAddress;

  /// No description provided for @fromWhitelist.
  ///
  /// In en, this message translates to:
  /// **'Saved addresses'**
  String get fromWhitelist;

  /// No description provided for @errAddress.
  ///
  /// In en, this message translates to:
  /// **'This is not a valid {network} address.'**
  String errAddress(String network);

  /// No description provided for @networkFee.
  ///
  /// In en, this message translates to:
  /// **'Network fee'**
  String get networkFee;

  /// No description provided for @travelRuleTitle.
  ///
  /// In en, this message translates to:
  /// **'Where is this going?'**
  String get travelRuleTitle;

  /// No description provided for @travelRuleSub.
  ///
  /// In en, this message translates to:
  /// **'Indian law (the FATF Travel Rule) requires us to record who receives crypto you send.'**
  String get travelRuleSub;

  /// No description provided for @toExchange.
  ///
  /// In en, this message translates to:
  /// **'Another exchange'**
  String get toExchange;

  /// No description provided for @toSelfHosted.
  ///
  /// In en, this message translates to:
  /// **'My own wallet'**
  String get toSelfHosted;

  /// No description provided for @exchangeName.
  ///
  /// In en, this message translates to:
  /// **'Exchange'**
  String get exchangeName;

  /// No description provided for @beneficiaryName.
  ///
  /// In en, this message translates to:
  /// **'Account holder\'s name at that exchange'**
  String get beneficiaryName;

  /// No description provided for @errRequired.
  ///
  /// In en, this message translates to:
  /// **'This is required.'**
  String get errRequired;

  /// No description provided for @selfHostedDeclaration.
  ///
  /// In en, this message translates to:
  /// **'I declare that I own and control this wallet, and I am not sending to someone else.'**
  String get selfHostedDeclaration;

  /// No description provided for @ownershipProof.
  ///
  /// In en, this message translates to:
  /// **'Proof of ownership'**
  String get ownershipProof;

  /// No description provided for @proofSignature.
  ///
  /// In en, this message translates to:
  /// **'Signed message'**
  String get proofSignature;

  /// No description provided for @proofScreenshot.
  ///
  /// In en, this message translates to:
  /// **'Screenshot'**
  String get proofScreenshot;

  /// No description provided for @signThisMessage.
  ///
  /// In en, this message translates to:
  /// **'Sign this message in your wallet app and paste the signature:'**
  String get signThisMessage;

  /// No description provided for @signature.
  ///
  /// In en, this message translates to:
  /// **'Signature'**
  String get signature;

  /// No description provided for @uploadScreenshot.
  ///
  /// In en, this message translates to:
  /// **'Upload a screenshot of your wallet showing this address'**
  String get uploadScreenshot;

  /// No description provided for @chooseImage.
  ///
  /// In en, this message translates to:
  /// **'Choose image'**
  String get chooseImage;

  /// No description provided for @uploaded.
  ///
  /// In en, this message translates to:
  /// **'Uploaded'**
  String get uploaded;

  /// No description provided for @saveToWhitelist.
  ///
  /// In en, this message translates to:
  /// **'Save this address'**
  String get saveToWhitelist;

  /// No description provided for @whitelistLabel.
  ///
  /// In en, this message translates to:
  /// **'Label (e.g. My Ledger)'**
  String get whitelistLabel;

  /// No description provided for @reviewWithdrawal.
  ///
  /// In en, this message translates to:
  /// **'Review withdrawal'**
  String get reviewWithdrawal;

  /// No description provided for @withdrawIrreversible.
  ///
  /// In en, this message translates to:
  /// **'Crypto withdrawals can\'t be reversed. Check the address and network carefully.'**
  String get withdrawIrreversible;

  /// No description provided for @whitelistTitle.
  ///
  /// In en, this message translates to:
  /// **'Saved addresses'**
  String get whitelistTitle;

  /// No description provided for @removeAddress.
  ///
  /// In en, this message translates to:
  /// **'Remove address'**
  String get removeAddress;

  /// No description provided for @noWhitelist.
  ///
  /// In en, this message translates to:
  /// **'No saved addresses'**
  String get noWhitelist;

  /// No description provided for @withdrawDisabled.
  ///
  /// In en, this message translates to:
  /// **'Withdrawals on this network are paused.'**
  String get withdrawDisabled;

  /// No description provided for @depositDisabled.
  ///
  /// In en, this message translates to:
  /// **'Deposits on this network are paused.'**
  String get depositDisabled;

  /// No description provided for @step.
  ///
  /// In en, this message translates to:
  /// **'Step {current} of {total}'**
  String step(String current, String total);

  /// No description provided for @swapTitle.
  ///
  /// In en, this message translates to:
  /// **'Swap'**
  String get swapTitle;

  /// No description provided for @swapSub.
  ///
  /// In en, this message translates to:
  /// **'Convert between INR, USDT, BTC and ETH at a fixed quote.'**
  String get swapSub;

  /// No description provided for @from.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get from;

  /// No description provided for @to.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get to;

  /// No description provided for @youPay.
  ///
  /// In en, this message translates to:
  /// **'You pay'**
  String get youPay;

  /// No description provided for @youGet.
  ///
  /// In en, this message translates to:
  /// **'You get'**
  String get youGet;

  /// No description provided for @switchAssets.
  ///
  /// In en, this message translates to:
  /// **'Switch assets'**
  String get switchAssets;

  /// No description provided for @getQuote.
  ///
  /// In en, this message translates to:
  /// **'Get quote'**
  String get getQuote;

  /// No description provided for @rate.
  ///
  /// In en, this message translates to:
  /// **'Rate'**
  String get rate;

  /// No description provided for @spreadIncluded.
  ///
  /// In en, this message translates to:
  /// **'Spread (included in rate)'**
  String get spreadIncluded;

  /// No description provided for @gst.
  ///
  /// In en, this message translates to:
  /// **'GST'**
  String get gst;

  /// No description provided for @tds.
  ///
  /// In en, this message translates to:
  /// **'TDS (1%)'**
  String get tds;

  /// No description provided for @quoteExpiresIn.
  ///
  /// In en, this message translates to:
  /// **'Quote expires in {seconds}s'**
  String quoteExpiresIn(String seconds);

  /// No description provided for @quoteExpired.
  ///
  /// In en, this message translates to:
  /// **'Quote expired. Refreshing…'**
  String get quoteExpired;

  /// No description provided for @refreshQuote.
  ///
  /// In en, this message translates to:
  /// **'Refresh quote'**
  String get refreshQuote;

  /// No description provided for @confirmSwap.
  ///
  /// In en, this message translates to:
  /// **'Confirm swap'**
  String get confirmSwap;

  /// No description provided for @swapDone.
  ///
  /// In en, this message translates to:
  /// **'Swap complete'**
  String get swapDone;

  /// No description provided for @minSwap.
  ///
  /// In en, this message translates to:
  /// **'Minimum swap is ₹100.'**
  String get minSwap;

  /// No description provided for @sellTitle.
  ///
  /// In en, this message translates to:
  /// **'Sell to bank'**
  String get sellTitle;

  /// No description provided for @sellSub.
  ///
  /// In en, this message translates to:
  /// **'Sell crypto and get INR straight to your verified bank account by IMPS.'**
  String get sellSub;

  /// No description provided for @coin.
  ///
  /// In en, this message translates to:
  /// **'Coin'**
  String get coin;

  /// No description provided for @payoutTo.
  ///
  /// In en, this message translates to:
  /// **'Payout to'**
  String get payoutTo;

  /// No description provided for @grossValue.
  ///
  /// In en, this message translates to:
  /// **'Sale value'**
  String get grossValue;

  /// No description provided for @platformFee.
  ///
  /// In en, this message translates to:
  /// **'Platform fee (0.5%)'**
  String get platformFee;

  /// No description provided for @netPayout.
  ///
  /// In en, this message translates to:
  /// **'You receive in bank'**
  String get netPayout;

  /// No description provided for @sellNow.
  ///
  /// In en, this message translates to:
  /// **'Sell now'**
  String get sellNow;

  /// No description provided for @minSell.
  ///
  /// In en, this message translates to:
  /// **'Minimum sale is ₹500.'**
  String get minSell;

  /// No description provided for @noVerifiedBank.
  ///
  /// In en, this message translates to:
  /// **'Add and verify a bank account in KYC first.'**
  String get noVerifiedBank;

  /// No description provided for @sellReceiptTitle.
  ///
  /// In en, this message translates to:
  /// **'Sale receipt'**
  String get sellReceiptTitle;

  /// No description provided for @sellPaid.
  ///
  /// In en, this message translates to:
  /// **'INR sent to your bank'**
  String get sellPaid;

  /// No description provided for @utrShort.
  ///
  /// In en, this message translates to:
  /// **'UTR'**
  String get utrShort;

  /// No description provided for @orderId.
  ///
  /// In en, this message translates to:
  /// **'Order ID'**
  String get orderId;

  /// No description provided for @downloadReceipt.
  ///
  /// In en, this message translates to:
  /// **'Share receipt'**
  String get downloadReceipt;

  /// No description provided for @p2pTitle.
  ///
  /// In en, this message translates to:
  /// **'P2P'**
  String get p2pTitle;

  /// No description provided for @p2pSub.
  ///
  /// In en, this message translates to:
  /// **'Buy and sell USDT directly with verified merchants. NS Exchange holds the USDT in escrow until payment is confirmed.'**
  String get p2pSub;

  /// No description provided for @buyUsdt.
  ///
  /// In en, this message translates to:
  /// **'Buy USDT'**
  String get buyUsdt;

  /// No description provided for @sellUsdt.
  ///
  /// In en, this message translates to:
  /// **'Sell USDT'**
  String get sellUsdt;

  /// No description provided for @myOrders.
  ///
  /// In en, this message translates to:
  /// **'My orders'**
  String get myOrders;

  /// No description provided for @allMethods.
  ///
  /// In en, this message translates to:
  /// **'All methods'**
  String get allMethods;

  /// No description provided for @amountInr.
  ///
  /// In en, this message translates to:
  /// **'Amount (INR)'**
  String get amountInr;

  /// No description provided for @limitsToday.
  ///
  /// In en, this message translates to:
  /// **'Today: {used} of {limit} used · up to {perOrder} per order'**
  String limitsToday(String used, String limit, String perOrder);

  /// No description provided for @merchantVerified.
  ///
  /// In en, this message translates to:
  /// **'Verified merchant'**
  String get merchantVerified;

  /// No description provided for @online.
  ///
  /// In en, this message translates to:
  /// **'Online'**
  String get online;

  /// No description provided for @offline.
  ///
  /// In en, this message translates to:
  /// **'Offline'**
  String get offline;

  /// No description provided for @tradesCompletion.
  ///
  /// In en, this message translates to:
  /// **'{trades} trades · {rate}% completion'**
  String tradesCompletion(String trades, String rate);

  /// No description provided for @avgRelease.
  ///
  /// In en, this message translates to:
  /// **'Avg. release {minutes} min'**
  String avgRelease(String minutes);

  /// No description provided for @limits.
  ///
  /// In en, this message translates to:
  /// **'Limits'**
  String get limits;

  /// No description provided for @availableQty.
  ///
  /// In en, this message translates to:
  /// **'Available'**
  String get availableQty;

  /// No description provided for @paymentWindow.
  ///
  /// In en, this message translates to:
  /// **'Pay within {minutes} min'**
  String paymentWindow(String minutes);

  /// No description provided for @noOffers.
  ///
  /// In en, this message translates to:
  /// **'No offers match. Try another amount or payment method.'**
  String get noOffers;

  /// No description provided for @offerTitle.
  ///
  /// In en, this message translates to:
  /// **'{side} USDT from {merchant}'**
  String offerTitle(String side, String merchant);

  /// No description provided for @merchantTerms.
  ///
  /// In en, this message translates to:
  /// **'Merchant terms'**
  String get merchantTerms;

  /// No description provided for @payFrom.
  ///
  /// In en, this message translates to:
  /// **'Pay from your own account'**
  String get payFrom;

  /// No description provided for @receiveTo.
  ///
  /// In en, this message translates to:
  /// **'Receive INR in your own account'**
  String get receiveTo;

  /// No description provided for @noPaymentMethods.
  ///
  /// In en, this message translates to:
  /// **'Add a verified UPI ID or bank account first.'**
  String get noPaymentMethods;

  /// No description provided for @addUpi.
  ///
  /// In en, this message translates to:
  /// **'Add UPI ID'**
  String get addUpi;

  /// No description provided for @p2pFee.
  ///
  /// In en, this message translates to:
  /// **'Fee ({pct}%)'**
  String p2pFee(String pct);

  /// No description provided for @youReceiveUsdt.
  ///
  /// In en, this message translates to:
  /// **'You receive'**
  String get youReceiveUsdt;

  /// No description provided for @youSendUsdt.
  ///
  /// In en, this message translates to:
  /// **'You sell'**
  String get youSendUsdt;

  /// No description provided for @createOrder.
  ///
  /// In en, this message translates to:
  /// **'Open order'**
  String get createOrder;

  /// No description provided for @ownAccountRule.
  ///
  /// In en, this message translates to:
  /// **'Pay only from an account in your own KYC name. Payments from anyone else are refunded and may lead to suspension.'**
  String get ownAccountRule;

  /// No description provided for @noCryptoRemarks.
  ///
  /// In en, this message translates to:
  /// **'Never write \'crypto\', \'USDT\' or \'NS Exchange\' in the payment remarks.'**
  String get noCryptoRemarks;

  /// No description provided for @orderTitle.
  ///
  /// In en, this message translates to:
  /// **'P2P order'**
  String get orderTitle;

  /// No description provided for @p2pPending.
  ///
  /// In en, this message translates to:
  /// **'Waiting for payment'**
  String get p2pPending;

  /// No description provided for @p2pPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid · awaiting release'**
  String get p2pPaid;

  /// No description provided for @p2pReleased.
  ///
  /// In en, this message translates to:
  /// **'Completed'**
  String get p2pReleased;

  /// No description provided for @p2pDisputed.
  ///
  /// In en, this message translates to:
  /// **'In dispute'**
  String get p2pDisputed;

  /// No description provided for @p2pCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get p2pCancelled;

  /// No description provided for @p2pExpired.
  ///
  /// In en, this message translates to:
  /// **'Expired'**
  String get p2pExpired;

  /// No description provided for @payWithin.
  ///
  /// In en, this message translates to:
  /// **'Pay within {time}'**
  String payWithin(String time);

  /// No description provided for @buyerPaysWithin.
  ///
  /// In en, this message translates to:
  /// **'Buyer pays within {time}'**
  String buyerPaysWithin(String time);

  /// No description provided for @payTo.
  ///
  /// In en, this message translates to:
  /// **'Pay to'**
  String get payTo;

  /// No description provided for @name.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get name;

  /// No description provided for @upiId.
  ///
  /// In en, this message translates to:
  /// **'UPI ID'**
  String get upiId;

  /// No description provided for @method.
  ///
  /// In en, this message translates to:
  /// **'Method'**
  String get method;

  /// No description provided for @iHavePaid.
  ///
  /// In en, this message translates to:
  /// **'I have paid'**
  String get iHavePaid;

  /// No description provided for @confirmPaidTitle.
  ///
  /// In en, this message translates to:
  /// **'Confirm you\'ve paid'**
  String get confirmPaidTitle;

  /// No description provided for @confirmPaidBody.
  ///
  /// In en, this message translates to:
  /// **'Only confirm after the money has left your account. Marking as paid without paying can lead to account suspension.'**
  String get confirmPaidBody;

  /// No description provided for @cancelP2pTitle.
  ///
  /// In en, this message translates to:
  /// **'Cancel this order?'**
  String get cancelP2pTitle;

  /// No description provided for @cancelP2pBody.
  ///
  /// In en, this message translates to:
  /// **'Don\'t cancel if you\'ve already paid. Frequent cancellations limit your P2P access.'**
  String get cancelP2pBody;

  /// No description provided for @releaseUsdt.
  ///
  /// In en, this message translates to:
  /// **'Release USDT'**
  String get releaseUsdt;

  /// No description provided for @releaseTitle.
  ///
  /// In en, this message translates to:
  /// **'Release {qty} USDT?'**
  String releaseTitle(String qty);

  /// No description provided for @releaseBody.
  ///
  /// In en, this message translates to:
  /// **'Open your bank or UPI app and check that {amount} has arrived from {name}. Never release on a screenshot alone. Release can\'t be undone.'**
  String releaseBody(String amount, String name);

  /// No description provided for @releaseCheck.
  ///
  /// In en, this message translates to:
  /// **'I\'ve checked my account and the money has arrived'**
  String get releaseCheck;

  /// No description provided for @openDispute.
  ///
  /// In en, this message translates to:
  /// **'Open dispute'**
  String get openDispute;

  /// No description provided for @disputeReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get disputeReason;

  /// No description provided for @reasonNotReceived.
  ///
  /// In en, this message translates to:
  /// **'I haven\'t received the payment'**
  String get reasonNotReceived;

  /// No description provided for @reasonNotReleased.
  ///
  /// In en, this message translates to:
  /// **'I paid but USDT wasn\'t released'**
  String get reasonNotReleased;

  /// No description provided for @reasonWrongAmount.
  ///
  /// In en, this message translates to:
  /// **'Wrong amount'**
  String get reasonWrongAmount;

  /// No description provided for @reasonThirdParty.
  ///
  /// In en, this message translates to:
  /// **'Payment from someone else'**
  String get reasonThirdParty;

  /// No description provided for @reasonOther.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get reasonOther;

  /// No description provided for @describeProblem.
  ///
  /// In en, this message translates to:
  /// **'Describe what happened'**
  String get describeProblem;

  /// No description provided for @errDescription.
  ///
  /// In en, this message translates to:
  /// **'Describe what happened (at least 10 characters).'**
  String get errDescription;

  /// No description provided for @disputeOpen.
  ///
  /// In en, this message translates to:
  /// **'Dispute open. Our team replies within 24 hours.'**
  String get disputeOpen;

  /// No description provided for @disputeStatusLabel.
  ///
  /// In en, this message translates to:
  /// **'Dispute: {status}'**
  String disputeStatusLabel(String status);

  /// No description provided for @addEvidence.
  ///
  /// In en, this message translates to:
  /// **'Add evidence'**
  String get addEvidence;

  /// No description provided for @evidenceCount.
  ///
  /// In en, this message translates to:
  /// **'{count} files attached'**
  String evidenceCount(String count);

  /// No description provided for @uploadProof.
  ///
  /// In en, this message translates to:
  /// **'Upload payment proof'**
  String get uploadProof;

  /// No description provided for @chat.
  ///
  /// In en, this message translates to:
  /// **'Chat'**
  String get chat;

  /// No description provided for @typeMessage.
  ///
  /// In en, this message translates to:
  /// **'Type a message'**
  String get typeMessage;

  /// No description provided for @send.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get send;

  /// No description provided for @chatSafety.
  ///
  /// In en, this message translates to:
  /// **'Never share OTPs, passwords or pay to details sent in chat. Payment details are only those shown above.'**
  String get chatSafety;

  /// No description provided for @fromSystem.
  ///
  /// In en, this message translates to:
  /// **'NS Exchange'**
  String get fromSystem;

  /// No description provided for @fromSupport.
  ///
  /// In en, this message translates to:
  /// **'Support'**
  String get fromSupport;

  /// No description provided for @fromCounterparty.
  ///
  /// In en, this message translates to:
  /// **'Counterparty'**
  String get fromCounterparty;

  /// No description provided for @noP2pOrders.
  ///
  /// In en, this message translates to:
  /// **'No P2P orders yet'**
  String get noP2pOrders;

  /// No description provided for @statusUnderReview.
  ///
  /// In en, this message translates to:
  /// **'under review'**
  String get statusUnderReview;

  /// No description provided for @statusResolved.
  ///
  /// In en, this message translates to:
  /// **'resolved'**
  String get statusResolved;

  /// No description provided for @otcTitle.
  ///
  /// In en, this message translates to:
  /// **'OTC desk'**
  String get otcTitle;

  /// No description provided for @otcSub.
  ///
  /// In en, this message translates to:
  /// **'Large trades of ₹25,00,000 or more, priced by our desk and settled from your verified bank account.'**
  String get otcSub;

  /// No description provided for @otcApply.
  ///
  /// In en, this message translates to:
  /// **'Apply for OTC access'**
  String get otcApply;

  /// No description provided for @otcPending.
  ///
  /// In en, this message translates to:
  /// **'Your OTC application is under review. We\'ll email you within 2 working days.'**
  String get otcPending;

  /// No description provided for @expectedVolume.
  ///
  /// In en, this message translates to:
  /// **'Expected monthly volume (INR)'**
  String get expectedVolume;

  /// No description provided for @sourceOfFunds.
  ///
  /// In en, this message translates to:
  /// **'Source of funds'**
  String get sourceOfFunds;

  /// No description provided for @entityType.
  ///
  /// In en, this message translates to:
  /// **'Applying as'**
  String get entityType;

  /// No description provided for @notes.
  ///
  /// In en, this message translates to:
  /// **'Notes'**
  String get notes;

  /// No description provided for @otcRequestQuote.
  ///
  /// In en, this message translates to:
  /// **'Request a quote'**
  String get otcRequestQuote;

  /// No description provided for @otcAmountCurrency.
  ///
  /// In en, this message translates to:
  /// **'Amount in'**
  String get otcAmountCurrency;

  /// No description provided for @settlement.
  ///
  /// In en, this message translates to:
  /// **'Settlement'**
  String get settlement;

  /// No description provided for @contactName.
  ///
  /// In en, this message translates to:
  /// **'Contact name'**
  String get contactName;

  /// No description provided for @contactPhone.
  ///
  /// In en, this message translates to:
  /// **'Contact mobile'**
  String get contactPhone;

  /// No description provided for @otcSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Request sent. A desk trader will call you shortly.'**
  String get otcSubmitted;

  /// No description provided for @otcMin.
  ///
  /// In en, this message translates to:
  /// **'The OTC minimum is ₹25,00,000.'**
  String get otcMin;

  /// No description provided for @yourRequests.
  ///
  /// In en, this message translates to:
  /// **'Your requests'**
  String get yourRequests;

  /// No description provided for @srcBusiness.
  ///
  /// In en, this message translates to:
  /// **'Business income'**
  String get srcBusiness;

  /// No description provided for @srcSalary.
  ///
  /// In en, this message translates to:
  /// **'Salary / savings'**
  String get srcSalary;

  /// No description provided for @srcInvestments.
  ///
  /// In en, this message translates to:
  /// **'Investments'**
  String get srcInvestments;

  /// No description provided for @srcProperty.
  ///
  /// In en, this message translates to:
  /// **'Property sale'**
  String get srcProperty;

  /// No description provided for @entIndividual.
  ///
  /// In en, this message translates to:
  /// **'Individual'**
  String get entIndividual;

  /// No description provided for @entCompany.
  ///
  /// In en, this message translates to:
  /// **'Company'**
  String get entCompany;

  /// No description provided for @entFamilyOffice.
  ///
  /// In en, this message translates to:
  /// **'Family office'**
  String get entFamilyOffice;

  /// No description provided for @settleBank.
  ///
  /// In en, this message translates to:
  /// **'INR to my bank'**
  String get settleBank;

  /// No description provided for @settleUsdt.
  ///
  /// In en, this message translates to:
  /// **'USDT'**
  String get settleUsdt;

  /// No description provided for @settleWallet.
  ///
  /// In en, this message translates to:
  /// **'My NS Exchange wallet'**
  String get settleWallet;

  /// No description provided for @otcStatusSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Submitted'**
  String get otcStatusSubmitted;

  /// No description provided for @otcStatusInReview.
  ///
  /// In en, this message translates to:
  /// **'In review'**
  String get otcStatusInReview;

  /// No description provided for @otcStatusQuoted.
  ///
  /// In en, this message translates to:
  /// **'Quoted'**
  String get otcStatusQuoted;

  /// No description provided for @otcStatusSettled.
  ///
  /// In en, this message translates to:
  /// **'Settled'**
  String get otcStatusSettled;

  /// No description provided for @otcStatusDeclined.
  ///
  /// In en, this message translates to:
  /// **'Declined'**
  String get otcStatusDeclined;

  /// No description provided for @historyTitle.
  ///
  /// In en, this message translates to:
  /// **'History & reports'**
  String get historyTitle;

  /// No description provided for @tabTrades.
  ///
  /// In en, this message translates to:
  /// **'Trades'**
  String get tabTrades;

  /// No description provided for @tabDeposits.
  ///
  /// In en, this message translates to:
  /// **'Deposits'**
  String get tabDeposits;

  /// No description provided for @tabWithdrawals.
  ///
  /// In en, this message translates to:
  /// **'Withdrawals'**
  String get tabWithdrawals;

  /// No description provided for @tabSwaps.
  ///
  /// In en, this message translates to:
  /// **'Swaps'**
  String get tabSwaps;

  /// No description provided for @tabSells.
  ///
  /// In en, this message translates to:
  /// **'Sell to bank'**
  String get tabSells;

  /// No description provided for @tabP2p.
  ///
  /// In en, this message translates to:
  /// **'P2P'**
  String get tabP2p;

  /// No description provided for @tabTds.
  ///
  /// In en, this message translates to:
  /// **'TDS'**
  String get tabTds;

  /// No description provided for @dateRange.
  ///
  /// In en, this message translates to:
  /// **'Date range'**
  String get dateRange;

  /// No description provided for @clearRange.
  ///
  /// In en, this message translates to:
  /// **'Clear dates'**
  String get clearRange;

  /// No description provided for @export.
  ///
  /// In en, this message translates to:
  /// **'Export'**
  String get export;

  /// No description provided for @exportCsv.
  ///
  /// In en, this message translates to:
  /// **'Download CSV'**
  String get exportCsv;

  /// No description provided for @exportPdf.
  ///
  /// In en, this message translates to:
  /// **'Download PDF'**
  String get exportPdf;

  /// No description provided for @taxStatement.
  ///
  /// In en, this message translates to:
  /// **'Annual tax statement'**
  String get taxStatement;

  /// No description provided for @taxStatementSub.
  ///
  /// In en, this message translates to:
  /// **'Trades, gains and TDS for a financial year (April–March), for your ITR.'**
  String get taxStatementSub;

  /// No description provided for @financialYear.
  ///
  /// In en, this message translates to:
  /// **'Financial year'**
  String get financialYear;

  /// No description provided for @noHistory.
  ///
  /// In en, this message translates to:
  /// **'No records for this period'**
  String get noHistory;

  /// No description provided for @saleValue.
  ///
  /// In en, this message translates to:
  /// **'Sale value'**
  String get saleValue;

  /// No description provided for @tdsTotal.
  ///
  /// In en, this message translates to:
  /// **'Total TDS deducted: {amount}'**
  String tdsTotal(String amount);

  /// No description provided for @statusPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get statusPending;

  /// No description provided for @statusProcessing.
  ///
  /// In en, this message translates to:
  /// **'Processing'**
  String get statusProcessing;

  /// No description provided for @statusCompleted.
  ///
  /// In en, this message translates to:
  /// **'Completed'**
  String get statusCompleted;

  /// No description provided for @statusFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get statusFailed;

  /// No description provided for @statusRefunded.
  ///
  /// In en, this message translates to:
  /// **'Refunded'**
  String get statusRefunded;

  /// No description provided for @notificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notificationsTitle;

  /// No description provided for @markAllRead.
  ///
  /// In en, this message translates to:
  /// **'Mark all as read'**
  String get markAllRead;

  /// No description provided for @noNotifications.
  ///
  /// In en, this message translates to:
  /// **'You\'re all caught up'**
  String get noNotifications;

  /// No description provided for @unread.
  ///
  /// In en, this message translates to:
  /// **'Unread'**
  String get unread;

  /// No description provided for @helpTitle.
  ///
  /// In en, this message translates to:
  /// **'Help centre'**
  String get helpTitle;

  /// No description provided for @searchHelp.
  ///
  /// In en, this message translates to:
  /// **'Search help articles'**
  String get searchHelp;

  /// No description provided for @noArticles.
  ///
  /// In en, this message translates to:
  /// **'No articles match your search.'**
  String get noArticles;

  /// No description provided for @stillNeedHelp.
  ///
  /// In en, this message translates to:
  /// **'Still need help?'**
  String get stillNeedHelp;

  /// No description provided for @raiseTicket.
  ///
  /// In en, this message translates to:
  /// **'Raise a ticket'**
  String get raiseTicket;

  /// No description provided for @category.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get category;

  /// No description provided for @subject.
  ///
  /// In en, this message translates to:
  /// **'Subject'**
  String get subject;

  /// No description provided for @message.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get message;

  /// No description provided for @catAccount.
  ///
  /// In en, this message translates to:
  /// **'Account & login'**
  String get catAccount;

  /// No description provided for @catKyc.
  ///
  /// In en, this message translates to:
  /// **'KYC'**
  String get catKyc;

  /// No description provided for @catDeposit.
  ///
  /// In en, this message translates to:
  /// **'Deposits & withdrawals'**
  String get catDeposit;

  /// No description provided for @catTrading.
  ///
  /// In en, this message translates to:
  /// **'Trading'**
  String get catTrading;

  /// No description provided for @catP2p.
  ///
  /// In en, this message translates to:
  /// **'P2P'**
  String get catP2p;

  /// No description provided for @catOther.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get catOther;

  /// No description provided for @ticketCreated.
  ///
  /// In en, this message translates to:
  /// **'Ticket {id} created. We\'ll reply by email within 24 hours.'**
  String ticketCreated(String id);

  /// No description provided for @errMessage.
  ///
  /// In en, this message translates to:
  /// **'Tell us a bit more (at least 10 characters).'**
  String get errMessage;

  /// No description provided for @contactTitle.
  ///
  /// In en, this message translates to:
  /// **'Contact'**
  String get contactTitle;

  /// No description provided for @supportEmail.
  ///
  /// In en, this message translates to:
  /// **'Support'**
  String get supportEmail;

  /// No description provided for @grievanceOfficer.
  ///
  /// In en, this message translates to:
  /// **'Grievance Officer'**
  String get grievanceOfficer;

  /// No description provided for @grievanceDetails.
  ///
  /// In en, this message translates to:
  /// **'Details will be published here before launch.'**
  String get grievanceDetails;

  /// No description provided for @institutional.
  ///
  /// In en, this message translates to:
  /// **'Institutions & market makers'**
  String get institutional;

  /// No description provided for @company.
  ///
  /// In en, this message translates to:
  /// **'Company'**
  String get company;

  /// No description provided for @monthlyVolume.
  ///
  /// In en, this message translates to:
  /// **'Monthly volume'**
  String get monthlyVolume;

  /// No description provided for @enquirySent.
  ///
  /// In en, this message translates to:
  /// **'Thanks. Our institutional team will be in touch.'**
  String get enquirySent;

  /// No description provided for @instMarketMaker.
  ///
  /// In en, this message translates to:
  /// **'Market maker'**
  String get instMarketMaker;

  /// No description provided for @instInstitution.
  ///
  /// In en, this message translates to:
  /// **'Institution'**
  String get instInstitution;

  /// No description provided for @instBroker.
  ///
  /// In en, this message translates to:
  /// **'Broker'**
  String get instBroker;

  /// No description provided for @feesTitle.
  ///
  /// In en, this message translates to:
  /// **'Fees'**
  String get feesTitle;

  /// No description provided for @tier.
  ///
  /// In en, this message translates to:
  /// **'Tier'**
  String get tier;

  /// No description provided for @maker.
  ///
  /// In en, this message translates to:
  /// **'Maker'**
  String get maker;

  /// No description provided for @taker.
  ///
  /// In en, this message translates to:
  /// **'Taker'**
  String get taker;

  /// No description provided for @volume30d.
  ///
  /// In en, this message translates to:
  /// **'30-day volume'**
  String get volume30d;

  /// No description provided for @yourTier.
  ///
  /// In en, this message translates to:
  /// **'Your tier'**
  String get yourTier;

  /// No description provided for @feesNotes.
  ///
  /// In en, this message translates to:
  /// **'18% GST applies to all fees. 1% TDS (Section 194S) is deducted on every sale of crypto. INR deposits are free; INR withdrawals cost ₹10. Crypto withdrawal fees are shown per network when you withdraw.'**
  String get feesNotes;

  /// No description provided for @faqTitle.
  ///
  /// In en, this message translates to:
  /// **'Frequently asked questions'**
  String get faqTitle;

  /// No description provided for @announcementsTitle.
  ///
  /// In en, this message translates to:
  /// **'Announcements'**
  String get announcementsTitle;

  /// No description provided for @pinned.
  ///
  /// In en, this message translates to:
  /// **'Pinned'**
  String get pinned;

  /// No description provided for @newsTitle.
  ///
  /// In en, this message translates to:
  /// **'News'**
  String get newsTitle;

  /// No description provided for @catListing.
  ///
  /// In en, this message translates to:
  /// **'Listing'**
  String get catListing;

  /// No description provided for @catProduct.
  ///
  /// In en, this message translates to:
  /// **'Product'**
  String get catProduct;

  /// No description provided for @catMaintenance.
  ///
  /// In en, this message translates to:
  /// **'Maintenance'**
  String get catMaintenance;

  /// No description provided for @catCompliance.
  ///
  /// In en, this message translates to:
  /// **'Compliance'**
  String get catCompliance;

  /// No description provided for @newsDisclaimer.
  ///
  /// In en, this message translates to:
  /// **'News is for information only and is not investment advice.'**
  String get newsDisclaimer;

  /// No description provided for @lastUpdated.
  ///
  /// In en, this message translates to:
  /// **'Last updated {date}'**
  String lastUpdated(String date);

  /// No description provided for @legalEnglishOnly.
  ///
  /// In en, this message translates to:
  /// **'This document is available in English. A Hindi version will be published after legal review.'**
  String get legalEnglishOnly;

  /// No description provided for @legalPages.
  ///
  /// In en, this message translates to:
  /// **'Legal'**
  String get legalPages;

  /// No description provided for @accountTitle.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get accountTitle;

  /// No description provided for @profile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get profile;

  /// No description provided for @memberSince.
  ///
  /// In en, this message translates to:
  /// **'Member since {date}'**
  String memberSince(String date);

  /// No description provided for @kycStatus.
  ///
  /// In en, this message translates to:
  /// **'KYC status'**
  String get kycStatus;

  /// No description provided for @kycNotStarted.
  ///
  /// In en, this message translates to:
  /// **'Not started'**
  String get kycNotStarted;

  /// No description provided for @kycInProgress.
  ///
  /// In en, this message translates to:
  /// **'In progress'**
  String get kycInProgress;

  /// No description provided for @kycPending.
  ///
  /// In en, this message translates to:
  /// **'Under review'**
  String get kycPending;

  /// No description provided for @kycApproved.
  ///
  /// In en, this message translates to:
  /// **'Verified'**
  String get kycApproved;

  /// No description provided for @kycRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get kycRejected;

  /// No description provided for @kycReKycDue.
  ///
  /// In en, this message translates to:
  /// **'Re-KYC due'**
  String get kycReKycDue;

  /// No description provided for @security.
  ///
  /// In en, this message translates to:
  /// **'Security'**
  String get security;

  /// No description provided for @paymentMethods.
  ///
  /// In en, this message translates to:
  /// **'Bank & UPI'**
  String get paymentMethods;

  /// No description provided for @notificationSettings.
  ///
  /// In en, this message translates to:
  /// **'Notification settings'**
  String get notificationSettings;

  /// No description provided for @sessions.
  ///
  /// In en, this message translates to:
  /// **'Devices & sessions'**
  String get sessions;

  /// No description provided for @closeAccount.
  ///
  /// In en, this message translates to:
  /// **'Close account'**
  String get closeAccount;

  /// No description provided for @appSettings.
  ///
  /// In en, this message translates to:
  /// **'Language & theme'**
  String get appSettings;

  /// No description provided for @about.
  ///
  /// In en, this message translates to:
  /// **'About'**
  String get about;

  /// No description provided for @version.
  ///
  /// In en, this message translates to:
  /// **'Version {v}'**
  String version(String v);

  /// No description provided for @twoFaOn.
  ///
  /// In en, this message translates to:
  /// **'Authenticator app 2FA is on'**
  String get twoFaOn;

  /// No description provided for @changePassword.
  ///
  /// In en, this message translates to:
  /// **'Change password'**
  String get changePassword;

  /// No description provided for @currentPassword.
  ///
  /// In en, this message translates to:
  /// **'Current password'**
  String get currentPassword;

  /// No description provided for @newPassword.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get newPassword;

  /// No description provided for @passwordChanged.
  ///
  /// In en, this message translates to:
  /// **'Password changed. Crypto withdrawals are paused for 24 hours.'**
  String get passwordChanged;

  /// No description provided for @securityActivity.
  ///
  /// In en, this message translates to:
  /// **'Recent security activity'**
  String get securityActivity;

  /// No description provided for @apiKeys.
  ///
  /// In en, this message translates to:
  /// **'API keys'**
  String get apiKeys;

  /// No description provided for @apiKeysWebOnly.
  ///
  /// In en, this message translates to:
  /// **'Create and manage API keys on nsexchange.com. Keys are listed here so you can spot any you don\'t recognise.'**
  String get apiKeysWebOnly;

  /// No description provided for @noApiKeys.
  ///
  /// In en, this message translates to:
  /// **'No API keys'**
  String get noApiKeys;

  /// No description provided for @lastUsed.
  ///
  /// In en, this message translates to:
  /// **'Last used {date}'**
  String lastUsed(String date);

  /// No description provided for @thisDevice.
  ///
  /// In en, this message translates to:
  /// **'This device'**
  String get thisDevice;

  /// No description provided for @logOutSession.
  ///
  /// In en, this message translates to:
  /// **'Log out this session'**
  String get logOutSession;

  /// No description provided for @sessionRemoved.
  ///
  /// In en, this message translates to:
  /// **'Session logged out'**
  String get sessionRemoved;

  /// No description provided for @bankAccounts.
  ///
  /// In en, this message translates to:
  /// **'Bank account'**
  String get bankAccounts;

  /// No description provided for @upiIds.
  ///
  /// In en, this message translates to:
  /// **'UPI IDs'**
  String get upiIds;

  /// No description provided for @addUpiTitle.
  ///
  /// In en, this message translates to:
  /// **'Add a UPI ID in your own name'**
  String get addUpiTitle;

  /// No description provided for @errUpi.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid UPI ID, like name@bank.'**
  String get errUpi;

  /// No description provided for @upiAdded.
  ///
  /// In en, this message translates to:
  /// **'UPI ID verified and added'**
  String get upiAdded;

  /// No description provided for @upiRule.
  ///
  /// In en, this message translates to:
  /// **'Only UPI IDs registered in your own KYC name can be added (up to 3).'**
  String get upiRule;

  /// No description provided for @bankChangeNote.
  ///
  /// In en, this message translates to:
  /// **'To change your bank account, contact support. A new penny-drop check is required.'**
  String get bankChangeNote;

  /// No description provided for @nsLoginAlerts.
  ///
  /// In en, this message translates to:
  /// **'Login alerts'**
  String get nsLoginAlerts;

  /// No description provided for @nsNewDevice.
  ///
  /// In en, this message translates to:
  /// **'New device alerts'**
  String get nsNewDevice;

  /// No description provided for @nsDepositWithdrawal.
  ///
  /// In en, this message translates to:
  /// **'Deposits & withdrawals'**
  String get nsDepositWithdrawal;

  /// No description provided for @nsOrderFills.
  ///
  /// In en, this message translates to:
  /// **'Order fills'**
  String get nsOrderFills;

  /// No description provided for @nsProduct.
  ///
  /// In en, this message translates to:
  /// **'Product updates'**
  String get nsProduct;

  /// No description provided for @email.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get email;

  /// No description provided for @sms.
  ///
  /// In en, this message translates to:
  /// **'SMS'**
  String get sms;

  /// No description provided for @push.
  ///
  /// In en, this message translates to:
  /// **'Push'**
  String get push;

  /// No description provided for @settingsSaved.
  ///
  /// In en, this message translates to:
  /// **'Settings saved'**
  String get settingsSaved;

  /// No description provided for @securityAlwaysOn.
  ///
  /// In en, this message translates to:
  /// **'Security alerts by email can\'t be turned off.'**
  String get securityAlwaysOn;

  /// No description provided for @closeTitle.
  ///
  /// In en, this message translates to:
  /// **'Close your account'**
  String get closeTitle;

  /// No description provided for @closeBody.
  ///
  /// In en, this message translates to:
  /// **'Before closing, withdraw all balances and cancel open orders. We keep KYC and transaction records for 5 years after closure, as the PMLA requires. Closure can\'t be undone.'**
  String get closeBody;

  /// No description provided for @closeConfirm.
  ///
  /// In en, this message translates to:
  /// **'I understand and want to close my account'**
  String get closeConfirm;

  /// No description provided for @closeRequested.
  ///
  /// In en, this message translates to:
  /// **'Closure requested. We\'ll email you to confirm.'**
  String get closeRequested;

  /// No description provided for @closeHasBalance.
  ///
  /// In en, this message translates to:
  /// **'You still have balances. Withdraw them first.'**
  String get closeHasBalance;

  /// No description provided for @kycTitle.
  ///
  /// In en, this message translates to:
  /// **'Verify your identity'**
  String get kycTitle;

  /// No description provided for @kycIntro.
  ///
  /// In en, this message translates to:
  /// **'Indian law (PMLA) requires us to verify every user before deposits or trading. It takes about 5 minutes. Keep your PAN and one more ID ready.'**
  String get kycIntro;

  /// No description provided for @kycSecureNote.
  ///
  /// In en, this message translates to:
  /// **'Screenshots are blocked on this screen to protect your documents.'**
  String get kycSecureNote;

  /// No description provided for @stepPan.
  ///
  /// In en, this message translates to:
  /// **'PAN'**
  String get stepPan;

  /// No description provided for @stepSecondId.
  ///
  /// In en, this message translates to:
  /// **'Second ID'**
  String get stepSecondId;

  /// No description provided for @stepSelfie.
  ///
  /// In en, this message translates to:
  /// **'Liveness selfie'**
  String get stepSelfie;

  /// No description provided for @stepLocation.
  ///
  /// In en, this message translates to:
  /// **'Location'**
  String get stepLocation;

  /// No description provided for @stepProfile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get stepProfile;

  /// No description provided for @stepBank.
  ///
  /// In en, this message translates to:
  /// **'Bank account'**
  String get stepBank;

  /// No description provided for @stepReview.
  ///
  /// In en, this message translates to:
  /// **'Review & submit'**
  String get stepReview;

  /// No description provided for @panNumber.
  ///
  /// In en, this message translates to:
  /// **'PAN'**
  String get panNumber;

  /// No description provided for @nameAsOnPan.
  ///
  /// In en, this message translates to:
  /// **'Full name as on PAN'**
  String get nameAsOnPan;

  /// No description provided for @dob.
  ///
  /// In en, this message translates to:
  /// **'Date of birth'**
  String get dob;

  /// No description provided for @errPan.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid PAN, like ABCDE1234F.'**
  String get errPan;

  /// No description provided for @errDob.
  ///
  /// In en, this message translates to:
  /// **'Choose your date of birth. You must be 18 or older.'**
  String get errDob;

  /// No description provided for @verifyPan.
  ///
  /// In en, this message translates to:
  /// **'Verify PAN'**
  String get verifyPan;

  /// No description provided for @panVerified.
  ///
  /// In en, this message translates to:
  /// **'PAN {pan} · {name}'**
  String panVerified(String pan, String name);

  /// No description provided for @useDigilocker.
  ///
  /// In en, this message translates to:
  /// **'Aadhaar via DigiLocker (recommended)'**
  String get useDigilocker;

  /// No description provided for @digilockerNote.
  ///
  /// In en, this message translates to:
  /// **'You\'ll sign in to DigiLocker and share your Aadhaar. We never see or store your full Aadhaar number.'**
  String get digilockerNote;

  /// No description provided for @continueDigilocker.
  ///
  /// In en, this message translates to:
  /// **'Continue with DigiLocker'**
  String get continueDigilocker;

  /// No description provided for @orUploadId.
  ///
  /// In en, this message translates to:
  /// **'Or upload a passport or Voter ID'**
  String get orUploadId;

  /// No description provided for @passport.
  ///
  /// In en, this message translates to:
  /// **'Passport'**
  String get passport;

  /// No description provided for @voterId.
  ///
  /// In en, this message translates to:
  /// **'Voter ID'**
  String get voterId;

  /// No description provided for @idNumber.
  ///
  /// In en, this message translates to:
  /// **'ID number'**
  String get idNumber;

  /// No description provided for @frontPhoto.
  ///
  /// In en, this message translates to:
  /// **'Front photo'**
  String get frontPhoto;

  /// No description provided for @backPhoto.
  ///
  /// In en, this message translates to:
  /// **'Back photo'**
  String get backPhoto;

  /// No description provided for @chooseFile.
  ///
  /// In en, this message translates to:
  /// **'Choose photo'**
  String get chooseFile;

  /// No description provided for @errFront.
  ///
  /// In en, this message translates to:
  /// **'Add a photo of the front of your ID.'**
  String get errFront;

  /// No description provided for @secondIdDone.
  ///
  /// In en, this message translates to:
  /// **'{type} ending {last4}'**
  String secondIdDone(String type, String last4);

  /// No description provided for @aadhaar.
  ///
  /// In en, this message translates to:
  /// **'Aadhaar'**
  String get aadhaar;

  /// No description provided for @selfieBody.
  ///
  /// In en, this message translates to:
  /// **'Take a selfie in good light. Remove glasses and caps. We check that it\'s a live person and that it matches your ID.'**
  String get selfieBody;

  /// No description provided for @takeSelfie.
  ///
  /// In en, this message translates to:
  /// **'Take selfie'**
  String get takeSelfie;

  /// No description provided for @selfiePassed.
  ///
  /// In en, this message translates to:
  /// **'Liveness check passed'**
  String get selfiePassed;

  /// No description provided for @selfieFailed.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t verify the selfie: {reason}'**
  String selfieFailed(String reason);

  /// No description provided for @locationBody.
  ///
  /// In en, this message translates to:
  /// **'We record where you complete KYC, as the law requires. We use your location once, for this step only.'**
  String get locationBody;

  /// No description provided for @allowLocation.
  ///
  /// In en, this message translates to:
  /// **'Share my location'**
  String get allowLocation;

  /// No description provided for @locationDenied.
  ///
  /// In en, this message translates to:
  /// **'Location is off. We\'ll record your IP address instead.'**
  String get locationDenied;

  /// No description provided for @locationDone.
  ///
  /// In en, this message translates to:
  /// **'Recorded: {place}'**
  String locationDone(String place);

  /// No description provided for @continueWithoutLocation.
  ///
  /// In en, this message translates to:
  /// **'Continue without location'**
  String get continueWithoutLocation;

  /// No description provided for @occupation.
  ///
  /// In en, this message translates to:
  /// **'Occupation'**
  String get occupation;

  /// No description provided for @incomeRange.
  ///
  /// In en, this message translates to:
  /// **'Annual income'**
  String get incomeRange;

  /// No description provided for @occSalaried.
  ///
  /// In en, this message translates to:
  /// **'Salaried'**
  String get occSalaried;

  /// No description provided for @occSelfEmployed.
  ///
  /// In en, this message translates to:
  /// **'Self-employed'**
  String get occSelfEmployed;

  /// No description provided for @occBusiness.
  ///
  /// In en, this message translates to:
  /// **'Business'**
  String get occBusiness;

  /// No description provided for @occProfessional.
  ///
  /// In en, this message translates to:
  /// **'Professional'**
  String get occProfessional;

  /// No description provided for @occStudent.
  ///
  /// In en, this message translates to:
  /// **'Student'**
  String get occStudent;

  /// No description provided for @occRetired.
  ///
  /// In en, this message translates to:
  /// **'Retired'**
  String get occRetired;

  /// No description provided for @occHomemaker.
  ///
  /// In en, this message translates to:
  /// **'Homemaker'**
  String get occHomemaker;

  /// No description provided for @incBelow1l.
  ///
  /// In en, this message translates to:
  /// **'Below ₹1 lakh'**
  String get incBelow1l;

  /// No description provided for @inc1l5l.
  ///
  /// In en, this message translates to:
  /// **'₹1–5 lakh'**
  String get inc1l5l;

  /// No description provided for @inc5l10l.
  ///
  /// In en, this message translates to:
  /// **'₹5–10 lakh'**
  String get inc5l10l;

  /// No description provided for @inc10l25l.
  ///
  /// In en, this message translates to:
  /// **'₹10–25 lakh'**
  String get inc10l25l;

  /// No description provided for @inc25l1cr.
  ///
  /// In en, this message translates to:
  /// **'₹25 lakh – ₹1 crore'**
  String get inc25l1cr;

  /// No description provided for @incAbove1cr.
  ///
  /// In en, this message translates to:
  /// **'Above ₹1 crore'**
  String get incAbove1cr;

  /// No description provided for @bankBody.
  ///
  /// In en, this message translates to:
  /// **'Add a savings or current account in your own name. We send ₹1 to check the name matches your PAN.'**
  String get bankBody;

  /// No description provided for @confirmAccountNumber.
  ///
  /// In en, this message translates to:
  /// **'Re-enter account number'**
  String get confirmAccountNumber;

  /// No description provided for @errAccount.
  ///
  /// In en, this message translates to:
  /// **'Enter 9–18 digits.'**
  String get errAccount;

  /// No description provided for @errAccountMatch.
  ///
  /// In en, this message translates to:
  /// **'The account numbers don\'t match.'**
  String get errAccountMatch;

  /// No description provided for @errIfsc.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid IFSC, like HDFC0001234.'**
  String get errIfsc;

  /// No description provided for @verifyBank.
  ///
  /// In en, this message translates to:
  /// **'Verify bank account'**
  String get verifyBank;

  /// No description provided for @nameMismatch.
  ///
  /// In en, this message translates to:
  /// **'Name at bank ({bank}) doesn\'t match your PAN ({pan}). Add an account in your own name.'**
  String nameMismatch(String bank, String pan);

  /// No description provided for @kycSubmit.
  ///
  /// In en, this message translates to:
  /// **'Submit for review'**
  String get kycSubmit;

  /// No description provided for @kycDeclaration.
  ///
  /// In en, this message translates to:
  /// **'I confirm the details are mine and correct, and I\'m not acting for anyone else.'**
  String get kycDeclaration;

  /// No description provided for @kycPendingTitle.
  ///
  /// In en, this message translates to:
  /// **'We\'re reviewing your KYC'**
  String get kycPendingTitle;

  /// No description provided for @kycSubmittedAt.
  ///
  /// In en, this message translates to:
  /// **'Submitted {date}. Most reviews finish within 24 hours.'**
  String kycSubmittedAt(String date);

  /// No description provided for @kycApprovedTitle.
  ///
  /// In en, this message translates to:
  /// **'You\'re verified'**
  String get kycApprovedTitle;

  /// No description provided for @kycApprovedBody.
  ///
  /// In en, this message translates to:
  /// **'You can now deposit INR and crypto, trade, swap and use P2P.'**
  String get kycApprovedBody;

  /// No description provided for @depositInrNow.
  ///
  /// In en, this message translates to:
  /// **'Deposit INR'**
  String get depositInrNow;

  /// No description provided for @kycRejectedTitle.
  ///
  /// In en, this message translates to:
  /// **'We couldn\'t verify you'**
  String get kycRejectedTitle;

  /// No description provided for @kycRetry.
  ///
  /// In en, this message translates to:
  /// **'Fix and resubmit'**
  String get kycRetry;

  /// No description provided for @reKycTitle.
  ///
  /// In en, this message translates to:
  /// **'Time to update your KYC'**
  String get reKycTitle;

  /// No description provided for @reKycBody.
  ///
  /// In en, this message translates to:
  /// **'We periodically re-verify accounts, as the law requires. Please complete it by {date} to keep trading.'**
  String reKycBody(String date);

  /// No description provided for @startReKyc.
  ///
  /// In en, this message translates to:
  /// **'Start re-KYC'**
  String get startReKyc;

  /// No description provided for @mockControls.
  ///
  /// In en, this message translates to:
  /// **'Demo controls (mock mode only)'**
  String get mockControls;

  /// No description provided for @mockApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get mockApprove;

  /// No description provided for @mockReject.
  ///
  /// In en, this message translates to:
  /// **'Reject'**
  String get mockReject;

  /// No description provided for @mockReKyc.
  ///
  /// In en, this message translates to:
  /// **'Re-KYC due'**
  String get mockReKyc;

  /// No description provided for @stepDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get stepDone;

  /// No description provided for @goHome.
  ///
  /// In en, this message translates to:
  /// **'Go to home'**
  String get goHome;
}

class _L10nDelegate extends LocalizationsDelegate<L10n> {
  const _L10nDelegate();

  @override
  Future<L10n> load(Locale locale) {
    return SynchronousFuture<L10n>(lookupL10n(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'hi'].contains(locale.languageCode);

  @override
  bool shouldReload(_L10nDelegate old) => false;
}

L10n lookupL10n(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return L10nEn();
    case 'hi':
      return L10nHi();
  }

  throw FlutterError(
    'L10n.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
