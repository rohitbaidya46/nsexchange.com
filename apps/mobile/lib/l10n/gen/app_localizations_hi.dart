// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Hindi (`hi`).
class L10nHi extends L10n {
  L10nHi([String locale = 'hi']) : super(locale);

  @override
  String get appName => 'NS Exchange';

  @override
  String get riskWarning =>
      'क्रिप्टो की कीमतें तेज़ी से बदल सकती हैं। केवल उतना ही ट्रेड करें जितना खोने का जोखिम आप उठा सकते हैं। क्रिप्टो एसेट अनियमित और अत्यधिक जोखिम भरे हैं।';

  @override
  String get copyright => '© NS Exchange · Nuvsera Technology Pvt Ltd';

  @override
  String fiuRegistered(String regNo) {
    return 'FIU-IND के साथ रिपोर्टिंग एंटिटी के रूप में पंजीकृत (पंजीकरण सं. $regNo)';
  }

  @override
  String get continueLabel => 'आगे बढ़ें';

  @override
  String get cancel => 'रद्द करें';

  @override
  String get close => 'बंद करें';

  @override
  String get confirm => 'पुष्टि करें';

  @override
  String get retry => 'फिर से कोशिश करें';

  @override
  String get save => 'सहेजें';

  @override
  String get done => 'हो गया';

  @override
  String get back => 'वापस';

  @override
  String get next => 'आगे';

  @override
  String get copy => 'कॉपी करें';

  @override
  String get copied => 'कॉपी हो गया';

  @override
  String get share => 'शेयर करें';

  @override
  String get search => 'खोजें';

  @override
  String get viewAll => 'सभी देखें';

  @override
  String get loading => 'लोड हो रहा है…';

  @override
  String get emptyTitle => 'अभी यहां कुछ नहीं है';

  @override
  String get errorTitle => 'कुछ गलत हो गया';

  @override
  String get offlineBanner =>
      'आप ऑफ़लाइन हैं। कीमतें और बैलेंस पुराने हो सकते हैं।';

  @override
  String get reconnecting => 'लाइव कीमतों से दोबारा जुड़ रहे हैं…';

  @override
  String get required => 'आवश्यक';

  @override
  String get optional => 'वैकल्पिक';

  @override
  String get learnMore => 'और जानें';

  @override
  String get status => 'स्थिति';

  @override
  String get amount => 'राशि';

  @override
  String get price => 'कीमत';

  @override
  String get total => 'कुल';

  @override
  String get fee => 'शुल्क';

  @override
  String get gstOnFee => 'शुल्क पर 18% GST';

  @override
  String get tdsEstimated => 'अनुमानित 1% TDS';

  @override
  String get tdsNote =>
      'जब आप क्रिप्टो को INR में बेचते हैं तो 1% TDS (धारा 194S) काटा जाता है। यह आपके TDS स्टेटमेंट में दिखता है।';

  @override
  String get available => 'उपलब्ध';

  @override
  String get inEscrow => 'एस्क्रो में';

  @override
  String get inOrders => 'ऑर्डर में';

  @override
  String get buy => 'खरीदें';

  @override
  String get sell => 'बेचें';

  @override
  String get max => 'अधिकतम';

  @override
  String get date => 'तारीख';

  @override
  String get reference => 'संदर्भ';

  @override
  String get timeIst => 'समय IST में है';

  @override
  String get sessionExpired =>
      'आपका सत्र समाप्त हो गया। कृपया फिर से लॉग इन करें।';

  @override
  String get idleLocked =>
      'आपकी सुरक्षा के लिए 15 मिनट की निष्क्रियता के बाद यह स्क्रीन लॉक कर दी गई।';

  @override
  String get rootWarningTitle => 'यह डिवाइस रूटेड या जेलब्रोकन हो सकता है';

  @override
  String get rootWarningBody =>
      'बदले गए डिवाइस पर ऐप पर हमला करना आसान होता है। मूल ऑपरेटिंग सिस्टम वाले डिवाइस पर आपका खाता और फ़ंड अधिक सुरक्षित हैं। आप जारी रख सकते हैं, लेकिन हम सलाह देते हैं कि इस डिवाइस से ट्रेड या निकासी न करें।';

  @override
  String get rootWarningContinue => 'मैं समझता/समझती हूं, जारी रखें';

  @override
  String get updateRequiredTitle => 'अपडेट आवश्यक है';

  @override
  String get updateRequiredBody =>
      'NS Exchange का यह संस्करण अब समर्थित नहीं है। जारी रखने के लिए कृपया स्टोर से अपडेट करें।';

  @override
  String get navHome => 'होम';

  @override
  String get navMarkets => 'मार्केट';

  @override
  String get navTrade => 'ट्रेड';

  @override
  String get navP2p => 'P2P';

  @override
  String get navWallet => 'वॉलेट';

  @override
  String get account => 'खाता';

  @override
  String get notifications => 'सूचनाएं';

  @override
  String get comingSoonTitle => 'NS Exchange जल्द आ रहा है';

  @override
  String get comingSoonSub =>
      'भारत का अनुपालन करने वाला क्रिप्टो एक्सचेंज। 19 फ़रवरी 2027 को लॉन्च।';

  @override
  String get launchTime => 'लॉन्च समय: सुबह 10:00 बजे IST';

  @override
  String get countdownDays => 'दिन';

  @override
  String get countdownHours => 'घंटे';

  @override
  String get countdownMinutes => 'मिनट';

  @override
  String get countdownSeconds => 'सेकंड';

  @override
  String countdownLabel(
    String days,
    String hours,
    String minutes,
    String seconds,
  ) {
    return 'लॉन्च में $days दिन, $hours घंटे, $minutes मिनट और $seconds सेकंड बाकी';
  }

  @override
  String get waitlistTitle => 'वेटलिस्ट में शामिल हों';

  @override
  String get waitlistSub =>
      'हमारे खुलने पर सबसे पहले जानें। हम आपको केवल लॉन्च के बारे में ईमेल करेंगे।';

  @override
  String get fieldName => 'पूरा नाम';

  @override
  String get fieldEmail => 'ईमेल';

  @override
  String get fieldMobileOptional => 'मोबाइल (वैकल्पिक)';

  @override
  String get waitlistConsent =>
      'मैं गोपनीयता नीति में बताए अनुसार लॉन्च के बारे में NS Exchange के मुझसे संपर्क करने के लिए सहमत हूं।';

  @override
  String get privacyPolicy => 'गोपनीयता नीति';

  @override
  String get joinWaitlist => 'वेटलिस्ट में शामिल हों';

  @override
  String get waitlistSuccessTitle => 'आप सूची में हैं';

  @override
  String waitlistSuccessBody(String email) {
    return 'NS Exchange खुलने पर हम $email पर ईमेल करेंगे।';
  }

  @override
  String waitlistPosition(String position) {
    return 'कतार में आपका स्थान: #$position';
  }

  @override
  String waitlistReferral(String code) {
    return 'आपका रेफ़रल कोड: $code';
  }

  @override
  String get waitlistAlready => 'यह ईमेल पहले से वेटलिस्ट में है।';

  @override
  String get waitlistTooMany =>
      'बहुत अधिक प्रयास। कृपया एक मिनट रुककर फिर से कोशिश करें।';

  @override
  String get errName => 'अपना पूरा नाम दर्ज करें (2–80 अक्षर)।';

  @override
  String get errEmail => 'मान्य ईमेल पता दर्ज करें।';

