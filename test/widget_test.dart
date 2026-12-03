import 'dart:convert';
import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ihatetool/documents.dart';
import 'package:ihatetool/main.dart';
import 'package:ihatetool/operations.dart';

class TestDocuments extends Documents {
  ExportFile? saved;
  ExportFile? shared;

  @override
  Future<List<LocalFile>> open({
    bool multiple = false,
    bool images = false,
  }) async => [
    LocalFile('note.txt', Uint8List.fromList(utf8.encode('Original'))),
  ];

  @override
  Future<bool> save(ExportFile file) async {
    saved = file;
    return true;
  }

  @override
  Future<void> share(ExportFile file) async {
    shared = file;
  }
}

void main() {
  testWidgets('search narrows the catalog', (tester) async {
    await tester.pumpWidget(const IhatetoolApp());
    await tester.enterText(find.byType(TextField), 'checksum');
    await tester.pump();
    expect(find.text('File Checksum'), findsOneWidget);
    expect(find.text('Text Checksum'), findsOneWidget);
    expect(find.text('Text Editor'), findsNothing);
  });

  testWidgets('open text, edit, save and share the same result', (
    tester,
  ) async {
    final documents = TestDocuments();
    await tester.pumpWidget(IhatetoolApp(documents: documents));
    await tester.tap(find.text('Text Editor'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Open file'));
    await tester.pumpAndSettle();
    expect(find.text('Original'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Edited');
    await tester.tap(find.text('Prepare export'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Save to device'));
    await tester.tap(find.text('Save to device'));
    await tester.pumpAndSettle();
    expect(utf8.decode(documents.saved!.bytes), 'Edited');
    expect(documents.saved!.name, 'note.txt');
    await tester.ensureVisible(find.text('Share'));
    await tester.tap(find.text('Share'));
    await tester.pumpAndSettle();
    expect(utf8.decode(documents.shared!.bytes), 'Edited');
  });
}
