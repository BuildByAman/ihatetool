package site.ihatetool.ihatetool;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.inputmethod.InputMethodManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

public final class MainActivity extends Activity {
    private static final int PICK = 41;
    private static final int SAVE = 42;
    private static final long EXPORT_LIMIT = 128L * 1024 * 1024;
    private static final String[] TABS = {"Tools", "Saved", "Settings"};
    private static final String[] NAV_ICONS = {"▦", "◇", "☷"};
    private static final String[] QUICK = {"json-formatter", "pdf-merge", "image-compress", "qr-generator"};

    private final List<Tool> tools = new ArrayList<>();
    private final Set<String> saved = new LinkedHashSet<>();
    private LinearLayout shell;
    private LinearLayout results;
    private ToolWebView web;
    private ValueCallback<Uri[]> fileCallback;
    private Tool selected;
    private int tab;
    private int resultLimit = 40;
    private boolean dark;
    private int paper, card, ink, muted, accent, hairline, tint;
    private String theme;
    private String query = "";
    private Export writing, pendingSave;

    private static final class Tool {
        final String name, slug;
        Tool(String name, String slug) { this.name = name; this.slug = slug; }
    }

    private static final class Export {
        final File file;
        final String name, mime;
        final long size;
        OutputStream output;
        long written;

        Export(File file, String name, String mime, long size) throws IOException {
            this.file = file;
            this.name = name;
            this.mime = mime;
            this.size = size;
            output = new FileOutputStream(file);
        }

        void close() throws IOException {
            if (output != null) {
                output.close();
                output = null;
            }
        }

        void discard() {
            try { close(); } catch (IOException ignored) {}
            file.delete();
            File parent = file.getParentFile();
            if (parent != null) parent.delete();
        }
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (android.os.Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
        }
        theme = getPreferences(0).getString("theme", "System");
        saved.addAll(getPreferences(0).getStringSet("saved", java.util.Collections.emptySet()));
        loadCatalog();
        File[] exports = new File(getCacheDir(), "exports").listFiles();
        if (exports != null) for (File directory : exports) {
            if (System.currentTimeMillis() - directory.lastModified() < 86400000L) continue;
            File[] files = directory.listFiles();
            if (files != null) for (File file : files) file.delete();
            directory.delete();
        }
        render();
    }

