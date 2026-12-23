import 'package:flutter_test/flutter_test.dart';

import 'flows/flows.dart';
import 'flows/harness.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(App.loadFonts);
  for (final e in flows.entries) {
    testWidgets(e.key, e.value);
  }
}
