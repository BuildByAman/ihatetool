import 'dart:convert';

import 'package:flutter/cupertino.dart';
import 'package:flutter/services.dart';

const _channel = MethodChannel('site.ihatetool/preferences');
const _accent = CupertinoDynamicColor.withBrightness(
  color: Color(0xff354ac4),
  darkColor: Color(0xffaab8ff),
);

void main() => runApp(const ToolApp());

class Tool {
  const Tool(this.name, this.route);

  final String name;
  final String route;

  IconData get icon {
    if (route.contains('pdf')) return CupertinoIcons.doc_text;
    if (route.contains('image') || route.contains('photo')) {
      return CupertinoIcons.photo;
    }
    if (route.contains('code') || route.contains('json')) {
      return CupertinoIcons.chevron_left_slash_chevron_right;
    }
    return CupertinoIcons.wrench;
  }
}

class ToolApp extends StatefulWidget {
  const ToolApp({super.key});

  @override
  State<ToolApp> createState() => _ToolAppState();
}

class _ToolAppState extends State<ToolApp> with WidgetsBindingObserver {
  final _tools = <Tool>[];
  final _saved = <String>{};
  final _updates = ChangeNotifier();
  String _appearance = 'System';
  bool _loading = true;
  bool _intro = false;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _restore();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _updates.dispose();
    super.dispose();
  }

  @override
  void didChangePlatformBrightness() {
    if (_appearance == 'System' && mounted) setState(() {});
  }

  Future<String?> _read(String key) =>
      _channel.invokeMethod<String>('get', {'key': key});

  Future<void> _write(String key, String value) =>
      _channel.invokeMethod<void>('set', {'key': key, 'value': value});

  Future<void> _restore() async {
    try {
      final state = await Future.wait([
        _channel.invokeMethod<String>('catalog'),
        _read('flutter-intro'),
        _read('theme'),
        _read('flutter-bookmarks'),
      ]);
      if (!mounted) return;
      final entries = jsonDecode(state[0]!) as List<dynamic>;
      final tools =
          entries.map((entry) {
            final item = entry as Map<String, dynamic>;
            return Tool(item['name'] as String, '/tools/${item['slug']}/');
          }).toList()..sort(
            (a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()),
          );
      setState(() {
        _tools
          ..clear()
          ..addAll(tools);
        _intro = state[1] != 'done';
        if (['System', 'Light', 'Dark'].contains(state[2])) {
          _appearance = state[2]!;
        }
        _saved
          ..clear()
          ..addAll(
            state[3]?.split('\n').where((route) => route.isNotEmpty) ?? [],
          );
        _loading = false;
        _failed = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _failed = true;
          _loading = false;
        });
      }
    }
  }

  void _bookmark(Tool tool) {
    if (!_saved.add(tool.route)) _saved.remove(tool.route);
    _updates.notifyListeners();
    _write('flutter-bookmarks', _saved.join('\n'));
  }

  Brightness get _brightness => switch (_appearance) {
    'Light' => Brightness.light,
    'Dark' => Brightness.dark,
    _ => WidgetsBinding.instance.platformDispatcher.platformBrightness,
  };

  @override
  Widget build(BuildContext context) {
    final dark = _brightness == Brightness.dark;
    final paper = dark ? const Color(0xff0d0f15) : const Color(0xfff2f3fa);
    return CupertinoApp(
      debugShowCheckedModeBanner: false,
      title: 'ihatetool',
      theme: CupertinoThemeData(
        brightness: _brightness,
        primaryColor: _accent,
        scaffoldBackgroundColor: paper,
      ),
      home: _loading || _failed
          ? CupertinoPageScaffold(
              child: Center(
                child: _failed
                    ? CupertinoButton(
                        onPressed: _restore,
                        child: const Text('Retry loading tools'),
                      )
                    : const _Mark(size: 72),
              ),
            )
          : _intro
          ? Intro(
              complete: () {
                _write('flutter-intro', 'done');
                setState(() => _intro = false);
              },
            )
          : CupertinoTabScaffold(
              tabBar: CupertinoTabBar(
                items: const [
                  BottomNavigationBarItem(
                    icon: Icon(CupertinoIcons.square_grid_2x2),
                    label: 'Tools',
                  ),
                  BottomNavigationBarItem(
                    icon: Icon(CupertinoIcons.bookmark),
                    label: 'Saved',
                  ),
                  BottomNavigationBarItem(
                    icon: Icon(CupertinoIcons.slider_horizontal_3),
                    label: 'Settings',
                  ),
                ],
              ),
              tabBuilder: (context, tab) => CupertinoTabView(
                builder: (context) => ListenableBuilder(
                  listenable: _updates,
                  builder: (context, _) => switch (tab) {
                    0 => Catalog(tools: _tools, open: _open),
                    1 => Catalog(
                      tools: _tools
                          .where((tool) => _saved.contains(tool.route))
                          .toList(),
                      open: _open,
                      saved: true,
                    ),
                    _ => _settings(context),
                  },
                ),
              ),
            ),
    );
  }

  void _open(BuildContext context, Tool tool) {
    Navigator.of(context).push(
      CupertinoPageRoute<void>(
        title: tool.name,
        builder: (context) => _ToolScreen(
          tool: tool,
          bookmarked: _saved.contains(tool.route),
          bookmark: tool.route.startsWith('/tools/')
              ? () => _bookmark(tool)
              : null,
        ),
      ),
    );
  }

  Widget _settings(BuildContext context) => _Page(
    title: 'Settings',
    slivers: [
      SliverToBoxAdapter(
        child: Column(
          children: [
            CupertinoListSection.insetGrouped(
              header: const Text('Appearance'),
              children: [
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: SizedBox(
                    width: double.infinity,
                    child: CupertinoSlidingSegmentedControl<String>(
                      groupValue: _appearance,
                      children: const {
                        'System': Text('System'),
                        'Light': Text('Light'),
                        'Dark': Text('Dark'),
                      },
                      onValueChanged: (value) {
                        if (value == null) return;
                        setState(() => _appearance = value);
                        _updates.notifyListeners();
                        _write('theme', value);
                      },
                    ),
                  ),
                ),
              ],
            ),
            CupertinoListSection.insetGrouped(
              header: const Text('ihatetool'),
              children: [
                for (final page in const [
                  Tool('About', '/about/'),
                  Tool('Privacy', '/privacy/'),
                  Tool('Contact', '/contact/'),
                ])
                  CupertinoListTile(
                    title: Text(page.name),
                    trailing: const CupertinoListTileChevron(),
                    onTap: () => _open(context, page),
                  ),
              ],
            ),
          ],
        ),
      ),
    ],
  );
}

