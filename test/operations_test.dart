import 'dart:convert';
import 'dart:typed_data';

import 'package:archive/archive.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ihatetool/operations.dart';
import 'package:image/image.dart' as photo;

void main() {
  test('every text operation transforms or preserves input as intended', () {
    expect(runText(TextOperation.edit, 'a\nb'), 'a\nb');
    expect(runText(TextOperation.prettyJson, '{"x":1}'), '{\n  "x": 1\n}');
    expect(runText(TextOperation.compactJson, '{ "x": 1 }'), '{"x":1}');
    expect(
      runText(TextOperation.wordCount, 'one two\nthree'),
      contains('Words: 3'),
    );
    expect(runText(TextOperation.clean, ' one \n\n two '), 'one\ntwo');
    expect(
      runText(TextOperation.base64Encode, 'नमस्ते'),
      base64Encode(utf8.encode('नमस्ते')),
    );
    expect(runText(TextOperation.base64Decode, 'aGVs\nbG8='), 'hello');
    expect(
      runText(TextOperation.sha256Text, 'abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(() => runText(TextOperation.prettyJson, '{'), throwsFormatException);
    expect(
      () => runText(TextOperation.base64Decode, '!*'),
      throwsFormatException,
    );
  });

  final image = LocalFile(
    'sample.png',
    photo.encodePng(photo.Image(width: 12, height: 6)),
  );

  test('image operations save correct format and dimensions', () async {
    final output = await runFiles(FileOperation.imageResize, [image], width: 8);
    final resized = photo.decodePng(output.bytes)!;
    expect([resized.width, resized.height], [8, 4]);
    final rotated = photo.decodePng(
      (await runFiles(FileOperation.imageRotate, [image])).bytes,
    )!;
    expect([rotated.width, rotated.height], [6, 12]);
    final png = await runFiles(FileOperation.imagePng, [image]);
    expect(photo.decodePng(png.bytes)?.width, 12);
    final jpg = await runFiles(FileOperation.imageJpeg, [image]);
    expect(photo.decodeJpg(jpg.bytes)?.width, 12);
    await expectLater(
      runFiles(FileOperation.imageResize, [image], width: 0),
      throwsFormatException,
    );
  });

  test(
    'ZIP export preserves bytes and assigns safe, distinct file names',
    () async {
      final output = await runFiles(FileOperation.zip, [
        LocalFile('../same.txt', Uint8List.fromList([1, 2])),
        LocalFile('same.txt', Uint8List.fromList([3, 4])),
      ]);
      final files = ZipDecoder().decodeBytes(output.bytes);
      expect(files.map((file) => file.name), ['same.txt', 'same-2.txt']);
      expect(files.first.content, [1, 2]);
      expect(files.last.content, [3, 4]);
    },
  );

  test('document and checksum exports are usable', () async {
    final output = await runFiles(FileOperation.imagesToPdf, [image, image]);
    expect(output.mime, 'application/pdf');
    expect(ascii.decode(output.bytes.take(5).toList()), '%PDF-');
    final checksum = await runFiles(FileOperation.sha256File, [
      LocalFile('hello.txt', Uint8List.fromList(utf8.encode('abc'))),
    ]);
    expect(utf8.decode(checksum.bytes), contains('ba7816bf8f01cfea'));
    expect(utf8.decode(checksum.bytes), endsWith('  hello.txt\n'));
  });
}