  @override
  String get errMobile =>
      '6–9 से शुरू होने वाला 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।';

  @override
  String get errConsent => 'वेटलिस्ट में शामिल होने के लिए कृपया स्वीकार करें।';

  @override
  String get betaLoginLink => 'आमंत्रण है? बीटा लॉगिन';

  @override
  String get betaLoginTitle => 'बीटा लॉगिन';

  @override
  String get betaLoginSub =>
      'केवल आमंत्रित परीक्षकों के लिए। वह ईमेल दर्ज करें जिस पर आमंत्रण भेजा गया था और अपना आमंत्रण कोड।';

  @override
  String get inviteCode => 'आमंत्रण कोड';

  @override
  String get launchedTitle => 'हम लाइव हैं!';

  @override
  String get login => 'लॉग इन करें';

  @override
  String get logout => 'लॉग आउट करें';

  @override
  String get signup => 'खाता बनाएं';

  @override
  String get loginTitle => 'वापसी पर स्वागत है';

  @override
  String get signupTitle => 'अपना खाता बनाएं';

  @override
  String get emailOrMobile => 'ईमेल या मोबाइल नंबर';

  @override
  String get password => 'पासवर्ड';

  @override
  String get showPassword => 'पासवर्ड दिखाएं';

  @override
  String get hidePassword => 'पासवर्ड छिपाएं';

  @override
  String get forgotPassword => 'पासवर्ड भूल गए?';

  @override
  String get forgotPasswordBody =>
      'nsexchange.com के लॉगिन पेज से अपना पासवर्ड रीसेट करें, या अपने पंजीकृत पते से सहायता को ईमेल करें। आपको एक वन-टाइम कोड और अपने ऑथेंटिकेटर ऐप की आवश्यकता होगी। रीसेट के बाद 24 घंटे तक क्रिप्टो निकासी रुकी रहती है।';

  @override
  String get noAccount => 'NS Exchange पर नए हैं? खाता बनाएं';

  @override
  String get haveAccount => 'पहले से खाता है? लॉग इन करें';

  @override
  String get orContinueWith => 'या';

  @override
  String get continueGoogle => 'Google से जारी रखें';

  @override
  String get continueApple => 'Apple से साइन इन करें';

  @override
  String get passwordRules =>
      'कम से कम 10 अक्षर, जिनमें बड़े और छोटे अक्षर, एक संख्या और एक चिह्न हों।';

  @override
  String get errPassword =>
      'कम से कम 10 अक्षर उपयोग करें, जिनमें बड़े और छोटे अक्षर, एक संख्या और एक चिह्न हों।';

  @override
  String get errIdentifier => 'ईमेल या 10 अंकों का मोबाइल नंबर दर्ज करें।';

  @override
  String get acceptTerms =>
      'मैं उपयोग की शर्तें और गोपनीयता नीति स्वीकार करता/करती हूं।';

  @override
  String get acceptRisk =>
      'मैंने जोखिम प्रकटीकरण पढ़ लिया है और समझता/समझती हूं कि क्रिप्टो उच्च जोखिम वाला है।';

  @override
  String get errAccept => 'जारी रखने के लिए कृपया स्वीकार करें।';

  @override
  String get otpTitle => '6 अंकों का कोड दर्ज करें';

  @override
  String otpSentTo(String target) {
    return 'हमने $target पर एक कोड भेजा है।';
  }

  @override
  String get otpCode => 'वन-टाइम कोड';

  @override
  String get resendCode => 'कोड दोबारा भेजें';

  @override
  String resendIn(String seconds) {
    return '$seconds सेकंड में दोबारा भेजें';
  }

  @override
  String get codeResent => 'एक नया कोड भेजा जा रहा है।';

  @override
  String get totpTitle => 'ऑथेंटिकेटर कोड';

  @override
  String get totpSub =>
      'अपना ऑथेंटिकेटर ऐप खोलें और NS Exchange का 6 अंकों का कोड दर्ज करें।';

  @override
  String get errCode => '6 अंकों का कोड दर्ज करें।';

  @override
  String get newDeviceNotice =>
      'नया डिवाइस: हमने आपको इस लॉगिन के बारे में ईमेल किया है। अगर यह आप नहीं थे, तो तुरंत अपना पासवर्ड बदलें।';

  @override
  String get demoHint =>
      'डेमो मोड: demo@nsexchange.test / Demo@12345 और हर कोड के लिए 123456 उपयोग करें।';

  @override
  String get twoFaSetupTitle => 'टू-फ़ैक्टर ऑथेंटिकेशन सेट करें';

  @override
  String get twoFaSetupSub =>
      'हर NS Exchange खाते के लिए 2FA आवश्यक है। इस QR कोड को Google Authenticator, Microsoft Authenticator या Authy से स्कैन करें।';

  @override
  String get twoFaManualKey =>
      'स्कैन नहीं कर पा रहे? यह कुंजी मैन्युअल रूप से दर्ज करें:';

  @override
  String get twoFaOpenApp => 'ऑथेंटिकेटर ऐप खोलें';

  @override
  String get twoFaEnterCode =>
      'समाप्त करने के लिए ऐप से 6 अंकों का कोड दर्ज करें।';

  @override
  String get twoFaEnable => '2FA चालू करें';

  @override
  String get backupCodesTitle => 'अपने बैकअप कोड सहेजें';

  @override
  String get backupCodesSub =>
      'अगर आपका फ़ोन खो जाए तो हर कोड एक बार काम करता है। इन्हें ऑफ़लाइन, किसी सुरक्षित जगह रखें। हम इन्हें दोबारा नहीं दिखाएंगे।';

  @override
  String get backupCodesSaved => 'मैंने अपने बैकअप कोड सहेज लिए हैं';

  @override
  String get reauthTitle => 'पुष्टि करें कि यह आप हैं';

  @override
  String get reauthSub => 'जारी रखने के लिए अपना ऑथेंटिकेटर कोड दर्ज करें।';

  @override
  String get reauthWithPassword =>
      'जारी रखने के लिए अपना पासवर्ड और ऑथेंटिकेटर कोड दर्ज करें।';

  @override
  String get emailSmsCode => 'ईमेल/SMS कोड';

  @override
  String get sendCode => 'कोड भेजें';

  @override
  String get unlockTitle => 'NS Exchange लॉक है';

  @override
  String get unlockSub =>
      'अपने फ़िंगरप्रिंट, चेहरे या डिवाइस पिन से अनलॉक करें।';

  @override
  String get unlock => 'अनलॉक करें';

  @override
  String get unlockReason => 'NS Exchange अनलॉक करें';

  @override
  String get biometricToggle => 'बायोमेट्रिक अनलॉक';

  @override
  String get biometricToggleSub =>
      'ऐप खोलते समय फ़िंगरप्रिंट या फ़ेस आईडी मांगें।';

  @override
  String get biometricUnavailable =>
      'इस डिवाइस पर बायोमेट्रिक अनलॉक सेट नहीं है।';

  @override
  String get usePasswordInstead => 'लॉग आउट करें और पासवर्ड उपयोग करें';

  @override
  String get language => 'भाषा';

  @override
  String get theme => 'थीम';

  @override
  String get themeDark => 'डार्क';

  @override
  String get themeLight => 'लाइट';

  @override
  String get themeSystem => 'सिस्टम';

  @override
  String get errPasswordEmpty => 'अपना पासवर्ड दर्ज करें।';

  @override
  String get confirmPassword => 'पासवर्ड की पुष्टि करें';

