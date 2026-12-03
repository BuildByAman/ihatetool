import 'dart:convert';
import 'dart:typed_data';

import 'package:archive/archive.dart';
import 'package:crypto/crypto.dart';
import 'package:image/image.dart' as photo;
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pdf;

enum TextOperation {
  edit,
  prettyJson,
  compactJson,
  wordCount,
  clean,
  base64Encode,
  base64Decode,
  sha256Text,
}

enum FileOperation {
  imageResize,
  imageRotate,
  imagePng,
  imageJpeg,
  imagesToPdf,
  zip,
  sha256File,
}

class LocalFile {
  const LocalFile(this.name, this.bytes);
  final String name;
  final Uint8List bytes;
}

class ExportFile extends LocalFile {
  const ExportFile(super.name, super.bytes, this.mime);
  final String mime;
}

String runText(TextOperation operation, String input) => switch (operation) {
  TextOperation.edit => input,
  TextOperation.prettyJson => const JsonEncoder.withIndent(
    '  ',
  ).convert(jsonDecode(input)),
  TextOperation.compactJson => jsonEncode(jsonDecode(input)),
  TextOperation.wordCount => [
    'Words: ${RegExp(r"\S+").allMatches(input).length}',
    'Characters: ${input.runes.length}',
    'Lines: ${input.isEmpty ? 0 : const LineSplitter().convert(input).length}',
    'UTF-8 bytes: ${utf8.encode(input).length}',
  ].join('\n'),
  TextOperation.clean =>
    const LineSplitter()
        .convert(input)
        .map((line) => line.trim())
        .where((line) => line.isNotEmpty)
        .join('\n'),
  TextOperation.base64Encode => base64Encode(utf8.encode(input)),
  TextOperation.base64Decode => utf8.decode(
    base64Decode(input.replaceAll(RegExp(r'\s+'), '')),
  ),
  TextOperation.sha256Text => sha256.convert(utf8.encode(input)).toString(),
};

String safeName(String input) {
  final leaf = input
      .split(RegExp(r'[/\\]'))
      .last
      .replaceAll(RegExp(r'[<>:"|?*\x00-\x1f]'), '_')
      .trim();
  return leaf.isEmpty || leaf == '.' || leaf == '..' ? 'file' : leaf;
}

String _stem(String filename) {
  final name = safeName(filename);
  final dot = name.lastIndexOf('.');
  return dot > 0 ? name.substring(0, dot) : name;
}

photo.Image _readImage(LocalFile file) {
  final decoder = photo.findDecoderForData(file.bytes);
  final info = decoder?.startDecode(file.bytes);
  if (decoder == null || info == null) {
    throw FormatException('Could not read image: ${file.name}');
  }
  if (info.width * info.height > 16000000) {
    throw const FormatException('Choose an image under 16 megapixels.');
  }
  final image = decoder.decodeFrame(0);
  if (image == null) {
    throw FormatException('Could not decode image: ${file.name}');
  }
  return photo.bakeOrientation(image);
}

Future<ExportFile> runFiles(
  FileOperation operation,
  List<LocalFile> files, {
  int width = 0,
}) async {
  if (files.isEmpty) throw const FormatException('Open at least one file.');
  final file = files.first;
  final stem = _stem(file.name);
  switch (operation) {
    case FileOperation.imagePng:
      return ExportFile(
        '$stem.png',
        photo.encodePng(_readImage(file)),
        'image/png',
      );
    case FileOperation.imageJpeg:
      final image = _readImage(file);
      final backing = photo.Image(width: image.width, height: image.height);
      photo.fill(backing, color: photo.ColorRgb8(255, 255, 255));
      photo.compositeImage(backing, image);
      return ExportFile(
        '$stem.jpg',
        photo.encodeJpg(backing, quality: 90),
        'image/jpeg',
      );
    case FileOperation.imageResize:
      if (width < 1 || width > 4096) {
        throw const FormatException('Enter a width between 1 and 4096.');
      }
      final input = _readImage(file);
      final height = (input.height * width / input.width).round().clamp(
        1,
        16384,
      );
      if (width * height > 16000000 ||
          input.height * width / input.width > 16384) {
        throw const FormatException(
          'The output is too large. Choose a smaller width.',
        );
      }
      final resized = photo.copyResize(
        input,
        width: width,
        height: height,
        interpolation: photo.Interpolation.average,
      );
      return ExportFile(
        '$stem-resized.png',
        photo.encodePng(resized),
        'image/png',
      );
    case FileOperation.imageRotate:
      final rotated = photo.copyRotate(_readImage(file), angle: 90);
      return ExportFile(
        '$stem-rotated.png',
        photo.encodePng(rotated),
        'image/png',
      );
    case FileOperation.imagesToPdf:
      final doc = pdf.Document();
      for (final file in files) {
        final source = _readImage(file);
        final resized = source.width > 1600
            ? photo.copyResize(source, width: 1600)
            : source;
        final image = pdf.MemoryImage(photo.encodePng(resized));
        doc.addPage(
          pdf.Page(
            pageFormat: PdfPageFormat.a4,
            margin: const pdf.EdgeInsets.all(24),
            build: (_) =>
                pdf.Center(child: pdf.Image(image, fit: pdf.BoxFit.contain)),
          ),
        );
      }
      return ExportFile('images.pdf', await doc.save(), 'application/pdf');
    case FileOperation.zip:
      final zip = Archive();
      final used = <String>{};
      for (final file in files) {
        final original = safeName(file.name);
        final dot = original.lastIndexOf('.');
        final root = dot > 0 ? original.substring(0, dot) : original;
        final extension = dot > 0 ? original.substring(dot) : '';
        var name = original;
        var suffix = 2;
        while (!used.add(name.toLowerCase())) {
          name = '$root-${suffix++}$extension';
        }
        zip.addFile(ArchiveFile.bytes(name, file.bytes));
      }
      return ExportFile(
        'ihatetool.zip',
        ZipEncoder().encodeBytes(zip),
        'application/zip',
      );
    case FileOperation.sha256File:
      final hash = '${sha256.convert(file.bytes)}  ${safeName(file.name)}\n';
      return ExportFile(
        '$stem.sha256.txt',
        Uint8List.fromList(utf8.encode(hash)),
        'text/plain',
      );
  }
}
