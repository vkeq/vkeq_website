// The legal texts, in both languages. They are fixed and written here: nothing from outside ever goes into this HTML.
// If the hosting, the mailbox, the profiles or what the game saves changes, change them too (and the date).
const mail = '<a href="mailto:vkeq.nq@gmail.com">vkeq.nq@gmail.com</a>';
const out = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const discord = out('https://discord.com/users/692789059323560017', 'Discord');
const tiktok = out('https://tiktok.com/@vkeq.nq', 'TikTok');
const three = out('https://github.com/mrdoob/three.js/blob/dev/LICENSE', 'three.js');
const ofl = (text) => out('https://openfontlicense.org', text);
const kaykit = out('https://kaylousberg.com', 'KayKit');
const web = out('https://worldenglish.bible', 'World English Bible');
const riveduta = out('https://ebible.org/bible/details.php?id=ita1927', 'Riveduta 1927');
const cc0 = out('https://creativecommons.org/publicdomain/zero/1.0/', 'CC0');
const ccby = out('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0');
const coins = out('https://opengameart.org/content/coins-sound-effects-library', 'Coins Sound Effects Library');
const footstep = out('https://freesound.org/s/403167/', 'Footstep_Tile.wav');
const answer = (yes, no) => `<p id="answer" role="status"></p><p class="pair"><button type="button" data-answer="yes">${yes}</button><button type="button" data-answer="no">${no}</button></p>`;

export const PAGES = ['privacy', 'terms', 'cookies', 'contacts'];

