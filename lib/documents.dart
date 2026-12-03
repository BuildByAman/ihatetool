import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:share_plus/share_plus.dart';

import 'operations.dart';

class Documents {
  static const _fileLimit = 24 * 1024 * 1024;
  static const _batchLimit = 48 * 1024 * 1024;

  Future<List<LocalFile>> open({
    bool multiple = false,
    bool images = false,
  }) async {
    final type = images ? FileType.image : FileType.any;
    final List<PlatformFile> picked;
    if (multiple) {
      picked = await FilePicker.pickFiles(type: type);
    } else {
      final file = await FilePicker.pickFile(type: type);
      picked = [?file];
    }
    if (picked.length > 16) {
      throw const FormatException('Select at most 16 files at a time.');
    }

    var total = 0;
    final files = <LocalFile>[];
    for (final file in picked) {
      final bytes = BytesBuilder(copy: false);
      await for (final chunk in file.readAsByteStream()) {
        total += chunk.length;
        if (bytes.length + chunk.length > _fileLimit || total > _batchLimit) {
          throw const FormatException(
            'Use files up to 24 MB each and 48 MB total.',
          );
        }
        bytes.add(chunk);
      }
      files.add(LocalFile(safeName(file.name), bytes.takeBytes()));
    }
    return files;
  }

  Future<bool> save(ExportFile file) async {
    final uri = await FilePicker.saveFile(
      fileName: file.name,
      bytes: file.bytes,
      mimeType: file.mime,
      dialogTitle: 'Save result',
    );
    return uri != null;
  }

  Future<void> share(ExportFile file) async {
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile.fromData(file.bytes, mimeType: file.mime)],
        fileNameOverrides: [file.name],
      ),
    );
  }
}
