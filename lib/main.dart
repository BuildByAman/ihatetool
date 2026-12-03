import 'dart:convert';
import 'dart:isolate';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import 'documents.dart';
import 'operations.dart';

const _canvas = Color(0xff101419);
const _panel = Color(0xff1a2027);
const _line = Color(0xff303942);
const _accent = Color(0xffc7f87a);
const _muted = Color(0xffacb7c3);

void main() => runApp(const IhatetoolApp());

class IhatetoolApp extends StatelessWidget {
  const IhatetoolApp({super.key, this.documents});
  final Documents? documents;

  @override
  Widget build(BuildContext context) {
    final colors =
        ColorScheme.fromSeed(
          seedColor: _accent,
          brightness: Brightness.dark,
        ).copyWith(
          primary: _accent,
          onPrimary: const Color(0xff182405),
          surface: _panel,
        );
    return MaterialApp(
      title: 'ihatetool',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: colors,
        scaffoldBackgroundColor: _canvas,
        appBarTheme: const AppBarTheme(
          backgroundColor: _canvas,
          foregroundColor: Colors.white,
        ),
        inputDecorationTheme: const InputDecorationTheme(
          filled: true,
          fillColor: _panel,
          border: OutlineInputBorder(
            borderSide: BorderSide(color: _line),
            borderRadius: BorderRadius.all(Radius.circular(12)),
          ),
          enabledBorder: OutlineInputBorder(
            borderSide: BorderSide(color: _line),
            borderRadius: BorderRadius.all(Radius.circular(12)),
          ),
        ),
      ),
      home: Toolbox(documents: documents ?? Documents()),
    );
  }
}

enum Category {
  text('Text'),
  images('Images'),
  files('Files'),
  documents('PDF');

  const Category(this.label);
  final String label;
}

class Tool {
  const Tool.text(this.name, this.description, this.icon, this.textOperation)
    : category = Category.text,
      fileOperation = null;
  const Tool.file(
    this.name,
    this.description,
    this.icon,
    this.category,
    this.fileOperation,
  ) : textOperation = null;

  final String name;
  final String description;
  final IconData icon;
  final Category category;
  final TextOperation? textOperation;
  final FileOperation? fileOperation;
}

const tools = [
  Tool.text(
    'Text Editor',
    'Open, edit and save plain text',
    Icons.edit_note_rounded,
    TextOperation.edit,
  ),
  Tool.file(
    'Image Resizer',
    'Set a new width and retain proportions',
    Icons.photo_size_select_large_rounded,
    Category.images,
    FileOperation.imageResize,
  ),
  Tool.text(
    'JSON Formatter',
    'Validate and indent JSON',
    Icons.data_object_rounded,
    TextOperation.prettyJson,
  ),
  Tool.file(
    'Images to PDF',
    'Place several images in one document',
    Icons.picture_as_pdf_outlined,
    Category.documents,
    FileOperation.imagesToPdf,
  ),
  Tool.file(
    'ZIP Creator',
    'Bundle files into one archive',
    Icons.folder_zip_outlined,
    Category.files,
    FileOperation.zip,
  ),
  Tool.text(
    'Word Counter',
    'Count words, lines and UTF-8 bytes',
    Icons.format_list_numbered_rounded,
    TextOperation.wordCount,
  ),
  Tool.file(
    'Rotate Image',
    'Rotate clockwise by 90 degrees',
    Icons.rotate_right_rounded,
    Category.images,
    FileOperation.imageRotate,
  ),
  Tool.file(
    'Convert to PNG',
    'Export an image as lossless PNG',
    Icons.image_outlined,
    Category.images,
    FileOperation.imagePng,
  ),
  Tool.file(
    'Convert to JPEG',
    'Export an image as JPEG',
    Icons.photo_outlined,
    Category.images,
    FileOperation.imageJpeg,
  ),
  Tool.file(
    'File Checksum',
    'Calculate the SHA-256 checksum of a file',
    Icons.verified_outlined,
    Category.files,
    FileOperation.sha256File,
  ),
  Tool.text(
    'Text Cleaner',
    'Trim lines and remove empty lines',
    Icons.cleaning_services_outlined,
    TextOperation.clean,
  ),
  Tool.text(
    'JSON Minifier',
    'Remove optional whitespace',
    Icons.compress_rounded,
    TextOperation.compactJson,
  ),
  Tool.text(
    'Base64 Encoder',
    'Encode UTF-8 text as Base64',
    Icons.lock_outline_rounded,
    TextOperation.base64Encode,
  ),
  Tool.text(
    'Base64 Decoder',
    'Decode Base64 to UTF-8 text',
    Icons.lock_open_rounded,
    TextOperation.base64Decode,
  ),
  Tool.text(
    'Text Checksum',
    'Calculate SHA-256 for text',
    Icons.fingerprint_rounded,
    TextOperation.sha256Text,
  ),
];