export const LEGAL = {
  en: {
    names: { privacy: 'Privacy', terms: 'Terms', cookies: 'Cookies', contacts: 'Contacts' },
    updated: 'Last changed on 30 December 2026',
    privacy: `
      <p>This is the personal game of vkeq, in Italy. vkeq decides how the data below are used (the “controller”) and answers at ${mail}.</p>
      <h3>What is used when you play</h3>
      <ul>
        <li><b>Technical data.</b> GitHub, which hosts the game, receives your IP address, the time of the visit and the kind of browser. They are needed to send you the game and to keep it safe. Legal basis: legitimate interest (art. 6.1.f GDPR).</li>
        <li><b>Your choices.</b> If you accept, your browser remembers the language, whether music and effects are on, and the quests you have done. They stay on your device. Legal basis: your consent, which you can take back under <a href="#cookies">Cookies</a>.</li>
        <li><b>What you write.</b> If you send a message, it is used only to answer you, because you asked.</li>
      </ul>
      <p>There are no analytics, no advertising and no profiles of players, and no decision is made by a machine. Your data are not sold. Where you walk in the dungeon stays on your device and is forgotten when you leave.</p>
      <h3>Who receives them</h3>
      <p>GitHub (hosting) and Google (the mailbox) handle them under their own rules. They can process them in the United States, under the EU-U.S. Data Privacy Framework or the standard contractual clauses of the European Commission.</p>
      <h3>For how long</h3>
      <p>Technical data stay for the time set by GitHub: vkeq does not copy them. Messages stay for as long as the conversation needs. Your choices stay in your browser until you delete them.</p>
      <h3>Your rights</h3>
      <p>You can ask to see, correct or delete your data, to receive a copy, to limit their use or to object to it, and you can take back your consent whenever you like. Write to the address above. You can also complain to the ${out('https://www.garanteprivacy.it', 'Italian data protection authority')} or to the one of your country.</p>
      <p>You do not have to give any data. Without the technical ones, though, the game cannot reach you.</p>
      <p>The links to Discord, TikTok, Spotify and Last.fm take you to sites with their own rules.</p>`,
    terms: `
      <p>This game belongs to vkeq, a private person, and it is not a business: nothing is sold here and nothing is asked in return. By playing you accept these few rules.</p>
      <h3>Trading</h3>
      <p>The dungeon tells how vkeq trades and shows personal results. It is a personal story, not financial advice and not an invitation to invest. Past results say nothing about future ones. Trading can cost you all the money you put in, and sometimes more: decide for yourself, or ask a qualified adviser.</p>
      <p>The market stories hidden in the objects are there for fun and can contain mistakes.</p>
      <h3>What you find here</h3>
      <p>The rooms, the music, the texts and the code are by vkeq. You can play, share the link and take screenshots. To use them in something of yours, ask first.</p>
      <p>These parts were made by others:</p>
      <ul>
        <li>Typefaces: Press Start 2P by CodeMan38 and Pixelify Sans by Stefie Justprince, with some letters redrawn, ${ofl('Open Font License')}.</li>
        <li>3D library: ${three}, by the three.js authors, MIT licence.</li>
        <li>3D models of walls, furniture and hero, with the way the hero moves: ${kaykit} by Kay Lousberg, ${cc0} licence, recoloured.</li>
        <li>Sounds, cut, filtered and mixed: ${coins} by Little Robot Sound Factory and ${footstep} by FallujahQc, ${ccby} licence. All the others are ${cc0}: thanks to Kenney, rubberduck, qubodup, Vehicle, StarNinjas, the USC Cinema archive and all who share their recordings on Freesound.</li>
        <li>Bible verses: ${web} in English and ${riveduta} in Italian, both in the public domain.</li>
        <li>The names and the logos of Discord, TikTok, Spotify and Last.fm belong to their owners.</li>
      </ul>
      <h3>Use of the game</h3>
      <p>The game is offered as it is. It can change, break or close without notice, and vkeq does not answer for what is on the sites it links to. Within the limits of the law, vkeq is not responsible for damage that comes from using it. Please do not attack it or try to break it.</p>
      <h3>Law</h3>
      <p>Italian law applies. If you live elsewhere, you keep the protection that the law of your country gives to consumers.</p>`,
    cookies: `
      <p>This game has no cookies and does not follow you around. With your permission it uses the memory of your browser (“local storage”) for three small things:</p>
      <ul>
        <li><code>vkeq-lang</code> the language you chose</li>
        <li><code>vkeq-audio</code> whether music and effects are on</li>
        <li><code>vkeq-quests</code> the quests you have done and what you found on the way</li>
      </ul>
      <p>If you decline, none of them is saved. In both cases the browser keeps your answer (<code>vkeq-cookies</code>), so that you are not asked at every visit. All of it stays on your device until you delete it, and nobody else can read it.</p>
      ${answer('Accept', 'Decline')}`,
    contacts: `
      <p>The quickest way to reach vkeq is a message on ${discord} or ${tiktok}.</p>
      <p>For requests about your data, the address is in the <a href="#privacy">Privacy</a> section.</p>
      <p>If you think that something here breaks your rights, write first: it will be looked at and, if needed, removed.</p>`,
    choice: { yes: 'You accepted: language, sound and trophies are remembered.', no: 'You declined: nothing is remembered.', none: 'You have not answered yet: nothing is remembered.' },
  },
  it: {
    names: { privacy: 'Privacy', terms: 'Termini', cookies: 'Cookie', contacts: 'Contatti' },
    updated: 'Ultima modifica: 30 dicembre 2026',
    privacy: `
      <p>Questo è il gioco personale di vkeq, in Italia. vkeq decide come si usano i dati descritti qui (è il “titolare del trattamento”) e risponde a ${mail}.</p>
      <h3>Che cosa si usa quando giochi</h3>
      <ul>
        <li><b>Dati tecnici.</b> GitHub, che ospita il gioco, riceve il tuo indirizzo IP, l’ora della visita e il tipo di browser. Servono a mandarti il gioco e a tenerlo sicuro. Base giuridica: legittimo interesse (art. 6.1.f GDPR).</li>
        <li><b>Le tue scelte.</b> Se accetti, il browser ricorda la lingua, se musica ed effetti sono accesi e le quest che hai finito. Restano sul tuo dispositivo. Base giuridica: il tuo consenso, che puoi ritirare in <a href="#cookies">Cookie</a>.</li>
        <li><b>Quello che scrivi.</b> Se mandi un messaggio, serve solo a risponderti, perché lo hai chiesto tu.</li>
      </ul>
      <p>Non ci sono statistiche su chi gioca, pubblicità o profili, e nessuna decisione è presa da una macchina. I tuoi dati non si vendono. Dove cammini nel dungeon resta sul tuo dispositivo e si dimentica quando esci.</p>
      <h3>Chi li riceve</h3>
      <p>GitHub (ospita il gioco) e Google (la casella di posta) li trattano con le loro regole. Possono farlo negli Stati Uniti, in base al Data Privacy Framework fra UE e USA o alle clausole contrattuali tipo della Commissione europea.</p>
      <h3>Per quanto tempo</h3>
      <p>I dati tecnici restano per il tempo stabilito da GitHub: vkeq non ne fa copie. I messaggi restano finché servono alla conversazione. Le tue scelte restano nel browser finché non le cancelli.</p>
      <h3>I tuoi diritti</h3>
      <p>Puoi chiedere di vedere, correggere o cancellare i tuoi dati, di averne una copia, di limitarne l’uso o di opporti, e puoi ritirare il consenso quando vuoi. Scrivi all’indirizzo qui sopra. Puoi anche fare reclamo al ${out('https://www.garanteprivacy.it', 'Garante per la protezione dei dati personali')} o all’autorità del tuo Paese.</p>
      <p>Non devi dare nessun dato. Senza quelli tecnici, però, il gioco non può raggiungerti.</p>
      <p>I link a Discord, TikTok, Spotify e Last.fm portano a siti con regole proprie.</p>`,
    terms: `
      <p>Questo gioco è di vkeq, una persona privata, e non è un’attività: qui non si vende niente e non si chiede niente in cambio. Giocando accetti queste poche regole.</p>
      <h3>Trading</h3>
      <p>Il dungeon racconta come vkeq fa trading e mostra risultati personali. È un racconto personale: non è consulenza finanziaria e non è un invito a investire. I risultati passati non dicono niente su quelli futuri. Con il trading puoi perdere tutto il denaro che metti, a volte anche di più: decidi con la tua testa o chiedi a un consulente abilitato.</p>
      <p>Le storie sui mercati nascoste negli oggetti sono lì per divertire e possono contenere errori.</p>
      <h3>Quello che trovi qui</h3>
      <p>Le stanze, la musica, i testi e il codice sono di vkeq. Puoi giocare, condividere il link e fare screenshot. Per usarli in qualcosa di tuo, chiedi prima.</p>
      <p>Queste parti sono di altri:</p>
      <ul>
        <li>Caratteri: Press Start 2P di CodeMan38 e Pixelify Sans di Stefie Justprince, con alcune lettere ridisegnate, ${ofl('Open Font License')}.</li>
        <li>Libreria 3D: ${three}, dei three.js authors, licenza MIT.</li>
        <li>Modelli 3D di muri, mobili ed eroe, con i suoi movimenti: ${kaykit} di Kay Lousberg, licenza ${cc0}, ricolorati.</li>
        <li>Suoni, tagliati, filtrati e mescolati: ${coins} di Little Robot Sound Factory e ${footstep} di FallujahQc, licenza ${ccby}. Tutti gli altri sono ${cc0}: grazie a Kenney, rubberduck, qubodup, Vehicle, StarNinjas, all’archivio USC Cinema e a chi condivide le sue registrazioni su Freesound.</li>
        <li>Versetti della Bibbia: ${web} in inglese e ${riveduta} in italiano, entrambe di pubblico dominio.</li>
        <li>I nomi e i loghi di Discord, TikTok, Spotify e Last.fm sono dei loro proprietari.</li>
      </ul>
      <h3>Uso del gioco</h3>
      <p>Il gioco è offerto così com’è. Può cambiare, rompersi o chiudere senza preavviso, e vkeq non risponde di quello che c’è sui siti a cui rimanda. Nei limiti della legge, vkeq non è responsabile dei danni che nascono dall’uso del gioco. Per favore non attaccarlo e non provare a romperlo.</p>
      <h3>Legge</h3>
      <p>Vale la legge italiana. Se vivi altrove, conservi le tutele che la legge del tuo Paese dà ai consumatori.</p>`,
    cookies: `
      <p>Questo gioco non ha cookie e non ti segue in giro. Se vuoi, usa la memoria del tuo browser (“local storage”) per tre piccole cose:</p>
      <ul>
        <li><code>vkeq-lang</code> la lingua che hai scelto</li>
        <li><code>vkeq-audio</code> se musica ed effetti sono accesi</li>
        <li><code>vkeq-quests</code> le quest che hai finito e quello che hai trovato lungo la strada</li>
      </ul>
      <p>Se rifiuti, non si salva nessuna delle tre. In entrambi i casi il browser tiene la tua risposta (<code>vkeq-cookies</code>), per non chiedertelo a ogni visita. Tutto resta sul tuo dispositivo finché non lo cancelli, e nessun altro può leggerlo.</p>
      ${answer('Accetta', 'Rifiuta')}`,
    contacts: `
      <p>Il modo più rapido per raggiungere vkeq è un messaggio su ${discord} o ${tiktok}.</p>
      <p>Per le richieste sui tuoi dati, l’indirizzo è nella sezione <a href="#privacy">Privacy</a>.</p>
      <p>Se pensi che qualcosa qui violi un tuo diritto, scrivi prima: verrà guardato e, se serve, tolto.</p>`,
    choice: { yes: 'Hai accettato: lingua, audio e trofei vengono ricordati.', no: 'Hai rifiutato: non viene ricordato niente.', none: 'Non hai ancora risposto: non viene ricordato niente.' },
  },
};
