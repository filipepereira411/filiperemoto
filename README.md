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
web/                página publicada (HTML+CSS+JS, sem build)
  index.html        ecrã do código + aplicação
  css/app.css       estilo Fluent (claro/escuro, telemóvel primeiro)
  js/peer.js        sala: anfitrião, presença, reencaminhamento, chamadas
  js/app.js         interface
  vendor/peerjs*    biblioteca de sinalização/WebRTC (vendorizada)
  sw.js, manifest   instalação como app em qualquer telemóvel
pc/                 serviço do PC (serve a página localmente e faz de agente)
android/            projeto do .apk (WebView + código pessoal pré-preenchido)
tools/              scripts de compilação (.exe e .apk)
vercel.json         publicação estática a partir de web/
```

## Desenvolvimento

```powershell
cd "C:\Users\JCPereira\Desktop\Filipe Pereira\filiperemoto"
npx serve web          # ou qualquer servidor estático em web/
```

Abrir duas janelas do browser, gerar o código numa e abrir o link na outra:
é a melhor forma de testar as duas pontas.

## Segurança

- O **código é a chave**: quem o tiver entra na sala. Trata-o como uma palavra-passe
  e gera um novo quando quiseres (Definições → *Gerar código novo*).
- O tráfego é cifrado pela própria WebRTC (DTLS-SRTP).
- A sinalização é pública (PeerJS): alguém com o mesmo código pode tentar entrar —
  é por isso que o código tem 8 caracteres de um alfabeto de 32 (1.099.511.627.776
  combinações).

## Licença

MIT — usa só em dispositivos teus.
