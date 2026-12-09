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

## Página «partilhar este ecrã» (sem instalar nada)

Para mostrar o ecrã deste PC no telemóvel não é preciso o `.exe`: abre
<https://filiperemoto.vercel.app/agente.html> — ou faz duplo clique em
**`Abrir Agente.cmd`**, que só abre essa página no browser predefinido (sem
Node, sem PowerShell, sem `.exe`).

1. Carrega em **Partilhar este ecrã** e escolhe o ecrã ou a janela na janela do
   browser.
2. A página mostra o **código** e o **link** (reutiliza o teu código pessoal, se
   já houver um criado neste PC).
3. No telemóvel, abre o site normal com esse código/link: o ecrã aparece no
   separador **Ecrã**.

Detalhes:

- A partilha chega também a quem se ligue **depois** de ela começar (o agente
  chama cada dispositivo novo à medida que entra).
- Basta manter o separador aberto; fechá-lo termina a partilha. O browser mostra
  sempre o aviso de partilha ativa e podes parar por lá ou no botão **Parar**.
- Limites: é só ver — não controla rato/teclado (para isso continua a haver o
  agente `.exe`); não usa microfone; o browser do telemóvel não consegue
  partilhar.
- Precisa de `https://` (a página publicada serve) ou `localhost`; em `http://`
  de rede local os browsers não deixam partilhar.

## Estrutura

```
server.js           servidor local sem dependências (serve web/ em localhost)
Abrir Agente.cmd    atalho: abre a página do agente no browser (Windows)
web/                página publicada (HTML+CSS+JS, sem build)
  index.html        ecrã do código + aplicação
  agente.html       página «partilhar este ecrã» (abre no PC a mostrar)
  css/app.css       estilo Fluent (claro/escuro, telemóvel primeiro)
  css/agente.css    layout da página do agente
  js/peer.js        sala: anfitrião, presença, reencaminhamento, chamadas
  js/app.js         interface
  js/agente.js      partilha de ecrã a partir do browser
  vendor/peerjs*    biblioteca de sinalização/WebRTC (vendorizada)
  sw.js, manifest   instalação como app em qualquer telemóvel
android/            projeto do .apk (WebView + link pessoal pré-aberto)
  AndroidManifest.xml
  java/com/filiperemoto/MainActivity.java
pc/                 agente para PC (Windows): ver e controlar outro PC na rede
  agent.js          servidor do agente (HTTP + frames por SSE, sem dependências)
  frctl.cs          captura de ecrã e rato/teclado (compilado para frctl.exe)
  worker.ps1        alternativa em PowerShell, se não houver csc.exe
  web/              painel do agente (lista de PCs, visor, controlo)
tools/              build-apk.js, build-exe.js, selftest.js, room-test.js,
                    agent-test.js, exe-test.js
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
DOM, ficheiros do service worker e sintaxe, e testa a sala com PeerJS simulado
(`tools/room-test.js`), incluindo a partilha de ecrã para quem entra depois.

## Agente para PC (ver e controlar outro PC na rede)

O agente é para **PC → PC na mesma rede** (e também por VPN). Abre no PC a
controlar e mostra logo o endereço desse PC:

```powershell
dist\filiperemoto.exe --open          # abre http://192.168.1.88:8080
dist\filiperemoto.exe --port 8081 --pin 1234
node pc/agent.js --open               # em desenvolvimento
```

O painel mostra:

- **Este PC** — nome, sistema, ecrã e o endereço onde os outros PC se ligam
  (`http://192.168.1.88:8080`), mais as outras IPs (Wi-Fi, Radmin VPN, Tailscale).
- **PCs na rede** — *Procurar PCs* varre `192.168.1.1` até `.254` à procura de
  agentes ligados; a lista mostra o IP e o nome de cada um. O teu próprio PC
  aparece marcado como *este PC*, por isso também te podes controlar a ti próprio.
- **Ligar por endereço** — para redes VPN, onde o varrimento não chega:
  `26.22.143.196` (Radmin VPN) ou `100.x.x.x` (Tailscale).
- **Ecrã remoto** — vê o ecrã do PC escolhido e, com *Controlar* ligado, usa rato,
  roda, teclado e a caixa de texto para escrever.

Notas:

- A captura é feita em `pc/frctl.exe`, compilado uma vez a partir de `pc/frctl.cs`
  com o `csc.exe` do .NET Framework (~80 ms por fotograma, ~12 fps possíveis).
  Sem `csc.exe`, o agente recorre ao `worker.ps1` (PowerShell): funciona, mas
  arranca muito mais devagar em algumas máquinas.
- `--pin 1234` passa a exigir a chave para ver/controlar (o painel pede-a uma vez).
- `Ctrl+Alt+Del` não pode ser enviado por software, e os atalhos do próprio browser
  (`Ctrl+W`, `Ctrl+T`, `F5`) ficam no browser.
- O agente corre na sessão do utilizador com sessão iniciada: se o PC estiver
  bloqueado ou sem ninguém com sessão aberta, não há imagem.
- Enquanto corre sem `--pin`, qualquer PC da rede pode ver e controlar esse ecrã.

## Compilar as apps

```powershell
npm run build:apk      # dist/filiperemoto.apk  (aapt2 + d8 + apksigner, sem Gradle)
npm run build:exe      # dist/filiperemoto.exe  (Node SEA + postject)
npm.cmd install --no-save postject   # só uma vez, para o .exe
npm run test:agent     # testa o agente (ecrã, frames, input, varrimento)
npm run test:exe       # testa o executável já compilado
```

- **`.apk`** — WebView nativa, `minSdk 24`, `targetSdk 36`, assinada com
  `android/keystore.jks` (gerada automaticamente na primeira compilação).
  Instala-se em qualquer Android: `adb install -r dist\filiperemoto.apk`.
- **`.exe`** — agente LAN para Windows: embute o painel, o `agent.js`, o
  `worker.ps1` e o motor `frctl.exe`. Arranca e serve o painel no próprio PC
  (`--open` para abrir o browser). Não é a página: a página é o site publicado.

## Segurança

- O **código é a chave**: quem o tiver entra na sala. Trata-o como uma palavra-passe
  e gera um novo quando quiseres (Definições → *Gerar código novo*).
- O tráfego é cifrado pela própria WebRTC (DTLS-SRTP).
- A sinalização é pública (PeerJS): alguém com o mesmo código pode tentar entrar —
  é por isso que o código tem 8 caracteres de um alfabeto de 32 (1.099.511.627.776
  combinações).

## Licença

MIT — usa só em dispositivos teus.
