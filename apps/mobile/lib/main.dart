import 'bootstrap.dart';
import 'config/env.dart';

/// Default entry point (`flutter run`): the dev flavour, served by the in-app mock backend.
/// Flavoured builds use lib/main_dev.dart, lib/main_staging.dart and lib/main_prod.dart.
void main() => bootstrap(Flavor.dev);
