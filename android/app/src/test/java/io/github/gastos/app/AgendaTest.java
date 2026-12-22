package io.github.gastos.app;

import java.util.Arrays;
import java.util.List;
import java.util.TimeZone;

/**
 * Testes das contas dos lembretes (Java puro). Rodar:
 *   javac -d /tmp/cp android/app/src/main/java/io/github/gastos/app/Agenda.java android/app/src/test/java/io/github/gastos/app/AgendaTest.java
 *   java -cp /tmp/cp io.github.gastos.app.AgendaTest
 */
public class AgendaTest {
    static int ok = 0, falhas = 0;
    static final TimeZone SP = TimeZone.getTimeZone("America/Sao_Paulo");
    static void conferir(String nome, boolean cond) { if (cond) ok++; else { falhas++; System.out.println("✗ " + nome); } }
    static Agenda.Item item(String id, String data, String hora) { return new Agenda.Item(id, data, hora, "t", "x"); }
    static long em(String data, String hora) { return Agenda.quando(data, hora, SP); }
    static String ids(List<Agenda.Item> l) { StringBuilder s = new StringBuilder(); for (Agenda.Item i : l) s.append(i.id); return s.toString(); }

    public static void main(String[] a) {
        List<Agenda.Item> l = Arrays.asList(item("A", "2026-12-04", "09:00"), item("B", "2026-12-05", "09:00"), item("C", "2026-12-05", "09:00"), item("D", "2027-01-04", "09:00"));
        conferir("hora no fuso de São Paulo", em("2026-12-04", "09:00") == 1796385600000L);
        conferir("data estranha não quebra", Agenda.quando("abc", "9", SP) == -1 && Agenda.quando("2026-13-40", "09:00", SP) == -1);
        conferir("próximo é o mais cedo no futuro", Agenda.proximo(l, em("2026-12-03", "20:00"), SP) == em("2026-12-04", "09:00"));
        conferir("depois de tocar, vai para o seguinte", Agenda.proximo(l, em("2026-12-04", "09:00"), SP) == em("2026-12-05", "09:00"));
        conferir("sem mais nada: nenhum alarme", Agenda.proximo(l, em("2027-01-04", "09:00"), SP) == -1);
        conferir("na hora: mostra", "A".equals(ids(Agenda.vencidos(l, em("2026-12-03", "20:00"), em("2026-12-04", "09:00"), SP))));
        conferir("alarme atrasado 20 min: mostra", "A".equals(ids(Agenda.vencidos(l, em("2026-12-03", "20:00"), em("2026-12-04", "09:20"), SP))));
        conferir("não repete o que já mostrou", ids(Agenda.vencidos(l, em("2026-12-04", "09:20"), em("2026-12-04", "18:00"), SP)).isEmpty());
        conferir("dois no mesmo dia", "BC".equals(ids(Agenda.vencidos(l, em("2026-12-04", "18:00"), em("2026-12-05", "09:01"), SP))));
        conferir("celular desligado no dia: não mostra atrasado de ontem", "BC".equals(ids(Agenda.vencidos(l, em("2026-12-03", "20:00"), em("2026-12-05", "22:00"), SP))));
        conferir("antes da hora: nada", ids(Agenda.vencidos(l, em("2026-12-03", "20:00"), em("2026-12-04", "08:59"), SP)).isEmpty());
        System.out.println("agenda: " + ok + " ok, " + falhas + " falha(s)");
        if (falhas > 0) System.exit(1);
    }
}
