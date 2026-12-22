package io.github.gastos.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Insets;
import android.graphics.Rect;
import android.graphics.drawable.ColorDrawable;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;

/**
 * Tela que mostra o site do Gastos dentro do app.
 * O app e a janelinha do widget usam o mesmo WebView "por baixo", então os dados são os mesmos.
 * Tudo que é novo aqui o site só usa se existir (o site novo funciona no app antigo e vice-versa).
 */
public abstract class WebActivity extends Activity {
    static final String SITE = "https://felipetajes21-crypto.github.io/gastos/";
    private static final int REQ_VOZ = 1;
    private static final int REQ_ARQUIVO = 2;
    private static final int REQ_NOTIF = 3;
    private static final int REQ_LEMBRETE = 4;
    private static final int ESCURO = 0xFF06070A, CLARO = 0xFFF4F3EF;

    protected WebView web;
    private FrameLayout raiz;
    private ValueCallback<Uri[]> arquivoCallback;
    private Uri fotoUri;               // onde a câmera salva a foto da nota
    private TextRecognizer leitor;     // leitor de texto do próprio celular (ML Kit, offline)

    /** Endereço que esta tela abre. */
    protected abstract String endereco();

    /** O app ocupa a tela toda (atrás das barras do sistema); a janelinha do widget não. */
    protected boolean pontaAPonta() { return true; }