class _Mark extends StatelessWidget {
  const _Mark({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      color: const Color(0xff364ac4),
      borderRadius: BorderRadius.circular(size * .27),
      gradient: const LinearGradient(
        colors: [Color(0xff5162df), Color(0xff293998)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
    ),
    child: Icon(
      CupertinoIcons.square_grid_2x2_fill,
      size: size * .46,
      color: CupertinoColors.white,
    ),
  );
}

class Intro extends StatefulWidget {
  const Intro({super.key, required this.complete});

  final VoidCallback complete;

  @override
  State<Intro> createState() => _IntroState();
}

class _IntroState extends State<Intro> {
  final _controller = PageController();
  int _page = 0;

  static const slides = [
    (
      'Tools for everyday files',
      'Search the bundled toolbox and pin the tools you use most.',
      CupertinoIcons.square_grid_2x2,
    ),
    (
      'Open, edit and export',
      'Pick files with Android. Save your results to Files or share them from the app.',
      CupertinoIcons.folder,
    ),
  ];

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => CupertinoPageScaffold(
    child: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(24, 16, 24, 24),
            child: Column(
              children: [
                Align(
                  alignment: Alignment.centerRight,
                  child: CupertinoButton(
                    onPressed: widget.complete,
                    child: const Text('Skip'),
                  ),
                ),
                Expanded(
                  child: PageView.builder(
                    controller: _controller,
                    itemCount: slides.length,
                    onPageChanged: (page) => setState(() => _page = page),
                    itemBuilder: (context, index) {
                      final (title, subtitle, icon) = slides[index];
                      return Center(
                        child: SingleChildScrollView(
                          child: Column(
                            children: [
                              if (index == 0)
                                const _Mark(size: 88)
                              else
                                Icon(
                                  icon,
                                  size: 68,
                                  color: CupertinoDynamicColor.resolve(
                                    _accent,
                                    context,
                                  ),
                                ),
                              const SizedBox(height: 30),
                              Text(
                                title,
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  fontSize: 33,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: -1.2,
                                ),
                              ),
                              const SizedBox(height: 12),
                              Text(
                                subtitle,
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 17,
                                  height: 1.45,
                                  color: CupertinoDynamicColor.resolve(
                                    CupertinoColors.secondaryLabel,
                                    context,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    for (var i = 0; i < slides.length; i++)
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 180),
                        margin: const EdgeInsets.all(4),
                        width: i == _page ? 22 : 7,
                        height: 7,
                        decoration: BoxDecoration(
                          color: CupertinoDynamicColor.resolve(
                            i == _page ? _accent : CupertinoColors.systemGrey3,
                            context,
                          ),
                          borderRadius: BorderRadius.circular(9),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 18),
                SizedBox(
                  width: double.infinity,
                  child: CupertinoButton.filled(
                    onPressed: _page == slides.length - 1
                        ? widget.complete
                        : () => _controller.nextPage(
                            duration: const Duration(milliseconds: 250),
                            curve: Curves.easeOut,
                          ),
                    child: Text(
                      _page == slides.length - 1
                          ? 'Open ihatetool'
                          : 'Continue',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class _Page extends StatelessWidget {
  const _Page({required this.title, required this.slivers});

  final String title;
  final List<Widget> slivers;

  @override
  Widget build(BuildContext context) => CupertinoPageScaffold(
    child: CustomScrollView(
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      slivers: [
        CupertinoSliverNavigationBar(largeTitle: Text(title)),
        ...slivers,
        const SliverToBoxAdapter(child: SizedBox(height: 82)),
      ],
    ),
  );
}

class Catalog extends StatefulWidget {
  const Catalog({
    super.key,
    required this.tools,
    required this.open,
    this.saved = false,
  });

  final List<Tool> tools;
  final void Function(BuildContext, Tool) open;
  final bool saved;

  @override
  State<Catalog> createState() => _CatalogState();
}

class _CatalogState extends State<Catalog> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final terms = _query.trim().toLowerCase().split(RegExp(r'\s+'));
    final visible = widget.tools.where((tool) {
      final searchable = '${tool.name} ${tool.route.replaceAll('-', ' ')}'
          .toLowerCase();
      return terms.every(searchable.contains);
    }).toList();
    final featured = [
      for (final slug in [
        'pdf-merge',
        'image-compress',
        'json-formatter',
        'qr-generator',
      ])
        ...widget.tools.where((tool) => tool.route == '/tools/$slug/'),
    ];
    final foreground = CupertinoDynamicColor.resolve(_accent, context);
    final card = CupertinoDynamicColor.resolve(
      CupertinoColors.secondarySystemGroupedBackground,
      context,
    );
    return _Page(
      title: widget.saved ? 'Saved' : 'Tools',
      slivers: [
        if (!widget.saved)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(19, 10, 19, 10),
              child: CupertinoSearchTextField(
                placeholder: 'Search ${widget.tools.length} tools',
                onChanged: (query) => setState(() => _query = query),
              ),
            ),
          ),
        if (!widget.saved && _query.isEmpty && featured.isNotEmpty)
          SliverToBoxAdapter(
            child: CupertinoListSection.insetGrouped(
              header: const Text('Quick access'),
              children: [for (final tool in featured) _tile(tool, foreground)],
            ),
          ),
        if (visible.isEmpty)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(22),
              child: Text(
                widget.saved
                    ? 'Bookmark a tool to find it here.'
                    : 'No matching tools.',
              ),
            ),
          )
        else
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(19, 10, 19, 0),
            sliver: SliverList.builder(
              itemCount: visible.length,
              itemBuilder: (context, index) => DecoratedBox(
                decoration: BoxDecoration(
                  color: card,
                  borderRadius: BorderRadius.vertical(
                    top: index == 0 ? const Radius.circular(13) : Radius.zero,
                    bottom: index == visible.length - 1
                        ? const Radius.circular(13)
                        : Radius.zero,
                  ),
                ),
                child: _tile(visible[index], foreground),
              ),
            ),
          ),
      ],
    );
  }

  Widget _tile(Tool tool, Color foreground) => CupertinoListTile(
    title: Text(tool.name, maxLines: 2),
    leading: Icon(tool.icon, color: foreground, size: 21),
    trailing: const CupertinoListTileChevron(),
    onTap: () => widget.open(context, tool),
  );
}

class _ToolScreen extends StatefulWidget {
  const _ToolScreen({
    required this.tool,
    required this.bookmarked,
    required this.bookmark,
  });

  final Tool tool;
  final bool bookmarked;
  final VoidCallback? bookmark;

  @override
  State<_ToolScreen> createState() => _ToolScreenState();
}

class _ToolScreenState extends State<_ToolScreen> {
  late bool _bookmarked = widget.bookmarked;

  @override
  Widget build(BuildContext context) => CupertinoPageScaffold(
    navigationBar: CupertinoNavigationBar(
      middle: Text(
        widget.tool.name,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      trailing: widget.bookmark == null
          ? null
          : CupertinoButton(
              padding: EdgeInsets.zero,
              onPressed: () {
                widget.bookmark!();
                setState(() => _bookmarked = !_bookmarked);
              },
              child: Icon(
                _bookmarked
                    ? CupertinoIcons.bookmark_fill
                    : CupertinoIcons.bookmark,
                semanticLabel: _bookmarked
                    ? 'Remove bookmark'
                    : 'Bookmark tool',
              ),
            ),
    ),
    child: SafeArea(
      child: AndroidView(
        viewType: 'site.ihatetool/tool',
        creationParams: {
          'route': widget.tool.route,
          'dark': CupertinoTheme.of(context).brightness == Brightness.dark,
        },
        creationParamsCodec: const StandardMessageCodec(),
      ),
    ),
  );
}
