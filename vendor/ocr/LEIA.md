# Leitor de texto das notinhas (OCR)

Cópia local do [Tesseract.js](https://github.com/naptha/tesseract.js) (licença Apache 2.0, em `LICENSE`),
para ler a foto da nota sem internet e sem pagar nada. Só é baixado quando você usa "foto da nota".

- `tesseract.min.js`, `worker.min.js`: tesseract.js 6.0.1
- `tesseract-core-simd-lstm.wasm.js`: tesseract.js-core 6.0.0
- `por.traineddata.gz`: português (@tesseract.js-data/por 1.0.0, 4.0.0_best_int)

No app Android novo o celular usa o leitor do próprio Android (ML Kit, também grátis e offline), que é melhor com foto torta ou com sombra; este aqui é o reserva.
