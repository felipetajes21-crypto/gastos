package io.github.gastos.app;

import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

/**
 * Caixa de "compras detectadas": o que o BancoListener achou nas notificações e ainda não foi
 * confirmado nem ignorado no app. Fica só neste aparelho (SharedPreferences).
 * Também guarda quais apps já mandaram compras e quais o usuário escolheu ignorar.
 */
final class Compras {
    private static final String PREFS = "compras";
    private static final String LISTA = "pendentes";
    private static final String APPS = "apps";
    private static final String IGNORADOS = "ignorados";
    private static final int MAXIMO = 40;

    private Compras() { }

    private static SharedPreferences p(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** Guarda a compra na caixa de entrada e anota o app que avisou. */
    static synchronized String adicionar(Context ctx, CompraParser.Compra c, String pacote, int aviso) {
        try {
            JSONArray lista = new JSONArray(p(ctx).getString(LISTA, "[]"));
            String id = Long.toString(System.currentTimeMillis(), 36) + Integer.toString(aviso & 0xfff, 36);
            JSONObject o = new JSONObject()
                .put("id", id).put("quando", System.currentTimeMillis())
                .put("entrada", c.entrada).put("valor", c.valor).put("onde", c.onde == null ? "" : c.onde)
                .put("metodo", c.metodo).put("texto", c.textoParaAnotar()).put("titulo", c.titulo())
                .put("pacote", pacote == null ? "" : pacote).put("app", nomeDoApp(ctx, pacote)).put("aviso", aviso);
            JSONArray nova = new JSONArray().put(o);
            for (int i = 0; i < lista.length() && nova.length() < MAXIMO; i++) nova.put(lista.get(i));
            Set<String> apps = new HashSet<>(p(ctx).getStringSet(APPS, new HashSet<>()));
            if (pacote != null && !pacote.isEmpty()) apps.add(pacote);
            p(ctx).edit().putString(LISTA, nova.toString()).putStringSet(APPS, apps).apply();
            return id;
        } catch (Exception e) {
            return null;
        }
    }

    static synchronized String listar(Context ctx) { return p(ctx).getString(LISTA, "[]"); }

    /** Tira da caixa (confirmada ou ignorada) e apaga o aviso da barra de notificações. */
    static synchronized void remover(Context ctx, String id) {
        try {
            JSONArray lista = new JSONArray(p(ctx).getString(LISTA, "[]")), nova = new JSONArray();
            for (int i = 0; i < lista.length(); i++) {
                JSONObject o = lista.getJSONObject(i);
                if (id != null && id.equals(o.optString("id"))) {
                    NotificationManager nm = ctx.getSystemService(NotificationManager.class);
                    if (nm != null && o.optInt("aviso") != 0) nm.cancel(o.optInt("aviso"));
                } else nova.put(o);
            }
            p(ctx).edit().putString(LISTA, nova.toString()).apply();
        } catch (Exception ignored) { }
    }

    static int quantas(Context ctx) {
        try { return new JSONArray(listar(ctx)).length(); } catch (Exception e) { return 0; }
    }

    static boolean ignorado(Context ctx, String pacote) {
        return pacote != null && p(ctx).getStringSet(IGNORADOS, new HashSet<>()).contains(pacote);
    }

    static synchronized void ignorar(Context ctx, String pacote, boolean sim) {
        Set<String> s = new HashSet<>(p(ctx).getStringSet(IGNORADOS, new HashSet<>()));
        if (sim) s.add(pacote); else s.remove(pacote);
        p(ctx).edit().putStringSet(IGNORADOS, s).apply();
    }

    /** Apps que já mandaram compras (e os ignorados), com o nome que aparece no celular. */
    static String apps(Context ctx) {
        Set<String> todos = new HashSet<>(p(ctx).getStringSet(APPS, new HashSet<>()));
        Set<String> ign = p(ctx).getStringSet(IGNORADOS, new HashSet<>());
        todos.addAll(ign);
        JSONArray out = new JSONArray();
        try {
            for (String pac : todos) out.put(new JSONObject().put("pacote", pac).put("nome", nomeDoApp(ctx, pac)).put("ignorado", ign.contains(pac)));
        } catch (Exception ignored) { }
        return out.toString();
    }

    static String nomeDoApp(Context ctx, String pacote) {
        if (pacote == null || pacote.isEmpty()) return "";
        try {
            PackageManager pm = ctx.getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pacote, 0);
            return pm.getApplicationLabel(ai).toString();
        } catch (Exception e) {
            return pacote;
        }
    }
}