Color categoryColor(Category type) => switch (type) {
  Category.text => const Color(0xffc7f87a),
  Category.images => const Color(0xff9dc7ff),
  Category.files => const Color(0xfff9c38d),
  Category.documents => const Color(0xfff3b2d4),
};

class Toolbox extends StatefulWidget {
  const Toolbox({super.key, required this.documents});
  final Documents documents;

  @override
  State<Toolbox> createState() => _ToolboxState();
}

class _ToolboxState extends State<Toolbox> {
  final _search = TextEditingController();
  Category? _category;

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  void _open(Tool tool) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ToolScreen(tool: tool, documents: widget.documents),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final query = _search.text.trim().toLowerCase();
    final list = tools
        .where(
          (tool) =>
              (_category == null || tool.category == _category) &&
              '${tool.name} ${tool.description}'.toLowerCase().contains(query),
        )
        .toList();
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 20,
        title: const Text(
          'ihatetool',
          style: TextStyle(fontWeight: FontWeight.w800),
        ),
      ),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                color: const Color(0xff1d2a21),
                border: Border.all(color: const Color(0xff3b5444)),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Your file toolbox',
                            style: Theme.of(context).textTheme.headlineSmall
                                ?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Edit and export files on your device.',
                            style: TextStyle(color: _muted),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 16),
                    const Icon(
                      Icons.construction_rounded,
                      size: 38,
                      color: _accent,
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _search,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                labelText: 'Search tools',
                prefixIcon: const Icon(Icons.search_rounded),
                suffixIcon: query.isEmpty
                    ? null
                    : IconButton(
                        tooltip: 'Clear search',
                        onPressed: () => setState(_search.clear),
                        icon: const Icon(Icons.close_rounded),
                      ),
              ),
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              children: [
                ChoiceChip(
                  label: const Text('All'),
                  selected: _category == null,
                  onSelected: (_) => setState(() => _category = null),
                ),
                for (final category in Category.values)
                  ChoiceChip(
                    label: Text(category.label),
                    selected: _category == category,
                    onSelected: (_) => setState(() => _category = category),
                  ),
              ],
            ),
            const SizedBox(height: 13),
            if (list.isEmpty)
              const Padding(
                padding: EdgeInsets.all(18),
                child: Text('No tools match your search.'),
              ),
            for (final tool in list)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Material(
                  color: _panel,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                    side: const BorderSide(color: _line),
                  ),
                  child: ListTile(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                    leading: Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        color: categoryColor(
                          tool.category,
                        ).withValues(alpha: .13),
                        borderRadius: BorderRadius.circular(11),
                      ),
                      child: Icon(
                        tool.icon,
                        color: categoryColor(tool.category),
                        size: 23,
                      ),
                    ),
                    title: Text(
                      tool.name,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      tool.description,
                      style: const TextStyle(color: _muted),
                    ),
                    trailing: const Icon(
                      Icons.chevron_right_rounded,
                      color: _muted,
                    ),
                    onTap: () => _open(tool),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class ToolScreen extends StatefulWidget {
  const ToolScreen({super.key, required this.tool, required this.documents});
  final Tool tool;
  final Documents documents;

  @override
  State<ToolScreen> createState() => _ToolScreenState();
}

class _ToolScreenState extends State<ToolScreen> {
  final _input = TextEditingController();
  final _width = TextEditingController(text: '1024');
  List<LocalFile> _files = [];
  ExportFile? _result;
  String? _sourceName;
  String? _error;
  bool _busy = false;

  bool get _text => widget.tool.textOperation != null;
  bool get _preview => _result?.mime.startsWith('image/') ?? false;
  bool get _resize => widget.tool.fileOperation == FileOperation.imageResize;
  bool get _imageInput =>
      widget.tool.category == Category.images ||
      widget.tool.fileOperation == FileOperation.imagesToPdf;
  bool get _multiple =>
      widget.tool.fileOperation == FileOperation.imagesToPdf ||
      widget.tool.fileOperation == FileOperation.zip;

  @override
  void dispose() {
    _input.dispose();
    _width.dispose();
    super.dispose();
  }

  void _invalidate() => setState(() {
    _result = null;
    _error = null;
  });