  @override
  String get errPasswordMatch => 'पासवर्ड मेल नहीं खाते।';

  @override
  String get navMore => 'और';

  @override
  String get pushPermissionTitle => 'ऑर्डर और सुरक्षा अलर्ट पाएं';

  @override
  String get pushPermissionBody =>
      'ऑर्डर पूरा होने, जमा पहुंचने और किसी नए डिवाइस से लॉगिन होने पर हम आपको बताएंगे। अलर्ट में कभी कोड या बैलेंस नहीं होते।';

  @override
  String get kycRequiredTitle => 'जारी रखने के लिए KYC पूरा करें';

  @override
  String get kycRequiredBody =>
      'ट्रेड, जमा और निकासी के लिए अपनी पहचान सत्यापित करें। इसमें लगभग 5 मिनट लगते हैं।';

  @override
  String get kycPendingBody =>
      'आपका KYC समीक्षा में है। अधिकांश आवेदनों की समीक्षा 24 घंटे में होती है।';

  @override
  String get startKyc => 'KYC शुरू करें';

  @override
  String get viewKyc => 'KYC स्थिति देखें';

  @override
  String get loginRequiredTitle => 'जारी रखने के लिए लॉग इन करें';

  @override
  String get loginRequiredBody =>
      'इस सुविधा का उपयोग करने के लिए मुफ़्त खाता बनाएं या लॉग इन करें।';

  @override
  String get marketsInr => 'INR';

  @override
  String get marketsUsdt => 'USDT';

  @override
  String get marketsFavourites => 'पसंदीदा';

  @override
  String get searchCoins => 'कॉइन खोजें';

  @override
  String get sortBy => 'इसके अनुसार क्रमबद्ध करें';

  @override
  String get sortVolume => 'वॉल्यूम';

  @override
  String get sortChange => '24 घंटे का बदलाव';

  @override
  String get sortPrice => 'कीमत';

  @override
  String get sortName => 'नाम';

  @override
  String get pair => 'जोड़ी';

  @override
  String get lastPrice => 'अंतिम कीमत';

  @override
  String get change24h => '24 घंटे का बदलाव';

  @override
  String get high24h => '24 घंटे का उच्च';

  @override
  String get low24h => '24 घंटे का निम्न';

  @override
  String get volume24h => '24 घंटे का वॉल्यूम';

  @override
  String addFavourite(String pair) {
    return '$pair को पसंदीदा में जोड़ें';
  }

  @override
  String removeFavourite(String pair) {
    return '$pair को पसंदीदा से हटाएं';
  }

  @override
  String get noFavourites =>
      'अभी कोई पसंदीदा नहीं। किसी भी जोड़ी पर स्टार टैप करके उसे यहां जोड़ें।';

  @override
  String noResults(String query) {
    return '\"$query\" से कोई कॉइन मेल नहीं खाता।';
  }

  @override
  String priceA11y(String pair, String price, String change) {
    return '$pair, कीमत $price, 24 घंटे में $change';
  }

  @override
  String homeGreeting(String name) {
    return 'नमस्ते, $name';
  }

  @override
  String get homeGuest => 'भारत का अनुपालन करने वाला क्रिप्टो एक्सचेंज';

  @override
  String get portfolioValue => 'अनुमानित पोर्टफ़ोलियो मूल्य';

  @override
  String get hideBalances => 'बैलेंस छिपाएं';

  @override
  String get showBalances => 'बैलेंस दिखाएं';

  @override
  String get deposit => 'जमा करें';

  @override
  String get withdraw => 'निकासी';

  @override
  String get swap => 'स्वैप';

  @override
  String get sellToBank => 'बैंक में बेचें';

  @override
  String get otc => 'OTC डेस्क';

  @override
  String get history => 'इतिहास';

  @override
  String get help => 'सहायता';

  @override
  String get announcements => 'घोषणाएं';

  @override
  String get news => 'समाचार';

  @override
  String get fees => 'शुल्क';

  @override
  String get faq => 'अक्सर पूछे जाने वाले प्रश्न';

  @override
  String get contactUs => 'संपर्क करें';

  @override
  String get topMovers => 'सबसे ज़्यादा बदलाव';

  @override
  String get quickActions => 'त्वरित कार्य';

  @override
  String get seeMarkets => 'सभी मार्केट देखें';

  @override
  String get chart => 'चार्ट';

  @override
  String get orderBook => 'ऑर्डर बुक';

  @override
  String get recentTrades => 'हाल के ट्रेड';

  @override
  String get openOrders => 'खुले ऑर्डर';

  @override
  String get orderHistory => 'ऑर्डर इतिहास';

  @override
  String get limit => 'लिमिट';

  @override
  String get market => 'मार्केट';

  @override
  String get stopLimit => 'स्टॉप-लिमिट';

  @override
  String get stopPrice => 'स्टॉप कीमत';

  @override
  String get limitPrice => 'लिमिट कीमत';

  @override
  String get marketPriceHint => 'सर्वोत्तम उपलब्ध बाज़ार कीमत';

  @override
  String quantity(String asset) {
    return 'राशि ($asset)';
  }

  @override
  String spendTotal(String asset) {
    return 'कुल ($asset)';
  }

  @override
  String percentOfBalance(String percent) {
    return 'उपलब्ध बैलेंस का $percent%';
  }

  @override
  String buyAsset(String asset) {
    return '$asset खरीदें';
  }

  @override
  String sellAsset(String asset) {
    return '$asset बेचें';
  }

  @override
  String estFee(String rate) {
    return 'अनुमानित शुल्क ($rate)';
  }

  @override
  String get youReceiveEst => 'आपको मिलेगा (अनुमानित)';

  @override
  String get confirmOrderTitle => 'ऑर्डर की पुष्टि करें';

  @override
  String get orderPlaced => 'ऑर्डर दिया गया';

  @override
  String get orderFilled => 'ऑर्डर पूरा हुआ';

  @override
  String get orderCancelled => 'ऑर्डर रद्द किया गया';

  @override
  String get cancelOrder => 'ऑर्डर रद्द करें';

  @override
  String cancelOrderA11y(String side, String qty, String price) {
    return '$price पर $qty का $side ऑर्डर रद्द करें';
  }

  @override
  String get noOpenOrders => 'कोई खुला ऑर्डर नहीं';

  @override
  String get noOrderHistory => 'अभी कोई पिछला ऑर्डर नहीं';

  @override
  String get filled => 'पूरा हुआ';

  @override
  String get side => 'पक्ष';

  @override
  String get type => 'प्रकार';

  @override
  String get errAmount => 'मान्य राशि दर्ज करें।';

  @override
  String get errPrice => 'मान्य कीमत दर्ज करें।';

  @override
  String errInsufficient(String asset) {
    return 'पर्याप्त $asset उपलब्ध नहीं है।';
  }

  @override
  String errMinNotional(String min) {
    return 'न्यूनतम ऑर्डर मूल्य $min है।';
  }

  @override
  String errMinQty(String min) {
    return 'न्यूनतम राशि $min है।';
  }

  @override
  String get selectPair => 'जोड़ी चुनें';

  @override
  String get spread => 'स्प्रेड';

  @override
  String depthA11y(String side, String qty, String price) {
    return '$price पर $side $qty';
  }

  @override
  String get bids => 'बोलियां';

  @override
  String get asks => 'पूछ';

  @override
  String get time => 'समय';

  @override
  String get statusOpen => 'खुला';

  @override
  String get statusPartial => 'आंशिक रूप से पूरा';

