# vkeq dungeon: development, admin and hosting notes

Sito personale in stile **mini-game**: un dungeon 3D in pixel art (Three.js) in cui il visitatore
muove un piccolo eroe incappucciato tra le stanze. Ogni stanza mostra un pezzo del mio mondo.

| Stanza | Oggetto | Contenuto |
| --- | --- | --- |
| Sala d'Ingresso | Bacheca, barili, casse | Benvenuto + comandi, aneddoti su petrolio e futures |
| Biblioteca | Leggio, scaffali, PC | Chi sono, citazioni di trading; sul PC il gioco "Leggi il nastro", il setup e aneddoti sui mercati |
| Sala del Tesoro | Forziere, colonne di monete, oro | Statistiche, equity curve, payout (una colonna per ognuno, con mese e importo), aneddoti sull'oro |
| Sala dei Portali | Portale, loghi 3D | Link ai social |
| Giardino segreto | Katana d'oro, libro | Dietro un muro della Sala del Tesoro: tre colpi di katana per aprirlo. Il libro mostra ogni volta un'altra frase della Bibbia. La katana taglia l'erba, che ricresce dopo venti secondi, e il bambù, che torna quando si cambia stanza |

## Modificare i contenuti (pannello admin)

Tutti i testi, i numeri e i link stanno in `src/content.json` e si modificano dal pannello admin
(payout, statistiche, social, bio, equity curve), senza toccare il codice.

- **Dal sito**: **Menu → Admin** (l'ultima riga) → password admin → si apre il pannello.
- **Prima volta** (per creare la password): apri `https://play.vkeq.trade/admin.html`, accedi con un token GitHub
  *fine-grained* (permesso *Contents: Read and write* solo su questo repository), poi menu **⋮ → Imposta password**.
  Il token viene salvato nel repo solo cifrato con la password (`public/admin-key.json`, AES-GCM + PBKDF2):
  usa una password lunga e unica. Se il token scade, rifai questo passaggio con un token nuovo.
- **Pubblica** fa un commit di `src/content.json`: GitHub Pages ricostruisce il sito in 1-2 minuti.
- **Anteprima** apre il dungeon con le modifiche prima di pubblicarle.
- **In locale** (`npm run dev`): `http://localhost:5173/admin.html` non chiede login e **Salva** scrive il file su disco.

## Privacy, termini, cookie e contatti

- I testi sono in `src/legal.js`, in inglese e in italiano. Si aprono dai link in basso nella schermata iniziale,
  da **Menu → Privacy e termini** e dagli indirizzi `/#privacy`, `/#terms`, `/#cookies`, `/#contacts`.
- Vanno corretti, data compresa, se cambiano l'hosting, l'email, i profili Discord e TikTok o quello che il gioco
  salva nel browser. `npm run check` avvisa se email e profili non sono uguali a quelli di `src/content.json`.
- Il gioco ricorda lingua, audio e trofei solo dopo un sì (`src/store.js`): senza, il browser tiene solo la risposta.
- I caratteri stanno in `src/fonts/` con le loro licenze: nessuna richiesta parte verso Google.

## Sviluppo

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # sito statico in dist/
npm run check    # mappa, telecamera, schermata del titolo, katana, frasi, pannelli, suoni, nastro del PC, memoria del browser e testi legali nelle due lingue
npm run icons    # logo in pixel: favicon.svg, favicon.ico, apple-touch-icon.png e icon-512.png in public/
npm run banner   # immagine delle anteprime dei link: public/banner.png (con npm run dev acceso)
npm run title    # disegni della schermata del titolo: src/title/ (con npm run dev acceso)
```

Il logo è disegnato in due mappe di pixel, 16x16 e 32x32, in `scripts/icons.mjs`: si cambia lì, poi si rilancia
`npm run icons`. La V delle anteprime e della schermata del titolo è un disegno a parte, in `scripts/title/kit.js`.

La schermata del titolo ha due disegni: `wide`, per PC, tablet in orizzontale e telefono girato, e `tall`, per gli schermi in piedi. Sono fotografie del
gioco vero ridipinte pixel per pixel da `scripts/title/`: se la Sala del Tesoro cambia, `npm run title` li rifà. Il titolo resta in inglese in tutte e due le
lingue. Le luci si accendono mentre il gioco carica, l'ultima è quella del forziere: subito dopo si legge PRESS START. A quel punto sono pronti i muri e il
ninja; le stanze si costruiscono dietro il disegno, e chi preme prima che siano finite viene sentito ed entra da solo appena lo sono.

Titolo e descrizione delle anteprime (Discord, Telegram, X...) sono nei tag in cima a `index.html`. L'immagine viene letta
da GitHub, dal ramo `main`: così resta valida anche quando il gioco cambia dominio. Le chat ricordano un'immagine dal suo
indirizzo: quando cambia, va aumentato il numero dopo `?v=` nei due tag di `index.html`.

Con `npm run dev` acceso, `npm run qa:game`, `qa:legal`, `qa:devices` e `qa:worst` provano il sito vero su computer, telefono e
tablet e lasciano le foto in `qa-shots/`. `npm run readme:images` rifà le immagini del README, mappa compresa.

I suoni sono registrazioni vere, in dieci pacchetti in `public/sounds/`: `scripts/sounds.mjs` li rifà da una cartella di registrazioni e
scrive in `LICENSE.txt` autore, pagina e licenza di ognuna. Volume, eco e distanza si cambiano nelle tabelle di `src/audio.js`.

Le frasi della Bibbia sono in `src/verses.js`, nelle due lingue: per aggiungerne una basta una riga in più.

Il gioco del PC, "Leggi il nastro", inventa ogni volta una scena: le quattro situazioni (assorbimento, esaurimento, rottura vera, niente da leggere)
e tutti i testi, spiegazioni comprese, sono in `src/tape.js`; il disegno e i pulsanti in `src/pc.js`. I mercati, la sessione e la regola della pagina
Setup arrivano da `src/content.json`: si cambiano dal pannello admin.

## Pubblicazione (GitHub Pages)

Il sito si pubblica da solo con GitHub Actions (`.github/workflows/deploy.yml`) a ogni push su `main`,
compresi i salvataggi fatti con **Pubblica** dal pannello admin.

Il dominio è **play.vkeq.trade** (file `public/CNAME`; con il CNAME la build usa il percorso `/`). `vkeq.trade` e `www` aprono la home, che sta su Vercel.

Da fare una volta sola:
1. GitHub → *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
2. Namecheap → *Domain List → vkeq.trade → Manage → Advanced DNS*: 1 record **CNAME**, host `play`, valore `vkeq.github.io.`
3. GitHub → *Settings → Pages → Custom domain*: `play.vkeq.trade` → Save, poi spunta **Enforce HTTPS**
   quando diventa disponibile (il certificato arriva da solo, di solito in meno di un'ora). Se non arriva: **Remove**,
   riscrivi il dominio e **Save**, così GitHub ricomincia da capo.

## Comandi di gioco

- **WASD / frecce** muoversi · **Shift** correre
- **Click / tap** sul pavimento per camminare, su un oggetto per raggiungerlo e aprirlo
- **Trascinare** (o **Q / R**) per girare la vista · **rotella / due dita** per lo zoom
- **E / Invio** interagire · **Spazio** colpo di katana (o tocca un barile, una cassa, un vaso, una torcia) · **M** menu rapido · **Esc** chiudere
