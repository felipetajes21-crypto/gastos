package io.github.gastos.app;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;

/** As contas dos lembretes (Java puro, sem Android, para dar para testar no computador). */
final class Agenda {
    /** Um lembrete pronto: o site já mandou o dia, a hora e o texto. */
    static final class Item {
        final String id, data, hora, titulo, texto;
        Item(String id, String data, String hora, String titulo, String texto) {
            this.id = id; this.data = data; this.hora = hora; this.titulo = titulo; this.texto = texto;
        }
    }

    private Agenda() { }

    /** "2026-12-04" + "09:00" no fuso do celular. Devolve -1 se vier algo estranho. */
    static long quando(String data, String hora, TimeZone tz) {
        try {
            String[] d = data.split("-"), h = hora.split(":");
            Calendar c = Calendar.getInstance(tz);
            c.clear();
            c.setLenient(false);
            c.set(Integer.parseInt(d[0]), Integer.parseInt(d[1]) - 1, Integer.parseInt(d[2]), Integer.parseInt(h[0]), Integer.parseInt(h[1]), 0);
            return c.getTimeInMillis();
        } catch (Exception e) {
            return -1;
        }
    }

    private static boolean mesmoDia(long a, long b, TimeZone tz) {
        Calendar x = Calendar.getInstance(tz), y = Calendar.getInstance(tz);
        x.setTimeInMillis(a);
        y.setTimeInMillis(b);
        return x.get(Calendar.YEAR) == y.get(Calendar.YEAR) && x.get(Calendar.DAY_OF_YEAR) == y.get(Calendar.DAY_OF_YEAR);
    }

    /**
     * Os que chegaram a hora desde a última verificação. Só os de hoje: com o celular desligado
     * por dias, "vence hoje" de anteontem já não ajuda.
     */
    static List<Item> vencidos(List<Item> itens, long ultima, long agora, TimeZone tz) {
        List<Item> r = new ArrayList<>();
        for (Item i : itens) {
            long t = quando(i.data, i.hora, tz);
            if (t > ultima && t <= agora && mesmoDia(t, agora, tz)) r.add(i);
        }
        return r;
    }

    /** A hora do próximo lembrete depois de agora, ou -1 se não houver. */
    static long proximo(List<Item> itens, long agora, TimeZone tz) {
        long melhor = -1;
        for (Item i : itens) {
            long t = quando(i.data, i.hora, tz);
            if (t > agora && (melhor < 0 || t < melhor)) melhor = t;
        }
        return melhor;
    }
}