  @override
  String get statusFilled => 'पूरा हुआ';

  @override
  String get statusCancelled => 'रद्द';

  @override
  String get statusRejected => 'अस्वीकृत';

  @override
  String get statusTriggered => 'ट्रिगर हुआ';

  @override
  String get chartUnavailable => 'चार्ट उपलब्ध नहीं';

  @override
  String get walletTitle => 'वॉलेट';

  @override
  String get totalValue => 'कुल मूल्य';

  @override
  String get assets => 'एसेट';

  @override
  String get hideZero => 'शून्य बैलेंस छिपाएं';

  @override
  String get escrowExplain =>
      'एस्क्रो में: खुले P2P ऑर्डर के लिए लॉक, जब तक वे पूरे या रद्द न हों।';

  @override
  String get inOrdersExplain =>
      'ऑर्डर में: आपके खुले स्पॉट ऑर्डर के लिए आरक्षित।';

  @override
  String get noBalances =>
      'अभी कोई बैलेंस नहीं। शुरू करने के लिए INR जमा करें।';

  @override
  String get inrDepositTitle => 'INR जमा करें';

  @override
  String get inrDepositIntro =>
      'नीचे दिए गए खाते में IMPS, NEFT या RTGS से ट्रांसफ़र करें। केवल अपने सत्यापित बैंक खाते का उपयोग करें:';

  @override
  String get thirdPartyWarning =>
      'किसी अन्य व्यक्ति के खाते से भुगतान, परिवार के सदस्यों सहित, बैंक शुल्क घटाकर 7 कार्य दिवसों में वापस कर दिया जाएगा। भुगतान टिप्पणी में कभी भी क्रिप्टो का उल्लेख न करें।';

  @override
  String get beneficiary => 'लाभार्थी';

  @override
  String get accountNumber => 'खाता संख्या';

  @override
  String get ifsc => 'IFSC';

  @override
  String get bank => 'बैंक';

  @override
  String get modes => 'माध्यम';

  @override
  String get minDeposit => 'न्यूनतम जमा';

  @override
  String get yourBank => 'आपका सत्यापित बैंक';

  @override
  String get reportDeposit => 'भुगतान कर दिया? अपना ट्रांसफ़र बताएं';

  @override
  String get reportDepositSub =>
      'अपने बैंक से UTR / संदर्भ संख्या दर्ज करें ताकि हम इसे जल्दी मिला सकें।';

  @override
  String get utr => 'UTR / संदर्भ संख्या';

  @override
  String get errUtr => 'अपने बैंक से 12–22 अक्षर का UTR दर्ज करें।';

  @override
  String get depositReported =>
      'धन्यवाद। ट्रांसफ़र मिलने पर हम आपके वॉलेट में जमा कर देंगे।';

  @override
  String get submit => 'सबमिट करें';

  @override
  String get inrWithdrawTitle => 'INR निकालें';

  @override
  String get withdrawTo => 'इसमें निकालें';

  @override
  String get withdrawFee => 'निकासी शुल्क';

  @override
  String get minAmount => 'न्यूनतम';

  @override
  String get dailyLimit => 'दैनिक सीमा';

  @override
  String get processingTime => 'प्रोसेसिंग समय';

  @override
  String get youWillReceive => 'आपको मिलेगा';

  @override
  String get withdrawalSubmitted =>
      'निकासी सबमिट हो गई। भेजे जाने पर हम आपको सूचित करेंगे।';

  @override
  String get otpSendTo => 'अपने ईमेल पर कोड भेजें';

  @override
  String get codeSent => 'कोड भेजा गया';

  @override
  String cryptoDepositTitle(String asset) {
    return '$asset जमा करें';
  }

  @override
  String get network => 'नेटवर्क';

  @override
  String get address => 'पता';

  @override
  String get memo => 'मेमो / टैग';

  @override
  String memoWarning(String label) {
    return 'इस नेटवर्क को पते के साथ $label भी चाहिए। इसके बिना जमा खो सकता है।';
  }

  @override
  String networkWarning(String asset, String network) {
    return 'इस पते पर केवल $network नेटवर्क पर $asset भेजें। अन्य कॉइन या नेटवर्क खो जाएंगे।';
  }

  @override
  String confirmationsNeeded(String count) {
    return '$count नेटवर्क पुष्टियों के बाद जमा होगा।';
  }

  @override
  String get shareAddress => 'पता शेयर करें';

  @override
  String cryptoWithdrawTitle(String asset) {
    return '$asset निकालें';
  }

  @override
  String get pasteAddress => 'पेस्ट करें';

  @override
  String get fromWhitelist => 'सहेजे गए पते';

  @override
  String errAddress(String network) {
    return 'यह मान्य $network पता नहीं है।';
  }

  @override
  String get networkFee => 'नेटवर्क शुल्क';

  @override
  String get travelRuleTitle => 'यह कहां जा रहा है?';

  @override
  String get travelRuleSub =>
      'भारतीय कानून (FATF ट्रैवल रूल) के लिए हमें यह दर्ज करना होता है कि आपके भेजे क्रिप्टो को कौन प्राप्त करता है।';

  @override
  String get toExchange => 'दूसरा एक्सचेंज';

  @override
  String get toSelfHosted => 'मेरा अपना वॉलेट';

  @override
  String get exchangeName => 'एक्सचेंज';

  @override
  String get beneficiaryName => 'उस एक्सचेंज पर खाताधारक का नाम';

  @override
  String get errRequired => 'यह आवश्यक है।';

  @override
  String get selfHostedDeclaration =>
      'मैं घोषणा करता/करती हूं कि यह वॉलेट मेरा है और मेरे नियंत्रण में है, और मैं किसी और को नहीं भेज रहा/रही हूं।';

  @override
  String get ownershipProof => 'स्वामित्व का प्रमाण';

  @override
  String get proofSignature => 'हस्ताक्षरित संदेश';

  @override
  String get proofScreenshot => 'स्क्रीनशॉट';

  @override
  String get signThisMessage =>
      'इस संदेश को अपने वॉलेट ऐप में साइन करें और हस्ताक्षर पेस्ट करें:';

  @override
  String get signature => 'हस्ताक्षर';

  @override
  String get uploadScreenshot =>
      'इस पते को दिखाने वाले अपने वॉलेट का स्क्रीनशॉट अपलोड करें';

  @override
  String get chooseImage => 'छवि चुनें';

  @override
  String get uploaded => 'अपलोड हो गया';

  @override
  String get saveToWhitelist => 'यह पता सहेजें';

  @override
  String get whitelistLabel => 'लेबल (जैसे मेरा लेजर)';

  @override
  String get reviewWithdrawal => 'निकासी की समीक्षा करें';

  @override
  String get withdrawIrreversible =>
      'क्रिप्टो निकासी वापस नहीं की जा सकती। पता और नेटवर्क ध्यान से जांचें।';

  @override
  String get whitelistTitle => 'सहेजे गए पते';

  @override
  String get removeAddress => 'पता हटाएं';

  @override
  String get noWhitelist => 'कोई सहेजा गया पता नहीं';

  @override
  String get withdrawDisabled => 'इस नेटवर्क पर निकासी रुकी हुई है।';

  @override
  String get depositDisabled => 'इस नेटवर्क पर जमा रुका हुआ है।';

  @override
  String step(String current, String total) {
    return 'चरण $current / $total';
  }

  @override
  String get swapTitle => 'स्वैप';