    @Override public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        if (selected == null) render();
        else {
            setPalette();
            web.updateTheme(dark);
            shell.setBackgroundColor(paper);
            chrome();
        }
    }

    private void loadCatalog() {
        try (InputStream stream = getAssets().open("tools.json")) {
            java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
            copy(stream, bytes);
            JSONArray catalog = new JSONArray(new String(bytes.toByteArray(), StandardCharsets.UTF_8));
            for (int i = 0; i < catalog.length(); i++) {
                JSONObject item = catalog.getJSONObject(i);
                tools.add(new Tool(item.getString("name"), item.getString("slug")));
            }
            tools.sort((first, second) -> first.name.compareToIgnoreCase(second.name));
        } catch (Exception error) {
            toast("The tool catalog could not be opened.");
        }
    }

    private int dp(float value) { return (int) (value * getResources().getDisplayMetrics().density + .5f); }
    private int color(String value) { return Color.parseColor(value); }

    private void setPalette() {
        dark = "Dark".equals(theme) || ("System".equals(theme)
            && (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES);
        paper = color(dark ? "#101116" : "#F3F3F8");
        card = color(dark ? "#1C1E26" : "#FFFFFF");
        ink = color(dark ? "#F5F5FC" : "#1C1D2A");
        muted = color(dark ? "#A8ABBE" : "#575B71");
        accent = color(dark ? "#A9B7FF" : "#394DC1");
        hairline = color(dark ? "#30323E" : "#E5E5EE");
        tint = color(dark ? "#2A3056" : "#E8ECFF");
    }

    private void chrome() {
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(dark ? 0 : mask, mask);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
            getWindow().setStatusBarColor(paper);
            getWindow().setNavigationBarColor(card);
        }
    }

    private LinearLayout column() {
        LinearLayout view = new LinearLayout(this);
        view.setOrientation(LinearLayout.VERTICAL);
        return view;
    }

    private LinearLayout row() {
        LinearLayout view = new LinearLayout(this);
        view.setGravity(Gravity.CENTER_VERTICAL);
        return view;
    }

    private GradientDrawable background(int fill, int radius) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(fill);
        drawable.setCornerRadius(dp(radius));
        return drawable;
    }

    private TextView text(String value, float size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        view.setTypeface(Typeface.create(bold ? "sans-serif-medium" : "sans-serif", Typeface.NORMAL));
        return view;
    }

    private TextView action(String label, int fg, int bg, Runnable click) {
        TextView view = text(label, 15, fg, true);
        view.setGravity(Gravity.CENTER);
        view.setPadding(dp(12), dp(8), dp(12), dp(8));
        view.setMinHeight(dp(46));
        view.setBackground(new android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(dark ? 0x22FFFFFF : 0x16000000),
            background(bg, 14), null));
        view.setOnClickListener(ignored -> click.run());
        view.setFocusable(true);
        return view;
    }

    private void gap(LinearLayout parent, int height) {
        parent.addView(new View(this), new LinearLayout.LayoutParams(1, dp(height)));
    }

    private void render() {
        setPalette();
        shell = column();
        shell.setBackgroundColor(paper);
        shell.setOnApplyWindowInsetsListener((view, insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets keyboard = insets.getInsets(WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, keyboard.bottom));
            }
            return insets;
        });
        setContentView(shell);
        chrome();
        if (selected != null) {
            renderTool();
            return;
        }
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setClipToPadding(false);
        shell.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout content = column();
        content.setPadding(dp(20), dp(18), dp(20), dp(20));
        scroll.addView(content);
        TextView brand = text("ihatetool", 15, accent, true);
        brand.setLetterSpacing(.02f);
        content.addView(brand);
        content.addView(text(TABS[tab], 38, ink, true));
        gap(content, 12);
        if (tab == 0) renderCatalog(content);
        else if (tab == 1) renderSaved(content);
        else renderSettings(content);
        renderTabs();
    }

    private void renderCatalog(LinearLayout content) {
        EditText search = new EditText(this);
        search.setSingleLine();
        search.setTextSize(16);
        search.setTextColor(ink);
        search.setHintTextColor(muted);
        search.setHint("Search " + tools.size() + " tools");
        search.setContentDescription("Search tools");
        search.setPadding(dp(16), dp(8), dp(16), dp(8));
        search.setBackground(background(card, 14));
        search.setText(query);
        content.setFocusableInTouchMode(true);
        content.requestFocus();
        content.addView(search, new LinearLayout.LayoutParams(-1, dp(48)));
        results = column();
        content.addView(results);
        populateResults();
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence value, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence value, int start, int before, int count) {
                query = value.toString();
                resultLimit = 40;
                populateResults();
            }
            @Override public void afterTextChanged(Editable value) {}
        });
    }

    private void populateResults() {
        results.removeAllViews();
        String term = query.trim().toLowerCase(Locale.ROOT);
        if (term.isEmpty()) {
            gap(results, 22);
            results.addView(text("Quick access", 23, ink, true));
            gap(results, 10);
            LinearLayout quick = row();
            for (String id : QUICK) {
                Tool tool = find(id);
                if (tool == null) continue;
                TextView chip = action(shortName(tool), accent, tint, () -> open(tool));
                chip.setMaxLines(2);
                chip.setTextSize(13);
                LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(0, dp(54), 1);
                params.setMarginEnd(dp(6));
                quick.addView(chip, params);
            }
            results.addView(quick);
        }
        gap(results, 22);
        results.addView(text(term.isEmpty() ? "All tools" : "Results", 23, ink, true));
        gap(results, 8);
        LinearLayout group = column();
        group.setBackground(background(card, 18));
        results.addView(group);
        int count = 0;
        for (Tool tool : tools) {
            if (term.isEmpty() || (tool.name + " " + tool.slug).toLowerCase(Locale.ROOT).contains(term)) {
                if (count < resultLimit) addToolRow(group, tool);
                count++;
            }
        }
        if (count == 0) results.addView(text("No matching tools.", 16, muted, false));
        if (count > resultLimit) {
            gap(results, 10);
            results.addView(action("Show more tools", accent, card, () -> {
                resultLimit += 40;
                populateResults();
            }));
        }
    }

    private String shortName(Tool tool) {
        if (tool.slug.startsWith("json")) return "JSON";
        if (tool.slug.contains("pdf")) return "PDF";
        if (tool.slug.contains("qr")) return "QR";
        return "Images";
    }

    private void addToolRow(LinearLayout group, Tool tool) {
        LinearLayout item = row();
        item.setPadding(dp(12), dp(6), dp(14), dp(6));
        item.setMinimumHeight(dp(58));
        String mark = tool.slug.contains("pdf") ? "P" : tool.slug.contains("image") ? "I" :
            tool.slug.contains("json") || tool.slug.contains("code") ? "{}" : "·";
        TextView icon = text(mark, 16, accent, true);
        icon.setGravity(Gravity.CENTER);
        icon.setBackground(background(tint, 10));
        item.addView(icon, new LinearLayout.LayoutParams(dp(34), dp(34)));
        TextView name = text(tool.name, 16, ink, true);
        name.setPadding(dp(12), 0, dp(8), 0);
        item.addView(name, new LinearLayout.LayoutParams(0, -2, 1));
        item.addView(text("›", 22, muted, false));
        item.setOnClickListener(view -> open(tool));
        item.setFocusable(true);
        if (group.getChildCount() > 0) {
            View divider = new View(this);
            divider.setBackgroundColor(hairline);
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, dp(1));
            params.setMarginStart(dp(58));
            group.addView(divider, params);
        }
        group.addView(item);
    }

    private void renderSaved(LinearLayout content) {
        if (saved.isEmpty()) {
            content.addView(text("Bookmark a tool to find it here.", 16, muted, false));
            return;
        }
        LinearLayout group = column();
        group.setBackground(background(card, 18));
        content.addView(group);
        for (String id : saved) {
            Tool tool = find(id);
            if (tool != null) addToolRow(group, tool);
        }
    }

    private Tool find(String id) {
        for (Tool tool : tools) if (id.equals(tool.slug)) return tool;
        return null;
    }

    private void renderSettings(LinearLayout content) {
        content.addView(text("Appearance", 23, ink, true));
        gap(content, 8);
        LinearLayout modes = row();
        modes.setPadding(dp(4), dp(4), dp(4), dp(4));
        modes.setBackground(background(card, 16));
        for (String choice : new String[]{"System", "Light", "Dark"}) {
            boolean current = theme.equals(choice);
            TextView button = action(choice, current ? accent : muted, current ? tint : card, () -> {
                theme = choice;
                getPreferences(0).edit().putString("theme", choice).apply();
                render();
            });
            button.setSelected(current);
            modes.addView(button, new LinearLayout.LayoutParams(0, -2, 1));
        }
        content.addView(modes);
        gap(content, 24);
        content.addView(text("About", 23, ink, true));
        gap(content, 8);
        content.addView(text("ihatetool · " + tools.size() + " bundled tools", 16, muted, false));
    }

    private void renderTabs() {
        View border = new View(this);
        border.setBackgroundColor(hairline);
        shell.addView(border, new LinearLayout.LayoutParams(-1, dp(1)));
        LinearLayout nav = row();
        nav.setBackgroundColor(card);
        shell.addView(nav, new LinearLayout.LayoutParams(-1, dp(66)));
        for (int i = 0; i < TABS.length; i++) {
            final int target = i;
            LinearLayout button = column();
            button.setGravity(Gravity.CENTER);
            int labelColor = i == tab ? accent : muted;
            TextView glyph = text(NAV_ICONS[i], 23, labelColor, true);
            glyph.setGravity(Gravity.CENTER);
            if (i == tab) glyph.setBackground(background(tint, 10));
            button.addView(glyph, new LinearLayout.LayoutParams(dp(46), dp(32)));
            button.addView(text(TABS[i], 12, labelColor, true));
            button.setContentDescription(TABS[i]);
            button.setSelected(i == tab);
            button.setOnClickListener(view -> {
                hideKeyboard();
                tab = target;
                render();
            });
            button.setFocusable(true);
            nav.addView(button, new LinearLayout.LayoutParams(0, -1, 1));
        }
    }

    private void hideKeyboard() {
        View focus = getCurrentFocus();
        if (focus != null) getSystemService(InputMethodManager.class)
            .hideSoftInputFromWindow(focus.getWindowToken(), 0);
    }

    private void open(Tool tool) {
        hideKeyboard();
        selected = tool;
        render();
    }

    private void renderTool() {
        LinearLayout bar = row();
        bar.setBackgroundColor(card);
        bar.setPadding(dp(6), dp(3), dp(6), dp(3));
        shell.addView(bar, new LinearLayout.LayoutParams(-1, -2));
        bar.addView(action("‹ Tools", accent, card, this::closeTool));
        TextView title = text(selected.name, 15, ink, true);
        title.setGravity(Gravity.CENTER);
        title.setMaxLines(2);
        bar.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
        Tool tool = selected;
        TextView bookmark = action(saved.contains(tool.slug) ? "◆" : "◇", accent, card, () -> {});
        bookmark.setContentDescription(saved.contains(tool.slug) ? "Remove bookmark" : "Bookmark tool");
        bookmark.setOnClickListener(view -> {
            if (!saved.add(tool.slug)) saved.remove(tool.slug);
            getPreferences(0).edit().putStringSet("saved", new LinkedHashSet<>(saved)).apply();
            boolean on = saved.contains(tool.slug);
            bookmark.setText(on ? "◆" : "◇");
            bookmark.setContentDescription(on ? "Remove bookmark" : "Bookmark tool");
        });
        bar.addView(bookmark);
        web = new ToolWebView(this, dark);
        web.setBackgroundColor(paper);
        shell.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        web.loadUrl(ToolWebView.ORIGIN + "/tools/" + selected.slug + "/");
    }

    private void closeTool() {
        if (web != null) {
            ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
            web = null;
        }
        discardWriting();
        selected = null;
        render();
    }

    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else if (selected != null) closeTool();
        else if (tab != 0) { tab = 0; render(); }
        else super.onBackPressed();
    }

    void openExternal(Uri uri) {
        if (!"https".equals(uri.getScheme()) && !"mailto".equals(uri.getScheme())) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
        catch (RuntimeException error) { toast("No app can open this link."); }
    }

    boolean pickFiles(Intent intent, ValueCallback<Uri[]> callback) {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        fileCallback = callback;
        try {
            startActivityForResult(intent, PICK);
            return true;
        } catch (RuntimeException error) {
            fileCallback = null;
            toast("No file picker is available.");
            return false;
        }
    }

    void receiveExport(String payload) {
        if (payload == null || payload.length() > 200000) return;
        try {
            JSONObject message = new JSONObject(payload);
            switch (message.optString("event")) {
                case "start" -> startExport(message);
                case "chunk" -> appendExport(message.optString("bytes"));
                case "finish" -> finishExport();
                case "error" -> {
                    discardWriting();
                    toast(message.optString("text", "Could not export the file."));
                }
                default -> {}
            }
        } catch (Exception error) {
            discardWriting();
            toast("Could not export the file.");
        }
    }

    private void startExport(JSONObject message) throws IOException {
        discardWriting();
        long size = message.optLong("size", -1);
        if (size < 0 || size > EXPORT_LIMIT || pendingSave != null) return;
        String name = message.optString("name").replaceAll("[\\p{Cntrl}/\\\\]", "_").trim();
        if (name.isEmpty() || name.equals(".") || name.equals("..")) name = "ihatetool-export";
        if (name.length() > 160) name = name.substring(0, 160);
        String mime = message.optString("mime").split(";", 2)[0];
        if (!mime.matches("[a-zA-Z0-9+.-]+/[a-zA-Z0-9+.-]+")) mime = "application/octet-stream";
        File folder = new File(getCacheDir(), "exports/" + UUID.randomUUID());
        if (!folder.mkdirs()) throw new IOException("Could not create export directory");
        writing = new Export(new File(folder, name), name, mime, size);
    }

    private void appendExport(String encoded) throws IOException {
        if (writing == null) return;
        byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
        if (bytes.length > 131072 || writing.written + bytes.length > writing.size) throw new IOException();
        writing.output.write(bytes);
        writing.written += bytes.length;
    }

    private void discardWriting() {
        if (writing != null) writing.discard();
        writing = null;
    }

    private void finishExport() throws IOException {
        if (writing == null) return;
        if (writing.written != writing.size) throw new IOException("Incomplete export");
        Export export = writing;
        writing = null;
        export.close();
        new AlertDialog.Builder(this).setTitle(export.name)
            .setItems(new String[]{"Save to Files", "Share"}, (dialog, option) -> {
                if (option == 0) save(export);
                else share(export);
            })
            .setOnCancelListener(dialog -> export.discard()).show();
    }

    private void save(Export export) {
        pendingSave = export;
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType(export.mime)
                .putExtra(Intent.EXTRA_TITLE, export.name), SAVE);
        } catch (RuntimeException error) {
            pendingSave = null;
            export.discard();
            toast("No save destination is available.");
        }
    }

    private void share(Export export) {
        try {
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".exports", export.file);
            Intent intent = new Intent(Intent.ACTION_SEND).setType(export.mime)
                .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(ClipData.newRawUri(export.name, uri));
            startActivity(Intent.createChooser(intent, "Share " + export.name));
        } catch (RuntimeException error) {
            export.discard();
            toast("Could not share this file.");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK && fileCallback != null) {
            ValueCallback<Uri[]> callback = fileCallback;
            fileCallback = null;
            ClipData picked = result == RESULT_OK && data != null ? data.getClipData() : null;
            if (picked == null) {
                callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            } else {
                List<Uri> items = new ArrayList<>();
                for (int i = 0; i < picked.getItemCount(); i++) {
                    Uri uri = picked.getItemAt(i).getUri();
                    if (uri != null) items.add(uri);
                }
                callback.onReceiveValue(items.toArray(new Uri[0]));
            }
        }
        if (request != SAVE || pendingSave == null) return;
        Export export = pendingSave;
        pendingSave = null;
        Uri destination = result == RESULT_OK && data != null ? data.getData() : null;
        if (destination == null) { export.discard(); return; }
        new Thread(() -> {
            boolean success = false;
            try (InputStream input = new java.io.FileInputStream(export.file);
                 OutputStream output = getContentResolver().openOutputStream(destination, "wt")) {
                if (output == null) throw new IOException();
                copy(input, output);
                success = true;
            } catch (IOException | SecurityException ignored) {
            } finally {
                export.discard();
            }
            boolean savedFile = success;
            runOnUiThread(() -> toast(savedFile ? "Saved to Files." : "Could not save the file."));
        }, "ihatetool-save").start();
    }

    private static void copy(InputStream input, OutputStream output) throws IOException {
        byte[] buffer = new byte[65536];
        int count;
        while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
    }

    @Override protected void onDestroy() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        discardWriting();
        if (pendingSave != null) pendingSave.discard();
        if (web != null) web.destroy();
        super.onDestroy();
    }

    private void toast(String text) { Toast.makeText(this, text, Toast.LENGTH_SHORT).show(); }
}
