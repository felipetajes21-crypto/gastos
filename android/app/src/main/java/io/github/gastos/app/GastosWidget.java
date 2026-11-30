package io.github.gastos.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.Map;

/**
 * Widget da tela inicial. Pequeno (4x1): só a caixa "Digite o gasto…" e o microfone, transparente.
 * Esticado (4x2): cartão com o gasto do mês em cima. Se o app estiver com PIN ou valores ocultos, o valor vira "R$ ••••".
 */
public class GastosWidget extends AppWidgetProvider {
    private static final String PREFS = "widget";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, montar(ctx, mgr.getAppWidgetOptions(id)));
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opcoes) {
        mgr.updateAppWidget(id, montar(ctx, opcoes));   // mudou de tamanho
    }

    /** O site manda o resumo do mês ({titulo, valor, sub, oculto}) sempre que salva algo. */
    static void salvarResumo(Context ctx, String json) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("resumo", json == null ? "" : json).apply();
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, GastosWidget.class));
        for (int id : ids) mgr.updateAppWidget(id, montar(ctx, mgr.getAppWidgetOptions(id)));
    }

    private static RemoteViews montar(Context ctx, Bundle opcoes) {
        // Android 12+: o próprio sistema escolhe o layout pelo tamanho; antes disso, decidimos pela altura
        if (Build.VERSION.SDK_INT >= 31) {
            Map<SizeF, RemoteViews> tamanhos = new HashMap<>();
            tamanhos.put(new SizeF(180f, 40f), pequeno(ctx));
            tamanhos.put(new SizeF(180f, 110f), grande(ctx));
            return new RemoteViews(tamanhos);
        }
        int altura = opcoes == null ? 0 : opcoes.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
        return altura >= 110 ? grande(ctx) : pequeno(ctx);
    }

    private static RemoteViews pequeno(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget);
        v.setOnClickPendingIntent(R.id.campo, rapido(ctx, false, 1));
        v.setOnClickPendingIntent(R.id.mic, rapido(ctx, true, 2));
        return v;
    }

    private static RemoteViews grande(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_grande);
        String titulo = "Gasto no mês", valor = "R$ —", sub = "";
        try {
            JSONObject r = new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("resumo", "{}"));
            titulo = r.optString("titulo", titulo);
            valor = r.optBoolean("oculto") ? "R$ ••••" : r.optString("valor", valor);
            sub = r.optBoolean("oculto") ? "" : r.optString("sub", "");
        } catch (Exception ignored) { }
        v.setTextViewText(R.id.titulo, titulo);
        v.setTextViewText(R.id.valor, valor);
        v.setTextViewText(R.id.sub, sub);
        v.setOnClickPendingIntent(R.id.campo, rapido(ctx, false, 3));
        v.setOnClickPendingIntent(R.id.mic, rapido(ctx, true, 4));
        Intent app = new Intent(ctx, MainActivity.class);
        app.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(R.id.topo, PendingIntent.getActivity(ctx, 5, app, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }

    private static PendingIntent rapido(Context ctx, boolean voz, int codigo) {
        Intent i = new Intent(ctx, QuickActivity.class);
        i.putExtra(QuickActivity.EXTRA_VOZ, voz);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        return PendingIntent.getActivity(ctx, codigo, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