  @override
  String get swapSub => 'INR, USDT, BTC और ETH के बीच तय कोट पर बदलें।';

  @override
  String get from => 'से';

  @override
  String get to => 'में';

  @override
  String get youPay => 'आप देंगे';

  @override
  String get youGet => 'आपको मिलेगा';

  @override
  String get switchAssets => 'एसेट बदलें';

  @override
  String get getQuote => 'कोट पाएं';

  @override
  String get rate => 'दर';

  @override
  String get spreadIncluded => 'स्प्रेड (दर में शामिल)';

  @override
  String get gst => 'GST';

  @override
  String get tds => 'TDS (1%)';

  @override
  String quoteExpiresIn(String seconds) {
    return 'कोट $seconds सेकंड में समाप्त होगा';
  }

  @override
  String get quoteExpired => 'कोट समाप्त। रीफ़्रेश हो रहा है…';

  @override
  String get refreshQuote => 'कोट रीफ़्रेश करें';

  @override
  String get confirmSwap => 'स्वैप की पुष्टि करें';

  @override
  String get swapDone => 'स्वैप पूरा हुआ';

  @override
  String get minSwap => 'न्यूनतम स्वैप ₹100 है।';

  @override
  String get sellTitle => 'बैंक में बेचें';

  @override
  String get sellSub =>
      'क्रिप्टो बेचें और सीधे अपने सत्यापित बैंक खाते में IMPS से INR पाएं।';

  @override
  String get coin => 'कॉइन';

  @override
  String get payoutTo => 'भुगतान इसमें';

  @override
  String get grossValue => 'बिक्री मूल्य';

  @override
  String get platformFee => 'प्लैटफ़ॉर्म शुल्क (0.5%)';

  @override
  String get netPayout => 'बैंक में आपको मिलेगा';

  @override
  String get sellNow => 'अभी बेचें';

  @override
  String get minSell => 'न्यूनतम बिक्री ₹500 है।';

  @override
  String get noVerifiedBank =>
      'पहले KYC में बैंक खाता जोड़ें और सत्यापित करें।';

  @override
  String get sellReceiptTitle => 'बिक्री रसीद';

  @override
  String get sellPaid => 'INR आपके बैंक में भेजा गया';

  @override
  String get utrShort => 'UTR';

  @override
  String get orderId => 'ऑर्डर ID';

  @override
  String get downloadReceipt => 'रसीद शेयर करें';

  @override
  String get p2pTitle => 'P2P';

  @override
  String get p2pSub =>
      'सत्यापित व्यापारियों के साथ सीधे USDT खरीदें और बेचें। भुगतान की पुष्टि होने तक NS Exchange USDT को एस्क्रो में रखता है।';

  @override
  String get buyUsdt => 'USDT खरीदें';

  @override
  String get sellUsdt => 'USDT बेचें';

  @override
  String get myOrders => 'मेरे ऑर्डर';

  @override
  String get allMethods => 'सभी माध्यम';

  @override
  String get amountInr => 'राशि (INR)';

  @override
  String limitsToday(String used, String limit, String perOrder) {
    return 'आज: $limit में से $used उपयोग · प्रति ऑर्डर $perOrder तक';
  }

  @override
  String get merchantVerified => 'सत्यापित व्यापारी';

  @override
  String get online => 'ऑनलाइन';

  @override
  String get offline => 'ऑफ़लाइन';

  @override
  String tradesCompletion(String trades, String rate) {
    return '$trades ट्रेड · $rate% पूर्णता';
  }

  @override
  String avgRelease(String minutes) {
    return 'औसत रिलीज़ $minutes मिनट';
  }

  @override
  String get limits => 'सीमाएं';

  @override
  String get availableQty => 'उपलब्ध';

  @override
  String paymentWindow(String minutes) {
    return '$minutes मिनट में भुगतान करें';
  }

  @override
  String get noOffers =>
      'कोई ऑफ़र मेल नहीं खाता। कोई अन्य राशि या भुगतान माध्यम आज़माएं।';

  @override
  String offerTitle(String side, String merchant) {
    return '$merchant से USDT $side';
  }

  @override
  String get merchantTerms => 'व्यापारी की शर्तें';

  @override
  String get payFrom => 'अपने खाते से भुगतान करें';

  @override
  String get receiveTo => 'अपने खाते में INR प्राप्त करें';

  @override
  String get noPaymentMethods => 'पहले एक सत्यापित UPI ID या बैंक खाता जोड़ें।';

  @override
  String get addUpi => 'UPI ID जोड़ें';

  @override
  String p2pFee(String pct) {
    return 'शुल्क ($pct%)';
  }

  @override
  String get youReceiveUsdt => 'आपको मिलेगा';

  @override
  String get youSendUsdt => 'आप बेचेंगे';

  @override
  String get createOrder => 'ऑर्डर खोलें';

  @override
  String get ownAccountRule =>
      'केवल अपने KYC नाम वाले खाते से भुगतान करें। किसी और से भुगतान वापस कर दिया जाता है और खाता निलंबित हो सकता है।';

  @override
  String get noCryptoRemarks =>
      'भुगतान टिप्पणी में कभी \'crypto\', \'USDT\' या \'NS Exchange\' न लिखें।';

  @override
  String get orderTitle => 'P2P ऑर्डर';

  @override
  String get p2pPending => 'भुगतान की प्रतीक्षा';

  @override
  String get p2pPaid => 'भुगतान हो गया · रिलीज़ की प्रतीक्षा';

  @override
  String get p2pReleased => 'पूरा हुआ';

  @override
  String get p2pDisputed => 'विवाद में';

  @override
  String get p2pCancelled => 'रद्द';

  @override
  String get p2pExpired => 'समाप्त';

  @override
  String payWithin(String time) {
    return '$time में भुगतान करें';
  }

  @override
  String buyerPaysWithin(String time) {
    return 'खरीदार $time में भुगतान करेगा';
  }

  @override
  String get payTo => 'इसे भुगतान करें';

  @override
  String get name => 'नाम';

  @override
  String get upiId => 'UPI ID';

  @override
  String get method => 'माध्यम';

  @override
  String get iHavePaid => 'मैंने भुगतान कर दिया है';

  @override
  String get confirmPaidTitle => 'पुष्टि करें कि आपने भुगतान कर दिया है';

  @override
  String get confirmPaidBody =>
      'केवल तभी पुष्टि करें जब पैसा आपके खाते से निकल चुका हो। बिना भुगतान के \'भुगतान हुआ\' चिह्नित करने से खाता निलंबित हो सकता है।';

  @override
  String get cancelP2pTitle => 'यह ऑर्डर रद्द करें?';

  @override
  String get cancelP2pBody =>
      'अगर आपने पहले ही भुगतान कर दिया है तो रद्द न करें। बार-बार रद्द करने से आपकी P2P पहुंच सीमित होती है।';

  @override
  String get releaseUsdt => 'USDT रिलीज़ करें';

  @override
  String releaseTitle(String qty) {
    return '$qty USDT रिलीज़ करें?';
  }

  @override
  String releaseBody(String amount, String name) {
    return 'अपना बैंक या UPI ऐप खोलें और जांचें कि $name से $amount आ गया है। केवल स्क्रीनशॉट देखकर कभी रिलीज़ न करें। रिलीज़ वापस नहीं हो सकता।';
  }

  @override
  String get releaseCheck => 'मैंने अपना खाता जांच लिया है और पैसा आ गया है';

  @override
  String get openDispute => 'विवाद खोलें';

  @override
  String get disputeReason => 'कारण';