  Future<void> _perform(Future<void> Function() operation) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await operation();
    } on FormatException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } catch (_) {
      if (mounted) {
        setState(
          () => _error =
              'Could not finish the operation. Check the file and try again.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pick() => _perform(() async {
    final selected = await widget.documents.open(
      multiple: _multiple,
      images: _imageInput,
    );
    if (!mounted || selected.isEmpty) return;
    if (_text) {
      final file = selected.single;
      if (file.bytes.length > 1024 * 1024) {
        throw const FormatException('Choose a UTF-8 text file under 1 MB.');
      }
      final text = utf8.decode(file.bytes);
      if (text.contains('\u0000')) {
        throw const FormatException('Choose a plain UTF-8 text file.');
      }
      _input.text = text;
      _sourceName = file.name;
    }
    setState(() {
      _files = selected;
      _result = null;
    });
  });

  Future<void> _run() => _perform(() async {
    setState(() => _result = null);
    final ExportFile output;
    if (widget.tool.textOperation case final operation?) {
      final source = _input.text;
      final transformed = runText(operation, source);
      final json =
          operation == TextOperation.prettyJson ||
          operation == TextOperation.compactJson;
      final suffix = json ? 'json' : 'txt';
      final name = operation == TextOperation.edit && _sourceName != null
          ? _sourceName!
          : 'ihatetool-result.$suffix';
      output = ExportFile(
        name,
        Uint8List.fromList(utf8.encode(transformed)),
        json ? 'application/json' : 'text/plain',
      );
    } else {
      final operation = widget.tool.fileOperation!;
      final files = List<LocalFile>.of(_files);
      final width = int.tryParse(_width.text.trim()) ?? 0;
      output = await Isolate.run(
        () => runFiles(operation, files, width: width),
      );
    }
    if (mounted) setState(() => _result = output);
  });

  void _message(String value) {
    if (mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(value)));
    }
  }

  Future<void> _save() => _perform(() async {
    final output = _result;
    if (output != null && await widget.documents.save(output)) {
      _message('Saved ${output.name}');
    }
  });

  Future<void> _share() => _perform(() async {
    final output = _result;
    if (output != null) await widget.documents.share(output);
  });

  @override
  Widget build(BuildContext context) {
    final result = _result;
    return Scaffold(
      appBar: AppBar(title: Text(widget.tool.name)),
      body: SafeArea(
        top: false,
        child: ListView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 25),
          children: [
            Text(
              widget.tool.description,
              style: const TextStyle(color: _muted),
            ),
            const SizedBox(height: 16),
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton.icon(
                onPressed: _busy ? null : _pick,
                icon: const Icon(Icons.folder_open_rounded),
                label: Text(_multiple ? 'Open files' : 'Open file'),
              ),
            ),
            const SizedBox(height: 10),
            if (_text)
              TextField(
                controller: _input,
                enabled: !_busy,
                onChanged: (_) => _invalidate(),
                minLines: 6,
                maxLines: 12,
                keyboardType: TextInputType.multiline,
                style: const TextStyle(fontFamily: 'monospace'),
                decoration: const InputDecoration(
                  labelText: 'Input',
                  alignLabelWithHint: true,
                ),
              )
            else ...[
              if (_files.isEmpty)
                const Text(
                  'Choose a file to start.',
                  style: TextStyle(color: _muted),
                ),
              for (final (index, file) in _files.indexed)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(
                    _imageInput
                        ? Icons.image_outlined
                        : Icons.description_outlined,
                  ),
                  title: Text(
                    file.name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  subtitle: Text(
                    '${(file.bytes.length / 1024).toStringAsFixed(1)} KB',
                  ),
                  trailing: IconButton(
                    tooltip: 'Remove ${file.name}',
                    onPressed: _busy
                        ? null
                        : () {
                            _files.removeAt(index);
                            _invalidate();
                          },
                    icon: const Icon(Icons.close_rounded),
                  ),
                ),
              if (_resize && _files.isNotEmpty)
                TextField(
                  controller: _width,
                  enabled: !_busy,
                  onChanged: (_) => _invalidate(),
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  decoration: const InputDecoration(
                    labelText: 'Width in pixels',
                  ),
                ),
            ],
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _busy || (!_text && _files.isEmpty) ? null : _run,
              icon: const Icon(Icons.play_arrow_rounded),
              label: Text(
                widget.tool.textOperation == TextOperation.edit
                    ? 'Prepare export'
                    : 'Run tool',
              ),
            ),
            if (_busy)
              const Padding(
                padding: EdgeInsets.only(top: 14),
                child: LinearProgressIndicator(),
              ),
            if (_error case final error?)
              Padding(
                padding: const EdgeInsets.only(top: 14),
                child: Semantics(
                  liveRegion: true,
                  child: Text(
                    error,
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                ),
              ),
            if (result != null) ...[
              const SizedBox(height: 24),
              Text('Result', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 8),
              if (_preview)
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: Image.memory(
                    result.bytes,
                    height: 240,
                    fit: BoxFit.contain,
                  ),
                )
              else if (result.mime.startsWith('text/') ||
                  result.mime == 'application/json')
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: _panel,
                    border: Border.all(color: _line),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: SelectableText(
                    utf8.decode(result.bytes),
                    style: const TextStyle(fontFamily: 'monospace'),
                  ),
                )
              else
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.description_outlined),
                  title: Text(result.name),
                ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                children: [
                  FilledButton.tonalIcon(
                    onPressed: _busy ? null : _save,
                    icon: const Icon(Icons.download_rounded),
                    label: const Text('Save to device'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _share,
                    icon: const Icon(Icons.share_outlined),
                    label: const Text('Share'),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}
