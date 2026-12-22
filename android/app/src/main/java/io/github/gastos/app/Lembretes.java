package io.github.gastos.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.TimeZone;

/**
 * Lembretes de contas ("Fatura Nubank vence amanhã"). O site manda a lista dos próximos 60 dias, já com o
 * texto; aqui ela fica guardada no celular e um alarme acorda na hora do próximo, mesmo com o app fechado.
 * Depois de reiniciar o celular, atualizar o app ou mudar a hora, o alarme é marcado de novo.
 */
public class Lembretes extends BroadcastReceiver {
    static final String CANAL = "lembretes";
    private static final String TOCOU = "io.github.gastos.app.LEMBRETE";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        try { verificar(ctx.getApplicationContext()); } catch (Exception ignored) { /* nunca derruba o app */ }
    }

    private static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences("lembretes", Context.MODE_PRIVATE); }

    private static List<Agenda.Item> ler(String json) {
        List<Agenda.Item> r = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(json == null ? "[]" : json);
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                r.add(new Agenda.Item(o.getString("id"), o.getString("data"), o.getString("hora"), o.getString("titulo"), o.optString("texto")));
            }
        } catch (Exception ignored) { /* lista estragada: fica sem lembretes até o site mandar outra */ }
        return r;
    }

    /** O site mandou a lista nova (a cada mudança nos dados e ao abrir o app). "[]" desliga tudo. */
    static synchronized void agendar(Context ctx, String json) {
        SharedPreferences p = prefs(ctx);
        // antes de trocar a lista, mostra o que já devia ter tocado (o alarme pode atrasar alguns minutos)
        if (p.contains("ultima")) mostrarVencidos(ctx);
        else p.edit().putLong("ultima", System.currentTimeMillis()).apply();
        p.edit().putString("lista", json).apply();
        // conta paga (ou lembrete de ontem): o aviso que ainda está na barra some
        Set<String> valem = new HashSet<>();
        for (Agenda.Item i : ler(json)) valem.add(i.id);
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        Set<String> ficam = new HashSet<>();
        for (String id : p.getStringSet("na-barra", new HashSet<>())) {
            if (valem.contains(id)) ficam.add(id);
            else if (nm != null) nm.cancel(CANAL, id.hashCode());
        }
        p.edit().putStringSet("na-barra", ficam).apply();
        marcarProximo(ctx);
    }

    static synchronized void verificar(Context ctx) {
        mostrarVencidos(ctx);
        marcarProximo(ctx);
    }

    private static void mostrarVencidos(Context ctx) {
        SharedPreferences p = prefs(ctx);
        long agora = System.currentTimeMillis(), ultima = Math.min(p.getLong("ultima", agora), agora);
        Set<String> barra = new HashSet<>(p.getStringSet("na-barra", new HashSet<>()));
        for (Agenda.Item i : Agenda.vencidos(ler(p.getString("lista", "[]")), ultima, agora, TimeZone.getDefault())) {
            mostrar(ctx, i.id, i.titulo, i.texto);
            barra.add(i.id);
        }
        p.edit().putLong("ultima", agora).putStringSet("na-barra", barra).apply();
    }

    private static void marcarProximo(Context ctx) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 0, new Intent(ctx, Lembretes.class).setAction(TOCOU), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long t = Agenda.proximo(ler(prefs(ctx).getString("lista", "[]")), System.currentTimeMillis(), TimeZone.getDefault());
        if (t < 0) am.cancel(pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);   // não precisa de permissão de alarme exato
    }

    /** Mostra um lembrete agora; tocar nele abre o app. */
    static void mostrar(Context ctx, String id, String titulo, String texto) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null || !BancoListener.podeNotificar(ctx)) return;
        if (nm.getNotificationChannel(CANAL) == null) {
            NotificationChannel ch = new NotificationChannel(CANAL, "Lembretes de contas", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Avisa antes de a fatura e as contas fixas vencerem.");
            nm.createNotificationChannel(ch);
        }
        Intent i = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(ctx, 8, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        nm.notify(CANAL, id.hashCode(), new Notification.Builder(ctx, CANAL)
            .setSmallIcon(R.drawable.ic_notif).setColor(ctx.getColor(R.color.acento))
            .setContentTitle(titulo).setContentText(texto).setStyle(new Notification.BigTextStyle().bigText(texto))
            .setCategory(Notification.CATEGORY_REMINDER).setContentIntent(pi).setAutoCancel(true).build());
    }

    /** "ok", "sem-notificacao" (falta a permissão) ou "canal-desligado" (desligou só os lembretes nas configurações). */
    static String estado(Context ctx) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null || !BancoListener.podeNotificar(ctx) || !nm.areNotificationsEnabled()) return "sem-notificacao";
        NotificationChannel ch = nm.getNotificationChannel(CANAL);
        return ch != null && ch.getImportance() == NotificationManager.IMPORTANCE_NONE ? "canal-desligado" : "ok";
    }
}