  @override
  String get reasonNotReceived => 'मुझे भुगतान नहीं मिला';

  @override
  String get reasonNotReleased =>
      'मैंने भुगतान किया लेकिन USDT रिलीज़ नहीं हुआ';

  @override
  String get reasonWrongAmount => 'गलत राशि';

  @override
  String get reasonThirdParty => 'किसी और से भुगतान';

  @override
  String get reasonOther => 'अन्य';

  @override
  String get describeProblem => 'बताएं क्या हुआ';

  @override
  String get errDescription => 'बताएं क्या हुआ (कम से कम 10 अक्षर)।';

  @override
  String get disputeOpen =>
      'विवाद खुला है। हमारी टीम 24 घंटे में जवाब देती है।';

  @override
  String disputeStatusLabel(String status) {
    return 'विवाद: $status';
  }

  @override
  String get addEvidence => 'सबूत जोड़ें';

  @override
  String evidenceCount(String count) {
    return '$count फ़ाइलें संलग्न';
  }

  @override
  String get uploadProof => 'भुगतान का प्रमाण अपलोड करें';

  @override
  String get chat => 'चैट';

  @override
  String get typeMessage => 'संदेश लिखें';

  @override
  String get send => 'भेजें';

  @override
  String get chatSafety =>
      'कभी भी OTP, पासवर्ड साझा न करें या चैट में भेजे गए विवरण पर भुगतान न करें। भुगतान विवरण केवल ऊपर दिखाए गए हैं।';

  @override
  String get fromSystem => 'NS Exchange';

  @override
  String get fromSupport => 'सहायता';

  @override
  String get fromCounterparty => 'दूसरा पक्ष';

  @override
  String get noP2pOrders => 'अभी कोई P2P ऑर्डर नहीं';

  @override
  String get statusUnderReview => 'समीक्षा में';

  @override
  String get statusResolved => 'सुलझ गया';

  @override
  String get otcTitle => 'OTC डेस्क';

  @override
  String get otcSub =>
      '₹25,00,000 या अधिक के बड़े ट्रेड, हमारे डेस्क द्वारा मूल्य तय और आपके सत्यापित बैंक खाते से निपटान।';

  @override
  String get otcApply => 'OTC पहुंच के लिए आवेदन करें';

  @override
  String get otcPending =>
      'आपका OTC आवेदन समीक्षा में है। हम 2 कार्य दिवसों में ईमेल करेंगे।';

  @override
  String get expectedVolume => 'अपेक्षित मासिक वॉल्यूम (INR)';

  @override
  String get sourceOfFunds => 'धन का स्रोत';

  @override
  String get entityType => 'इस रूप में आवेदन';

  @override
  String get notes => 'टिप्पणियां';

  @override
  String get otcRequestQuote => 'कोट का अनुरोध करें';

  @override
  String get otcAmountCurrency => 'राशि';

  @override
  String get settlement => 'निपटान';

  @override
  String get contactName => 'संपर्क नाम';

  @override
  String get contactPhone => 'संपर्क मोबाइल';

  @override
  String get otcSubmitted =>
      'अनुरोध भेजा गया। डेस्क ट्रेडर जल्द आपको कॉल करेगा।';

  @override
  String get otcMin => 'OTC न्यूनतम ₹25,00,000 है।';

  @override
  String get yourRequests => 'आपके अनुरोध';

  @override
  String get srcBusiness => 'व्यवसाय आय';

  @override
  String get srcSalary => 'वेतन / बचत';

  @override
  String get srcInvestments => 'निवेश';

  @override
  String get srcProperty => 'संपत्ति बिक्री';

  @override
  String get entIndividual => 'व्यक्ति';

  @override
  String get entCompany => 'कंपनी';

  @override
  String get entFamilyOffice => 'फ़ैमिली ऑफ़िस';

  @override
  String get settleBank => 'मेरे बैंक में INR';

  @override
  String get settleUsdt => 'USDT';

  @override
  String get settleWallet => 'मेरा NS Exchange वॉलेट';

  @override
  String get otcStatusSubmitted => 'सबमिट किया';

  @override
  String get otcStatusInReview => 'समीक्षा में';

  @override
  String get otcStatusQuoted => 'कोट दिया';

  @override
  String get otcStatusSettled => 'निपटाया';

  @override
  String get otcStatusDeclined => 'अस्वीकृत';

  @override
  String get historyTitle => 'इतिहास और रिपोर्ट';

  @override
  String get tabTrades => 'ट्रेड';

  @override
  String get tabDeposits => 'जमा';

  @override
  String get tabWithdrawals => 'निकासी';

  @override
  String get tabSwaps => 'स्वैप';

  @override
  String get tabSells => 'बैंक में बेचें';

  @override
  String get tabP2p => 'P2P';

  @override
  String get tabTds => 'TDS';

  @override
  String get dateRange => 'तारीख सीमा';

  @override
  String get clearRange => 'तारीखें हटाएं';

  @override
  String get export => 'निर्यात';

  @override
  String get exportCsv => 'CSV डाउनलोड करें';

  @override
  String get exportPdf => 'PDF डाउनलोड करें';

  @override
  String get taxStatement => 'वार्षिक कर विवरण';

  @override
  String get taxStatementSub =>
      'आपके ITR के लिए एक वित्तीय वर्ष (अप्रैल–मार्च) के ट्रेड, लाभ और TDS।';

  @override
  String get financialYear => 'वित्तीय वर्ष';

  @override
  String get noHistory => 'इस अवधि के लिए कोई रिकॉर्ड नहीं';

  @override
  String get saleValue => 'बिक्री मूल्य';

  @override
  String tdsTotal(String amount) {
    return 'कुल TDS काटा गया: $amount';
  }

  @override
  String get statusPending => 'लंबित';

  @override
  String get statusProcessing => 'प्रोसेस हो रहा';

  @override
  String get statusCompleted => 'पूरा हुआ';

  @override
  String get statusFailed => 'विफल';

  @override
  String get statusRefunded => 'वापस किया';

  @override
  String get notificationsTitle => 'सूचनाएं';

  @override
  String get markAllRead => 'सभी को पढ़ा हुआ चिह्नित करें';

  @override
  String get noNotifications => 'आपने सब देख लिया है';

  @override
  String get unread => 'अपठित';

  @override
  String get helpTitle => 'सहायता केंद्र';

  @override
  String get searchHelp => 'सहायता लेख खोजें';

  @override
  String get noArticles => 'आपकी खोज से कोई लेख मेल नहीं खाता।';

  @override
  String get stillNeedHelp => 'अभी भी सहायता चाहिए?';

  @override
  String get raiseTicket => 'टिकट बनाएं';

  @override
  String get category => 'श्रेणी';

  @override
  String get subject => 'विषय';

  @override
  String get message => 'संदेश';

  @override
  String get catAccount => 'खाता और लॉगिन';

  @override
  String get catKyc => 'KYC';

  @override
  String get catDeposit => 'जमा और निकासी';

  @override
  String get catTrading => 'ट्रेडिंग';

  @override
  String get catP2p => 'P2P';

  @override
  String get catOther => 'अन्य';

  @override
  String ticketCreated(String id) {
    return 'टिकट $id बनाया गया। हम 24 घंटे में ईमेल से जवाब देंगे।';
  }

  @override
  String get errMessage => 'थोड़ा और बताएं (कम से कम 10 अक्षर)।';

  @override
  String get contactTitle => 'संपर्क';

