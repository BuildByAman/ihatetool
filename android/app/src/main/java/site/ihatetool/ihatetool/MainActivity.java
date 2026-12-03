package site.ihatetool.ihatetool;

import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.view.View;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import io.flutter.embedding.android.FlutterActivity;
import io.flutter.embedding.engine.FlutterEngine;
import io.flutter.plugin.common.MethodChannel;
import io.flutter.plugin.common.StandardMessageCodec;
import io.flutter.plugin.platform.PlatformView;
import io.flutter.plugin.platform.PlatformViewFactory;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class MainActivity extends FlutterActivity {
    private static final int PICK = 41;
    private static final int SAVE = 42;
    private static final long EXPORT_LIMIT = 128L * 1024 * 1024;
    private ValueCallback<Uri[]> fileCallback;
    private Export writing, pendingSave;
    private boolean dark;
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

    @Override public void configureFlutterEngine(FlutterEngine engine) {
        super.configureFlutterEngine(engine);
        new MethodChannel(engine.getDartExecutor().getBinaryMessenger(), "site.ihatetool/preferences")
            .setMethodCallHandler((call, result) -> {
                switch (call.method) {
                    case "catalog" -> {
                        try (InputStream input = getAssets().open("tools.json")) {
                            ByteArrayOutputStream output = new ByteArrayOutputStream();
                            copy(input, output);
                            result.success(new String(output.toByteArray(), StandardCharsets.UTF_8));
                        } catch (IOException error) {
                            result.error("CATALOG", "The bundled tool catalog is unavailable.", null);
                        }
                    }
                    case "get" -> result.success(getPreferences(0).getString(call.argument("key"), null));
                    case "set" -> {
                        getPreferences(0).edit().putString(call.argument("key"), call.argument("value")).apply();
                        result.success(null);
                    }
                    default -> result.notImplemented();
                }
            });
        engine.getPlatformViewsController().getRegistry().registerViewFactory("site.ihatetool/tool",
            new PlatformViewFactory(StandardMessageCodec.INSTANCE) {
                @Override public PlatformView create(android.content.Context context, int id, Object args) {
                    Map<?, ?> params = (Map<?, ?>) args;
                    String route = String.valueOf(params.get("route"));
                    dark = Boolean.TRUE.equals(params.get("dark"));
                    ToolWebView web = new ToolWebView(MainActivity.this, dark);
                    if (route.matches("/(?:tools/[a-z0-9-]+/|about/|privacy/|contact/)")) {
                        web.loadUrl(ToolWebView.ORIGIN + route);
                    }
                    return new PlatformView() {
                        @Override public View getView() { return web; }
                        @Override public void dispose() {
                            if (fileCallback != null) {
                                fileCallback.onReceiveValue(null);
                                fileCallback = null;
                            }
                            discardWriting();
                            web.destroy();
                        }
                    };
                }
            });
        purgeExports();
    }

    private void purgeExports() {
        File[] exports = new File(getCacheDir(), "exports").listFiles();
        if (exports == null) return;
        for (File directory : exports) {
            if (System.currentTimeMillis() - directory.lastModified() < 86400000L) continue;
            File[] files = directory.listFiles();
            if (files != null) for (File file : files) file.delete();
            directory.delete();
        }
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
        new AlertDialog.Builder(this, dark ? android.R.style.Theme_Material_Dialog_Alert : android.R.style.Theme_Material_Light_Dialog_Alert).setTitle(export.name)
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
        super.onDestroy();
    }

    private void toast(String text) { Toast.makeText(this, text, Toast.LENGTH_SHORT).show(); }
}
