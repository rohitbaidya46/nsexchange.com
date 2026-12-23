// On-device smoke run of the same flows as test/app_flows_test.dart, against the
// in-app mock backend. Run on an emulator, simulator or phone:
//   flutter test integration_test --flavor dev -t lib/main_dev.dart
import 'package:integration_test/integration_test.dart';
import 'package:flutter_test/flutter_test.dart';

import '../test/flows/flows.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  for (final e in flows.entries) {
    testWidgets(e.key, e.value);
  }
}
