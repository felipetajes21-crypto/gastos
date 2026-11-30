package io.github.gastos.app;

/**
 * Testes do leitor de notificações (Java puro, sem Android). Rodar:
 *   javac -d /tmp/cp android/app/src/main/java/io/github/gastos/app/CompraParser.java android/app/src/test/java/io/github/gastos/app/CompraParserTest.java
 *   java -cp /tmp/cp io.github.gastos.app.CompraParserTest
 * Os textos seguem o formato das notificações e SMS de cada banco (valores e lojas trocados).
 */
public class CompraParserTest {
    static int ok = 0, falhas = 0;

    /** esperado: "gasto|45,90|Ifood|crédito", "entrada|150,00|Joao Silva|pix" ou null (não é compra) */
    static void caso(String banco, String pacote, String titulo, String texto, String esperado) {
        CompraParser.Compra c = CompraParser.ler(pacote, titulo, texto);
        String veio = c == null ? null : (c.entrada ? "entrada" : "gasto") + "|" + c.valor + "|" + c.onde + "|" + c.metodo;
        boolean bate = esperado == null ? veio == null : esperado.equals(veio);
        if (bate) ok++;
        else { falhas++; System.out.println("✗ " + banco + ": \"" + titulo + " / " + texto + "\"\n    esperava " + esperado + "\n    veio     " + veio); }
    }

    public static void main(String[] a) {
        // ── Nubank
        caso("Nubank", "com.nu.production", "Compra aprovada", "Compra de R$ 45,90 APROVADA em IFOOD *RESTAURANTE para o cartão com final 1234.", "gasto|45,90|Ifood|crédito");
        caso("Nubank débito", "com.nu.production", "Compra no débito aprovada", "Compra de R$ 23,50 no débito aprovada em PADARIA PAO QUENTE.", "gasto|23,50|Padaria Pao Quente|débito");
        caso("Nubank Pix enviado", "com.nu.production", "Pix enviado", "Você enviou um Pix de R$ 50,00 para MARIA SOUZA.", "gasto|50,00|Maria Souza|pix");
        caso("Nubank Pix recebido", "com.nu.production", "Transferência recebida", "Você recebeu uma transferência de R$ 150,00 de JOAO SILVA.", "entrada|150,00|Joao Silva|");
        caso("Nubank fatura (não é compra)", "com.nu.production", "Fatura fechada", "Sua fatura fechou em R$ 1.512,73. Vencimento em 05/12.", null);
        // ── Inter
        caso("Inter", "br.com.intermedium", "Compra aprovada", "Compra de R$ 32,50 no cartão final 1234 em SUPERMERCADO BOM PRECO aprovada.", "gasto|32,50|Supermercado Bom Preco|crédito");
        caso("Inter Pix recebido", "br.com.intermedium", "Pix recebido", "Você recebeu um Pix de R$ 200,00 de CARLOS LIMA.", "entrada|200,00|Carlos Lima|pix");
        // ── C6
        caso("C6", "com.c6bank.app", "Compra aprovada", "Compra de R$ 89,90 aprovada no crédito em AMAZON BR. Cartão final 1234.", "gasto|89,90|Amazon Br|crédito");
        // ── Itaú
        caso("Itaú", "com.itau", "Itaú", "Compra aprovada no seu cartão final 1234 no valor de R$ 120,00 em 21/11, às 14:30, SUPERMERCADO EXTRA.", "gasto|120,00|Supermercado Extra|crédito");
        caso("Itaú Pix", "com.itau", "Pix realizado", "Pix de R$ 35,00 realizado para JOSE PEREIRA.", "gasto|35,00|Jose Pereira|pix");
        // ── Bradesco
        caso("Bradesco", "com.bradesco", "Bradesco Cartões", "Compra aprovada no cartão final 1234: R$ 59,90 - DROGASIL - 21/11 14:30.", "gasto|59,90|Drogasil|crédito");
        caso("Bradesco valor", "com.bradesco", "Compra Aprovada", "Valor R$ 1.250,00 - LOJAS AMERICANAS - Cartão final 1234.", "gasto|1.250,00|Lojas Americanas|crédito");
        // ── Santander
        caso("Santander", "com.santander.app", "Santander", "Compra aprovada no cartão final 1234, R$ 75,00, em 21/11 às 10:30, POSTO SHELL.", "gasto|75,00|Posto Shell|crédito");
        // ── Mercado Pago
        caso("Mercado Pago", "com.mercadopago.wallet", "Pagamento aprovado", "Você pagou R$ 25,00 para Uber.", "gasto|25,00|Uber|");
        caso("Mercado Pago recebido", "com.mercadopago.wallet", "Você recebeu dinheiro", "Você recebeu R$ 100,00 de Ana Paula.", "entrada|100,00|Ana Paula|");
        // ── PicPay
        caso("PicPay", "com.picpay", "Pagamento realizado", "Você pagou R$ 15,00 para @fulano.silva", "gasto|15,00|Fulano Silva|");
        caso("PicPay Pix recebido", "com.picpay", "Pix recebido", "Você recebeu um Pix de R$ 40,00 de Beatriz Costa.", "entrada|40,00|Beatriz Costa|pix");
        // ── Pix recebido (genérico)
        caso("Pix recebido", "br.com.qualquerbanco", "Pix recebido!", "R$ 300,00 de MARIA SOUZA caiu na sua conta.", "entrada|300,00|Maria Souza|pix");
        caso("Caiu um Pix", "br.com.qualquerbanco", "Caiu um Pix", "Chegou um Pix de R$ 12,00 de PEDRO.", "entrada|12,00|Pedro|pix");
        // ── o que NÃO é compra
        caso("estorno", "com.nu.production", "Estorno", "Estorno de R$ 45,90 em IFOOD.", null);
        caso("recusada", "com.itau", "Compra negada", "Compra de R$ 300,00 não autorizada em LOJA X.", null);
        caso("código", "com.nu.production", "Código de verificação", "Seu código de verificação é 123456. Não compartilhe.", null);
        caso("WhatsApp", "com.whatsapp", "Joana", "Fiz uma compra de R$ 50,00 no mercado", null);
        caso("promoção", "com.mercadopago.wallet", "Oferta", "Cupom de R$ 10,00 para sua próxima compra.", null);
        caso("agendado", "com.itau", "Pix agendado", "Pix de R$ 100,00 agendado para 25/12.", null);

        // texto que vai para a caixa do app
        CompraParser.Compra c = CompraParser.ler("com.nu.production", "Compra aprovada", "Compra de R$ 1.250,00 APROVADA em MAGAZINE LUIZA para o cartão com final 1234.");
        String t = c == null ? null : c.textoParaAnotar();
        if ("magazine luiza 1250,00 crédito".equals(t)) ok++; else { falhas++; System.out.println("✗ textoParaAnotar: " + t); }
        CompraParser.Compra r = CompraParser.ler("br.com.intermedium", "Pix recebido", "Você recebeu um Pix de R$ 200,00 de CARLOS LIMA.");
        String tr = r == null ? null : r.textoParaAnotar();
        if ("recebi 200,00 pix de carlos lima".equals(tr)) ok++; else { falhas++; System.out.println("✗ textoParaAnotar (entrada): " + tr); }

        System.out.println("\nCompraParser: " + ok + " ok, " + falhas + " falha(s)");
        if (falhas > 0) System.exit(1);
    }
}
