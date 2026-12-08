# Filipe Remoto

**Um código pessoal, um link pessoal — e todos os teus dispositivos ficam ligados.**

Telemóvel, PC e tablet no mesmo "sítio": mensagens, fotografias, partilha de ecrã e
chamada de voz, diretamente entre os dispositivos (WebRTC). Sem contas, sem base de
dados, sem servidores nossos.

🔗 Página: <https://filiperemoto.vercel.app>

---

## Como se usa

1. Abre a página e carrega em **Gerar o meu código pessoal**.
2. Ficas com um **código** (ex.: `7K2M-9QXD`) e um **link pessoal**
   (`https://filiperemoto.vercel.app/#7K2M-9QXD`).
3. Manda esse link/código aos teus outros dispositivos (ou a outra pessoa).
   Quem o abrir entra na mesma sala — **dois, três, quantos quiseres**.
4. A partir daí: mensagens, fotografias, ecrã partilhado e chamada de voz.

Quem gera o código do outro lado faz exatamente o mesmo: gera o código dele e
tu ligas-te a ele. Um código = uma sala.

## Como funciona por dentro

```
dispositivo A ─┐
dispositivo B ─┼─ WebRTC (dados/média, cifrado ponto a ponto) ─ cadeia direta
dispositivo C ─┘
        ↑
        └── sinalização pública PeerJS (só serve para os dispositivos se encontrarem)
```

- O **primeiro** dispositivo que abre o código fica como **anfitrião** e reencaminha
  o tráfego entre os restantes (topologia em estrela). Se sair, a sala desfaz-se —
  basta voltar a abrir o código.
- O código é o identificador da sala no serviço de sinalização. O conteúdo
  (mensagens, ficheiros, vídeo, áudio) **nunca** passa por lá: vai direto entre
  dispositivos.
- Tudo estático: a página é servida pelo Vercel, não há backend.

## Limites reais (para não haver ilusões)

| Função | Onde funciona |
|---|---|
| Mensagens e fotografias | Todos os dispositivos |
| Chamada de voz | Todos os dispositivos (precisa do microfone e de HTTPS) |
| Partilhar o ecrã | Do PC (Edge/Chrome) para os outros — o browser do telemóvel não deixa partilhar |
| Controlar rato/teclado do PC | Só com o agente `.exe` ligado ao mesmo código |

## Estrutura

```
server.js           servidor local sem dependências (serve web/ em localhost)
web/                página publicada (HTML+CSS+JS, sem build)
  index.html        ecrã do código + aplicação
  css/app.css       estilo Fluent (claro/escuro, telemóvel primeiro)
  js/peer.js        sala: anfitrião, presença, reencaminhamento, chamadas
  js/app.js         interface
  vendor/peerjs*    biblioteca de sinalização/WebRTC (vendorizada)
  sw.js, manifest   instalação como app em qualquer telemóvel
android/            projeto do .apk (WebView + link pessoal pré-aberto)
  AndroidManifest.xml
  java/com/filiperemoto/MainActivity.java
tools/              build-apk.js, build-exe.js, selftest.js
vercel.json         publicação estática a partir de web/
```

## Desenvolvimento

```powershell
cd "C:\Users\JCPereira\Desktop\Filipe Pereira\filiperemoto"
npm start              # node server.js → http://localhost:3000
$env:PORT=8080; node server.js --open
```

`server.js` serve a pasta `web/` sem dependências (bloqueia ficheiros ocultos e
travessias de caminho). Em `http://` de rede local o browser não deixa usar o
microfone — para chamadas usa `localhost` ou a página publicada.

Abrir duas janelas do browser, gerar o código numa e abrir o link na outra:
é a melhor forma de testar as duas pontas. `npm test` verifica referências do
DOM, ficheiros do service worker e sintaxe, sem browser.

## Compilar as apps

```powershell
npm run build:apk      # dist/filiperemoto.apk  (aapt2 + d8 + apksigner, sem Gradle)
npm run build:exe      # dist/filiperemoto.exe  (Node SEA + postject)
npm.cmd install --no-save postject   # só uma vez, para o .exe
```

- **`.apk`** — WebView nativa, `minSdk 24`, `targetSdk 36`, assinada com
  `android/keystore.jks` (gerada automaticamente na primeira compilação).
  Instala-se em qualquer Android: `adb install -r dist\filiperemoto.apk`.
- **`.exe`** — embute `web/` e serve em `http://localhost:3000`; abre com
  `--open`. Não substitui o browser: é a versão "duplo clique" da página.

## Segurança

- O **código é a chave**: quem o tiver entra na sala. Trata-o como uma palavra-passe
  e gera um novo quando quiseres (Definições → *Gerar código novo*).
- O tráfego é cifrado pela própria WebRTC (DTLS-SRTP).
- A sinalização é pública (PeerJS): alguém com o mesmo código pode tentar entrar —
  é por isso que o código tem 8 caracteres de um alfabeto de 32 (1.099.511.627.776
  combinações).

## Licença

MIT — usa só em dispositivos teus.