    private SharedPreferences prefs() { return getSharedPreferences("app", MODE_PRIVATE); }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        raiz = new FrameLayout(this);
        raiz.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(raiz);
        if (pontaAPonta()) bordaABorda();
        // a cor do tema escolhido no app (pode ser diferente da do celular): pinta antes do site carregar, sem piscar
        String tema = prefs().getString("tema", "");
        aplicarCores(tema.isEmpty() ? sistemaEscuro() : "escuro".equals(tema));
        configurar(web);
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
            web.loadUrl(endereco());
        }
    }

    private boolean sistemaEscuro() {
        return (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
    }

    /** Android 15 (e 11+): o app desenha atrás das barras; o espaço delas vira margem com a cor do fundo. */
    private void bordaABorda() {
        if (Build.VERSION.SDK_INT < 30) return;
        Window w = getWindow();
        w.setDecorFitsSystemWindows(false);
        w.setStatusBarColor(0);
        w.setNavigationBarColor(0);
        if (Build.VERSION.SDK_INT >= 29) w.setNavigationBarContrastEnforced(false);
        raiz.setOnApplyWindowInsetsListener((v, insets) -> {
            Insets barras = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets teclado = insets.getInsets(WindowInsets.Type.ime());
            v.setPadding(barras.left, barras.top, barras.right, Math.max(barras.bottom, teclado.bottom));
            return WindowInsets.CONSUMED;
        });
    }

    /** Fundo e ícones das barras do sistema acompanhando o tema do app. */
    void aplicarCores(boolean escuro) {
        int cor = escuro ? ESCURO : CLARO;
        raiz.setBackgroundColor(cor);
        web.setBackgroundColor(cor);
        Window w = getWindow();
        if (pontaAPonta()) w.setBackgroundDrawable(new ColorDrawable(cor));
        if (Build.VERSION.SDK_INT < 30) { w.setStatusBarColor(cor); w.setNavigationBarColor(cor); }
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                int claro = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(escuro ? 0 : claro, claro);
            }
        } else {
            View d = w.getDecorView();
            int f = d.getSystemUiVisibility();
            int claro = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility(escuro ? f & ~claro : f | claro);
        }
    }

    private void configurar(WebView w) {
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.addJavascriptInterface(new Ponte(), "Android");

        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (u.toString().startsWith(SITE)) return false; // fica no app
                // links de fora (ex.: baixar o app, sites de bancos) abrem no navegador
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });

        w.setWebChromeClient(new WebChromeClient() {
            // "Restaurar backup" / "Importar CSV": abre o seletor de arquivos do celular
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (arquivoCallback != null) arquivoCallback.onReceiveValue(null);
                arquivoCallback = cb;
                boolean imagem = false;
                for (String t : params.getAcceptTypes()) if (t != null && t.startsWith("image")) imagem = true;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(imagem ? "image/*" : "*/*");
                Intent escolha = Intent.createChooser(i, imagem ? "Foto da nota" : "Escolha o arquivo");
                // "Foto da nota": além da galeria, oferece a câmera
                fotoUri = null;
                if (imagem) {
                    try {
                        File dir = new File(getCacheDir(), "fotos");
                        dir.mkdirs();
                        File f = new File(dir, "nota.jpg");
                        if (f.exists()) f.delete();
                        fotoUri = FileProvider.getUriForFile(WebActivity.this, getPackageName() + ".fotos", f);
                        Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                        cam.putExtra(MediaStore.EXTRA_OUTPUT, fotoUri);
                        cam.setClipData(ClipData.newRawUri("", fotoUri));
                        cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        escolha.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { cam });
                    } catch (Exception e) {
                        fotoUri = null;
                    }
                }
                try {
                    startActivityForResult(escolha, REQ_ARQUIVO);
                } catch (ActivityNotFoundException e) {
                    arquivoCallback = null;
                    return false;
                }
                return true;
            }
        });
    }

    private void js(String codigo) { if (web != null) web.evaluateJavascript(codigo, null); }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        // o widget (ou o leitor de notificações) pode ter mudado algo enquanto esta tela estava em segundo plano
        js("window.recarregarDados && window.recarregarDados(); window.renderAvisos && window.renderAvisos(); window.renderCompras && window.renderCompras(); window.renderLembretes && window.renderLembretes()");
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (leitor != null) leitor.close();
        if (web != null) {
            web.removeJavascriptInterface("Android");
            web.destroy();
        }
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_VOZ) {
            String texto = null;
            if (res == RESULT_OK && data != null) {
                ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (r != null && !r.isEmpty()) texto = r.get(0);
            }
            js("window.vozNativa && window.vozNativa(" + (texto == null ? "null" : JSONObject.quote(texto)) + ")");
        } else if (req == REQ_ARQUIVO && arquivoCallback != null) {
            Uri[] r = WebChromeClient.FileChooserParams.parseResult(res, data);
            // tirou a foto com a câmera: ela está no arquivo que passamos (o resultado vem sem endereço)
            if (r == null && res == RESULT_OK && fotoUri != null && new File(new File(getCacheDir(), "fotos"), "nota.jpg").length() > 0) r = new Uri[] { fotoUri };
            arquivoCallback.onReceiveValue(r);
            arquivoCallback = null;
        }
    }

    /** Abre o reconhecimento de voz do Google (o mesmo do teclado). */
    void ouvir() {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR");
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "pt-BR");
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Fale o gasto (ex.: 12 reais vôlei, 40 reais mercado)");
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try {
            startActivityForResult(i, REQ_VOZ);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Reconhecimento de voz indisponível. Instale/atualize o app Google.", Toast.LENGTH_LONG).show();
            js("window.vozNativa && window.vozNativa(null)");
        }
    }

    /** Salva o backup/CSV na pasta Downloads. Devolve "" se deu certo ou a mensagem de erro. */
    String salvarArquivo(String nome, String conteudo, String tipo) {
        try {
            byte[] bytes = conteudo.getBytes(StandardCharsets.UTF_8);
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, nome);
                v.put(MediaStore.Downloads.MIME_TYPE, tipo == null || tipo.isEmpty() ? "application/octet-stream" : tipo);
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return "Não consegui salvar o arquivo";
                try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                    if (os == null) return "Não consegui salvar o arquivo";
                    os.write(bytes);
                }
                return "";
            }
            // Android 8–9: manda pelo "Compartilhar" (Drive, e-mail, WhatsApp…)
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_SUBJECT, nome);
            i.putExtra(Intent.EXTRA_TEXT, conteudo);
            startActivity(Intent.createChooser(i, "Salvar " + nome));
            return "Escolha onde guardar o arquivo";
        } catch (Exception e) {
            return "Não consegui salvar: " + e.getMessage();
        }
    }

    /**
     * Backup automático: sempre o mesmo arquivo, Download/Gastos/gastos-backup-automatico.json
     * (substitui o anterior em vez de encher a pasta). Precisa de Android 10+.
     */
    String salvarBackup(String conteudo) {
        if (Build.VERSION.SDK_INT < 29) return "sem-suporte";
        try {
            String nome = "gastos-backup-automatico.json";
            String pasta = Environment.DIRECTORY_DOWNLOADS + "/Gastos/";
            ContentResolver cr = getContentResolver();
            Uri colecao = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            Uri uri = null;
            try (Cursor c = cr.query(colecao, new String[]{MediaStore.Downloads._ID},
                    MediaStore.Downloads.DISPLAY_NAME + "=? AND " + MediaStore.Downloads.RELATIVE_PATH + "=?", new String[]{nome, pasta}, null)) {
                if (c != null && c.moveToFirst()) uri = ContentUris.withAppendedId(colecao, c.getLong(0));
            }
            if (uri == null) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, nome);
                v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                v.put(MediaStore.Downloads.RELATIVE_PATH, pasta);
                uri = cr.insert(colecao, v);
            }
            if (uri == null) return "Não consegui criar o arquivo";
            try (OutputStream os = cr.openOutputStream(uri, "wt")) {
                if (os == null) return "Não consegui salvar o arquivo";
                os.write(conteudo.getBytes(StandardCharsets.UTF_8));
            }
            return "";
        } catch (Exception e) {
            return "Não consegui salvar: " + e.getMessage();
        }
    }

    /** Digital ou rosto disponível e cadastrado no celular? */
    boolean biometriaDisponivel() {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                BiometricManager bm = getSystemService(BiometricManager.class);
                return bm != null && bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS;
            }
            if (Build.VERSION.SDK_INT == 29) {
                BiometricManager bm = getSystemService(BiometricManager.class);
                return bm != null && bm.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS;
            }
            return Build.VERSION.SDK_INT == 28 && getPackageManager().hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
        } catch (Exception e) {
            return false;
        }
    }

    /** Pede a digital; responde para o site em window.biometriaResultado(true/false). */
    void autenticar() {
        if (Build.VERSION.SDK_INT < 28) { js("window.biometriaResultado && window.biometriaResultado(false)"); return; }
        try {
            BiometricPrompt.Builder b = new BiometricPrompt.Builder(this)
                .setTitle("Desbloquear o Gastos")
                .setSubtitle("Use a digital ou o rosto")
                .setNegativeButton("Usar PIN", getMainExecutor(), (d, w) -> js("window.biometriaResultado && window.biometriaResultado(false)"));
            if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK);
            b.build().authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { js("window.biometriaResultado && window.biometriaResultado(true)"); }
                @Override public void onAuthenticationError(int codigo, CharSequence msg) { js("window.biometriaResultado && window.biometriaResultado(false)"); }
            });
        } catch (Exception e) {
            js("window.biometriaResultado && window.biometriaResultado(false)");
        }
    }

    /** Liga os avisos de compra: permissão de notificar (Android 13+) e depois o "Acesso às notificações". */
    void ativarAvisos() {
        if (!BancoListener.podeNotificar(this) && Build.VERSION.SDK_INT >= 33) {
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
            return;
        }
        abrirAcessoNotificacoes();
    }

    private void abrirAcessoNotificacoes() {
        Intent i;
        if (Build.VERSION.SDK_INT >= 30) {
            i = new Intent(android.provider.Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS);
            i.putExtra(android.provider.Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                new android.content.ComponentName(this, BancoListener.class).flattenToString());
        } else {
            i = new Intent(android.provider.Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        }
        try { startActivity(i); }
        catch (Exception e) { startActivity(new Intent(android.provider.Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); }
    }

    /** Permissão para os lembretes. Se o Android não perguntar mais (já foi negada), abre as notificações do app. */
    void permitirLembretes() {
        if (!BancoListener.podeNotificar(this) && Build.VERSION.SDK_INT >= 33
                && (shouldShowRequestPermissionRationale(android.Manifest.permission.POST_NOTIFICATIONS) || !prefs().getBoolean("pediu-lembrete", false))) {
            prefs().edit().putBoolean("pediu-lembrete", true).apply();
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, REQ_LEMBRETE);
            return;
        }
        Intent i = new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
        i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName());
        try { startActivity(i); } catch (Exception ignored) { }
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        if (req == REQ_NOTIF) {
            if (BancoListener.podeNotificar(this)) abrirAcessoNotificacoes();
            else Toast.makeText(this, "Sem permissão de notificação o app não consegue te avisar das compras.", Toast.LENGTH_LONG).show();
            js("window.renderAvisos && window.renderAvisos()");
        }
        if (req == REQ_LEMBRETE) js("window.renderLembretes && window.renderLembretes()");
    }

    /** O que o site pode chamar (window.Android.xxx). */
    class Ponte {
        @JavascriptInterface
        public String avisosEstado() {
            return BancoListener.ativo(WebActivity.this) ? (BancoListener.podeNotificar(WebActivity.this) ? "ativo" : "sem-notificacao") : "desligado";
        }

        @JavascriptInterface
        public void ativarAvisos() { runOnUiThread(WebActivity.this::ativarAvisos); }

        @JavascriptInterface
        public void testarAviso() {
            runOnUiThread(() -> {
                if (!BancoListener.podeNotificar(WebActivity.this)) { ativarAvisos(); return; }
                CompraParser.Compra c = CompraParser.ler("teste", "Compra aprovada", "Compra de R$ 12,00 aprovada no crédito em VOLEI DA PRAIA");
                if (c != null) BancoListener.avisar(WebActivity.this, c, getPackageName());
                js("window.renderCompras && window.renderCompras()");
            });
        }

        @JavascriptInterface
        public void abrirInfoApp() {
            runOnUiThread(() -> {
                Intent i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
                try { startActivity(i); } catch (Exception ignored) { }
            });
        }

        @JavascriptInterface
        public void ouvir() { runOnUiThread(WebActivity.this::ouvir); }

        @JavascriptInterface
        public void fechar() { runOnUiThread(WebActivity.this::fecharRapido); }

        @JavascriptInterface
        public void abrirApp() {
            runOnUiThread(() -> {
                Intent i = new Intent(WebActivity.this, MainActivity.class);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
                fecharRapido();
            });
        }

        @JavascriptInterface
        public void atualizarWidget(String json) {
            GastosWidget.salvarResumo(getApplicationContext(), json);
        }

        @JavascriptInterface
        public String salvarArquivo(String nome, String conteudo, String tipo) {
            return WebActivity.this.salvarArquivo(nome, conteudo, tipo);
        }

        // ── novidades da Fase 5 (o site só usa se existirem) ──

        /** "escuro" ou "claro": pinta as barras do sistema e lembra para a próxima abertura. */
        @JavascriptInterface
        public void definirTema(String tema) {
            boolean escuro = "escuro".equals(tema);
            prefs().edit().putString("tema", escuro ? "escuro" : "claro").apply();
            runOnUiThread(() -> aplicarCores(escuro));
        }

        @JavascriptInterface
        public String biometriaDisponivel() { return WebActivity.this.biometriaDisponivel() ? "sim" : "nao"; }

        @JavascriptInterface
        public void autenticarBiometria() { runOnUiThread(WebActivity.this::autenticar); }

        @JavascriptInterface
        public String salvarBackup(String conteudo) { return WebActivity.this.salvarBackup(conteudo); }

        @JavascriptInterface
        public String comprasPendentes() { return Compras.listar(WebActivity.this); }

        @JavascriptInterface
        public void removerCompra(String id) { Compras.remover(WebActivity.this, id); }

        @JavascriptInterface
        public String appsDetectados() { return Compras.apps(WebActivity.this); }

        @JavascriptInterface
        public void ignorarApp(String pacote, boolean sim) { Compras.ignorar(WebActivity.this, pacote, sim); }

        @JavascriptInterface
        public void notificar(String titulo, String texto) { BancoListener.notificarSimples(WebActivity.this, titulo, texto); }

        /** Lista dos próximos avisos de contas: [{id, data, hora, titulo, texto}]. */
        @JavascriptInterface
        public void agendarLembretes(String json) { Lembretes.agendar(getApplicationContext(), json); }

        @JavascriptInterface
        public String lembretesEstado() { return Lembretes.estado(WebActivity.this); }

        @JavascriptInterface
        public void permitirLembretes() { runOnUiThread(WebActivity.this::permitirLembretes); }

        @JavascriptInterface
        public void testarLembrete(String titulo, String texto) { Lembretes.mostrar(getApplicationContext(), "teste", titulo, texto); }

        /** Foto da nota (JPEG em base64): o texto volta em window.textoNativo. */
        @JavascriptInterface
        public void lerTexto(String base64) { runOnUiThread(() -> WebActivity.this.lerTexto(base64)); }
    }

    /**
     * Lê o texto da foto da nota com o leitor do próprio celular (ML Kit: grátis, sem internet).
     * Devolve para o site, em window.textoNativo, as linhas com a posição de cada uma.
     */
    void lerTexto(String base64) {
        try {
            byte[] b = Base64.decode(base64, Base64.DEFAULT);
            Bitmap bmp = BitmapFactory.decodeByteArray(b, 0, b.length);
            if (bmp == null) { devolverTexto(null); return; }
            if (leitor == null) leitor = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            leitor.process(InputImage.fromBitmap(bmp, 0))
                    .addOnSuccessListener(this::devolverTexto)
                    .addOnFailureListener(e -> devolverTexto(null));
        } catch (Throwable e) {
            devolverTexto(null);
        }
    }

    private void devolverTexto(Text texto) {
        String json;
        try {
            JSONArray linhas = new JSONArray();
            if (texto != null) {
                for (Text.TextBlock bloco : texto.getTextBlocks()) {
                    for (Text.Line l : bloco.getLines()) {
                        Rect r = l.getBoundingBox();
                        JSONObject o = new JSONObject();
                        o.put("t", l.getText());
                        o.put("x", r == null ? 0 : r.left);
                        o.put("y", r == null ? 0 : r.top);
                        o.put("w", r == null ? 0 : r.width());
                        o.put("h", r == null ? 0 : r.height());
                        linhas.put(o);
                    }
                }
            }
            json = new JSONObject().put("linhas", linhas).toString();
        } catch (Exception e) {
            json = "{\"linhas\":[]}";
        }
        final String resposta = json;
        runOnUiThread(() -> js("window.textoNativo && window.textoNativo(" + JSONObject.quote(resposta) + ")"));
    }

    /** Só a janelinha do widget fecha; o app principal ignora. */
    protected void fecharRapido() { }
}