  @override
  String get supportEmail => 'सहायता';

  @override
  String get grievanceOfficer => 'शिकायत अधिकारी';

  @override
  String get grievanceDetails =>
      'विवरण लॉन्च से पहले यहां प्रकाशित किए जाएंगे।';

  @override
  String get institutional => 'संस्थान और मार्केट मेकर';

  @override
  String get company => 'कंपनी';

  @override
  String get monthlyVolume => 'मासिक वॉल्यूम';

  @override
  String get enquirySent => 'धन्यवाद। हमारी संस्थागत टीम संपर्क करेगी।';

  @override
  String get instMarketMaker => 'मार्केट मेकर';

  @override
  String get instInstitution => 'संस्थान';

  @override
  String get instBroker => 'ब्रोकर';

  @override
  String get feesTitle => 'शुल्क';

  @override
  String get tier => 'टियर';

  @override
  String get maker => 'मेकर';

  @override
  String get taker => 'टेकर';

  @override
  String get volume30d => '30-दिन का वॉल्यूम';

  @override
  String get yourTier => 'आपका टियर';

  @override
  String get feesNotes =>
      'सभी शुल्कों पर 18% GST लागू है। क्रिप्टो की हर बिक्री पर 1% TDS (धारा 194S) काटा जाता है। INR जमा मुफ़्त है; INR निकासी ₹10 है। क्रिप्टो निकासी शुल्क निकालते समय प्रत्येक नेटवर्क के लिए दिखाया जाता है।';

  @override
  String get faqTitle => 'अक्सर पूछे जाने वाले प्रश्न';

  @override
  String get announcementsTitle => 'घोषणाएं';

  @override
  String get pinned => 'पिन किया';

  @override
  String get newsTitle => 'समाचार';

  @override
  String get catListing => 'लिस्टिंग';

  @override
  String get catProduct => 'उत्पाद';

  @override
  String get catMaintenance => 'रखरखाव';

  @override
  String get catCompliance => 'अनुपालन';

  @override
  String get newsDisclaimer =>
      'समाचार केवल जानकारी के लिए है और निवेश सलाह नहीं है।';

  @override
  String lastUpdated(String date) {
    return 'अंतिम अपडेट $date';
  }

  @override
  String get legalEnglishOnly =>
      'यह दस्तावेज़ अंग्रेज़ी में उपलब्ध है। हिन्दी संस्करण कानूनी समीक्षा के बाद प्रकाशित किया जाएगा।';

  @override
  String get legalPages => 'कानूनी';

  @override
  String get accountTitle => 'खाता';

  @override
  String get profile => 'प्रोफ़ाइल';

  @override
  String memberSince(String date) {
    return '$date से सदस्य';
  }

  @override
  String get kycStatus => 'KYC स्थिति';

  @override
  String get kycNotStarted => 'शुरू नहीं हुआ';

  @override
  String get kycInProgress => 'प्रगति में';

  @override
  String get kycPending => 'समीक्षा में';

  @override
  String get kycApproved => 'सत्यापित';

  @override
  String get kycRejected => 'अस्वीकृत';

  @override
  String get kycReKycDue => 'पुनः KYC बाकी';

  @override
  String get security => 'सुरक्षा';

  @override
  String get paymentMethods => 'बैंक और UPI';

  @override
  String get notificationSettings => 'सूचना सेटिंग्स';

  @override
  String get sessions => 'डिवाइस और सत्र';

  @override
  String get closeAccount => 'खाता बंद करें';

  @override
  String get appSettings => 'भाषा और थीम';

  @override
  String get about => 'परिचय';

  @override
  String version(String v) {
    return 'संस्करण $v';
  }

  @override
  String get twoFaOn => 'ऑथेंटिकेटर ऐप 2FA चालू है';

  @override
  String get changePassword => 'पासवर्ड बदलें';

  @override
  String get currentPassword => 'वर्तमान पासवर्ड';

  @override
  String get newPassword => 'नया पासवर्ड';

  @override
  String get passwordChanged =>
      'पासवर्ड बदल गया। क्रिप्टो निकासी 24 घंटे के लिए रुकी है।';

  @override
  String get securityActivity => 'हाल की सुरक्षा गतिविधि';

  @override
  String get apiKeys => 'API कुंजियां';

  @override
  String get apiKeysWebOnly =>
      'API कुंजियां nsexchange.com पर बनाएं और प्रबंधित करें। कुंजियां यहां सूचीबद्ध हैं ताकि आप पहचान न होने वाली कुंजी देख सकें।';

  @override
  String get noApiKeys => 'कोई API कुंजी नहीं';

  @override
  String lastUsed(String date) {
    return 'अंतिम उपयोग $date';
  }

  @override
  String get thisDevice => 'यह डिवाइस';

  @override
  String get logOutSession => 'इस सत्र से लॉग आउट करें';

  @override
  String get sessionRemoved => 'सत्र लॉग आउट हो गया';

  @override
  String get bankAccounts => 'बैंक खाता';

  @override
  String get upiIds => 'UPI ID';

  @override
  String get addUpiTitle => 'अपने नाम की UPI ID जोड़ें';

  @override
  String get errUpi => 'मान्य UPI ID दर्ज करें, जैसे name@bank।';

  @override
  String get upiAdded => 'UPI ID सत्यापित और जोड़ी गई';

  @override
  String get upiRule =>
      'केवल आपके KYC नाम पर पंजीकृत UPI ID जोड़ी जा सकती हैं (अधिकतम 3)।';

  @override
  String get bankChangeNote =>
      'अपना बैंक खाता बदलने के लिए सहायता से संपर्क करें। नई पेनी-ड्रॉप जांच आवश्यक है।';

  @override
  String get nsLoginAlerts => 'लॉगिन अलर्ट';

  @override
  String get nsNewDevice => 'नए डिवाइस अलर्ट';

  @override
  String get nsDepositWithdrawal => 'जमा और निकासी';

  @override
  String get nsOrderFills => 'ऑर्डर पूरा होना';

  @override
  String get nsProduct => 'उत्पाद अपडेट';

  @override
  String get email => 'ईमेल';

  @override
  String get sms => 'SMS';

  @override
  String get push => 'पुश';

  @override
  String get settingsSaved => 'सेटिंग्स सहेजी गईं';

  @override
  String get securityAlwaysOn =>
      'ईमेल द्वारा सुरक्षा अलर्ट बंद नहीं किए जा सकते।';

  @override
  String get closeTitle => 'अपना खाता बंद करें';

  @override
  String get closeBody =>
      'बंद करने से पहले, सभी बैलेंस निकालें और खुले ऑर्डर रद्द करें। PMLA के अनुसार हम बंद होने के 5 वर्ष बाद तक KYC और लेनदेन रिकॉर्ड रखते हैं। खाता बंद करना वापस नहीं हो सकता।';

  @override
  String get closeConfirm =>
      'मैं समझता/समझती हूं और अपना खाता बंद करना चाहता/चाहती हूं';

  @override
  String get closeRequested =>
      'खाता बंद करने का अनुरोध किया गया। पुष्टि के लिए हम ईमेल करेंगे।';

  @override
  String get closeHasBalance =>
      'आपके पास अभी भी बैलेंस है। पहले उन्हें निकालें।';

  @override
  String get kycTitle => 'अपनी पहचान सत्यापित करें';

  @override
  String get kycIntro =>
      'भारतीय कानून (PMLA) के अनुसार जमा या ट्रेडिंग से पहले हर उपयोगकर्ता का सत्यापन आवश्यक है। इसमें लगभग 5 मिनट लगते हैं। अपना PAN और एक अन्य ID तैयार रखें।';

  @override
  String get kycSecureNote =>
      'आपके दस्तावेज़ों की सुरक्षा के लिए इस स्क्रीन पर स्क्रीनशॉट बंद हैं।';

  @override
  String get stepPan => 'PAN';

  @override
  String get stepSecondId => 'दूसरी ID';

  @override
  String get stepSelfie => 'लाइवनेस सेल्फ़ी';

  @override
  String get stepLocation => 'स्थान';

  @override
  String get stepProfile => 'प्रोफ़ाइल';

  @override
  String get stepBank => 'बैंक खाता';

  @override
  String get stepReview => 'समीक्षा और सबमिट';

  @override
  String get panNumber => 'PAN';

  @override
  String get nameAsOnPan => 'PAN पर लिखा पूरा नाम';

  @override
  String get dob => 'जन्म तिथि';

  @override
  String get errPan => 'मान्य PAN दर्ज करें, जैसे ABCDE1234F।';

  @override
  String get errDob =>
      'अपनी जन्म तिथि चुनें। आपकी आयु 18 वर्ष या अधिक होनी चाहिए।';

  @override
  String get verifyPan => 'PAN सत्यापित करें';

  @override
  String panVerified(String pan, String name) {
    return 'PAN $pan · $name';
  }

  @override
  String get useDigilocker => 'DigiLocker से आधार (अनुशंसित)';

  @override
  String get digilockerNote =>
      'आप DigiLocker में साइन इन करके अपना आधार साझा करेंगे। हम आपका पूरा आधार नंबर न देखते हैं, न संग्रहीत करते हैं।';

  @override
  String get continueDigilocker => 'DigiLocker के साथ जारी रखें';

  @override
  String get orUploadId => 'या पासपोर्ट या वोटर ID अपलोड करें';

  @override
  String get passport => 'पासपोर्ट';

  @override
  String get voterId => 'वोटर ID';

  @override
  String get idNumber => 'ID नंबर';

  @override
  String get frontPhoto => 'सामने की फ़ोटो';

  @override
  String get backPhoto => 'पीछे की फ़ोटो';

  @override
  String get chooseFile => 'फ़ोटो चुनें';

  @override
  String get errFront => 'अपनी ID के सामने की फ़ोटो जोड़ें।';

  @override
  String secondIdDone(String type, String last4) {
    return '$type, अंतिम अंक $last4';
  }

  @override
  String get aadhaar => 'आधार';

  @override
  String get selfieBody =>
      'अच्छी रोशनी में सेल्फ़ी लें। चश्मा और टोपी हटा दें। हम जांचते हैं कि यह जीवित व्यक्ति है और आपकी ID से मेल खाता है।';

  @override
  String get takeSelfie => 'सेल्फ़ी लें';

  @override
  String get selfiePassed => 'लाइवनेस जांच पास हुई';

  @override
  String selfieFailed(String reason) {
    return 'हम सेल्फ़ी सत्यापित नहीं कर सके: $reason';
  }

  @override
  String get locationBody =>
      'कानून के अनुसार, हम दर्ज करते हैं कि आपने KYC कहां पूरा किया। हम आपके स्थान का उपयोग केवल इस चरण के लिए एक बार करते हैं।';

  @override
  String get allowLocation => 'मेरा स्थान साझा करें';

  @override
  String get locationDenied =>
      'स्थान बंद है। हम इसके बजाय आपका IP पता दर्ज करेंगे।';

  @override
  String locationDone(String place) {
    return 'दर्ज किया गया: $place';
  }

  @override
  String get continueWithoutLocation => 'स्थान के बिना जारी रखें';

  @override
  String get occupation => 'पेशा';

  @override
  String get incomeRange => 'वार्षिक आय';

  @override
  String get occSalaried => 'वेतनभोगी';

  @override
  String get occSelfEmployed => 'स्व-नियोजित';

  @override
  String get occBusiness => 'व्यवसाय';

  @override
  String get occProfessional => 'पेशेवर';

  @override
  String get occStudent => 'छात्र';

  @override
  String get occRetired => 'सेवानिवृत्त';

  @override
  String get occHomemaker => 'गृहिणी';

  @override
  String get incBelow1l => '₹1 लाख से कम';

  @override
  String get inc1l5l => '₹1–5 लाख';

  @override
  String get inc5l10l => '₹5–10 लाख';

  @override
  String get inc10l25l => '₹10–25 लाख';

  @override
  String get inc25l1cr => '₹25 लाख – ₹1 करोड़';

  @override
  String get incAbove1cr => '₹1 करोड़ से अधिक';

  @override
  String get bankBody =>
      'अपने नाम का बचत या चालू खाता जोड़ें। नाम PAN से मेल खाता है यह जांचने के लिए हम ₹1 भेजते हैं।';

  @override
  String get confirmAccountNumber => 'खाता संख्या फिर से दर्ज करें';

  @override
  String get errAccount => '9–18 अंक दर्ज करें।';

  @override
  String get errAccountMatch => 'खाता संख्याएं मेल नहीं खातीं।';

  @override
  String get errIfsc => 'मान्य IFSC दर्ज करें, जैसे HDFC0001234।';

  @override
  String get verifyBank => 'बैंक खाता सत्यापित करें';

  @override
  String nameMismatch(String bank, String pan) {
    return 'बैंक में नाम ($bank) आपके PAN ($pan) से मेल नहीं खाता। अपने नाम का खाता जोड़ें।';
  }

  @override
  String get kycSubmit => 'समीक्षा के लिए सबमिट करें';

  @override
  String get kycDeclaration =>
      'मैं पुष्टि करता/करती हूं कि विवरण मेरे हैं और सही हैं, और मैं किसी और की ओर से कार्य नहीं कर रहा/रही हूं।';

  @override
  String get kycPendingTitle => 'हम आपके KYC की समीक्षा कर रहे हैं';

  @override
  String kycSubmittedAt(String date) {
    return '$date को सबमिट किया गया। अधिकांश समीक्षाएं 24 घंटे में पूरी होती हैं।';
  }

  @override
  String get kycApprovedTitle => 'आप सत्यापित हैं';

  @override
  String get kycApprovedBody =>
      'अब आप INR और क्रिप्टो जमा, ट्रेड, स्वैप और P2P का उपयोग कर सकते हैं।';

  @override
  String get depositInrNow => 'INR जमा करें';

  @override
  String get kycRejectedTitle => 'हम आपको सत्यापित नहीं कर सके';

  @override
  String get kycRetry => 'सुधारें और फिर से सबमिट करें';

  @override
  String get reKycTitle => 'अपना KYC अपडेट करने का समय';

  @override
  String reKycBody(String date) {
    return 'कानून के अनुसार हम समय-समय पर खातों का फिर से सत्यापन करते हैं। ट्रेडिंग जारी रखने के लिए कृपया $date तक इसे पूरा करें।';
  }

  @override
  String get startReKyc => 'पुनः KYC शुरू करें';

  @override
  String get mockControls => 'डेमो नियंत्रण (केवल मॉक मोड)';

  @override
  String get mockApprove => 'स्वीकृत करें';

  @override
  String get mockReject => 'अस्वीकार करें';

  @override
  String get mockReKyc => 'पुनः KYC बाकी';

  @override
  String get stepDone => 'पूरा';

  @override
  String get goHome => 'होम पर जाएं';
}
