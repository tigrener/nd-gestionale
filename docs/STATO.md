# Stato — Night and Day Claudi Gestionale
Ultimo aggiornamento: 21/12/2026

## Fatto e PROVATO (in browser con formato iPad, non su iPad vero)
- Punti, riquadri (una giocata = un riquadro, restano separati), buoni premio, convalida atomica, PIN e ruoli, storico, backup/ripristino, funzionamento senza internet.
- Buoni omaggio (le "fish gialle", 1 = 5 € spesi): dato INTERNO per giocata. Sul buono del cliente non compaiono mai (test automatico). Spesa del cliente visibile solo all'amministratore.
- QR Code sul buono (schermo + stampa) e scansione con la fotocamera: mostra punti e buoni omaggio, poi "Convalida". Provata con fotocamera simulata sul QR vero.
- Nessun valore in euro mostrato in nessuna schermata. Il catalogo avrà solo punti.
- Librerie (copiate nel progetto, funzionano offline): jsQR (Apache-2.0), qrcode-generator (MIT).

- Catalogo premi (SOLO punti, nessun euro): foto dall'iPad (ridotte a 900 px), ricerca immediata, fasce di punti, filtri disponibili/ultimi pezzi/esauriti/archiviati, scheda premio. Parte VUOTO: i premi veri vanno inseriti (o caricati dal video della giostra).
- Inventario collegato: carico, scarico, reso, correzione (motivo obbligatorio), consegna che scala da sola (atomica, mai sotto zero), scorte basse, storico movimenti. Dopo la convalida di un buono: "Consegna premi" con totale punti consegnati contro il valore del buono (avviso se lo supera, non blocca).
- Solo l'amministratore crea/modifica premi e movimenti di magazzino; gli operatori consegnano.
- Velocità provata: 150 premi con foto, ricerca in ~30 ms, apertura catalogo ~110 ms, anche senza internet.

- Codice di recupero (16 caratteri) mostrato una volta alla creazione dell'amministratore: serve per il PIN dimenticato (poi ne arriva uno nuovo). Gli altri utenti si creano SENZA PIN e lo scelgono al primo accesso.
- Clienti modificabili e archiviabili (solo senza punti aperti).
- Backup automatici: copie sull'iPad + Google Drive (docs/BACKUP.md) + avviso rosso. Provati con un finto Drive.
- Pubblicazione: GitHub Pages da questo repository (workflow in .github), indirizzo https://tigrener.github.io/nd-gestionale/ — si aggiorna da solo a ogni push.
- Difetti trovati e corretti dalle prove: azioni senza risultato che non aggiornavano lo schermo; file di backup scelto che andava perso se la pagina si ricaricava.

- Catalogo: importazione di un elenco scritto ("nome; punti; pezzi; categoria") e CATALOGO PRONTO di 51 premi con foto e punti (c/premi/: lista.json + foto .webp; pulsante "Carica i 51 premi", oppure "Aggiungi i premi nuovi" per chi ne ha già una parte). I premi caricati così sono "pezzi da contare": si consegnano lo stesso, non fanno allarme scorte, si contano con "Conta" nell'Inventario. I clienti vedono foto, nome, punti e un avviso (chiedere in cassa), MAI i pezzi o "esaurito". Una foto cambiata a mano va online in piccolo (campo "mini"). data/bozza/ resta solo per l'assistente premi.
- Da confermare dai video (non importati): valigetta con un oggetto nero a forma di pistola, Girmi, macchina del ghiaccio, aspirapolvere Eureka.

- Guida per la famiglia dentro l'app (❓ Guida). "Azzera i dati di prova" (solo admin, parola AZZERA + PIN, scarica prima una copia). "Ho già un backup: ripristina" dalla schermata di benvenuto (cambio iPad).
- Idea da decidere: uso su più telefoni (iPhone/Android) con dati condivisi → richiede un archivio online condiviso (non c'è: oggi ogni dispositivo ha i suoi dati).

## Test
- `node --test tests/core.test.mjs` (45 test) · con server su :8765: `node tests/e2e.mjs` e `node tests/scan.mjs` · `node tests/catalogo.mjs` · `tests/backup-e2e.mjs` · `tests/accessi.mjs` · `tests/azioni.mjs` · `tests/bozza.mjs` · `tests/azzera.mjs`.

## Da fare
- Provare su iPad vero (fotocamera, installazione sulla Home, stampa).
- Grafica del buono stampato come quello giallo cartaceo (serve il file del logo) + stampante termica (da scegliere insieme).
- Caricare i premi veri (dal video della giostra) e i loro punti.
- Pubblicazione (GitHub Pages, serve un nuovo repository; l'app deve stare su HTTPS per usare la fotocamera).


## Modalità autonoma (ramo `autonomo-dev`, NON ancora in produzione)
- Copia di sicurezza della produzione: ramo `backup-pre-modalita-autonoma` (c93f005).
- **Difetto corretto**: con due finestre aperte (Safari + icona Home) un buono si poteva incassare due volte, i punti si potevano perdere e l'ultimo pezzo consegnare due volte. Ora ogni scrittura controlla la revisione dei dati (IndexedDB v3, tabella `meta`) e rilegge se un'altra finestra ha scritto. Provato: 5 prove nel browser, prove di concorrenza, 9.000 operazioni casuali.
- Aggiornamento dei dati: provato partendo dalla versione in produzione (archivio v2 → v3) senza perdere nulla.
- Service worker: chiede sempre al server se i file sono cambiati (gli aggiornamenti si vedono subito).
- Email sul buono: non più scritta nel codice pubblico, si imposta in Impostazioni.
- Accessibilità: etichette collegate ai campi (axe-core: 0 problemi su 14 schermate).
- Strumenti: ESLint, axe-core, WebKit; audit, invarianti, backup-check, release-check; 6 skill. Vedi `docs/STRUMENTI.md`.
- Prove: logica, fuzz, audit, strumenti, skill + 11 prove nel browser su Chrome e su Safari/WebKit.
- Per pubblicare serve la conferma del proprietario (skill `release-sicura`). Prima di pubblicare: nuova copia di sicurezza della produzione e aumento versione cache (già `nd-gest-v13`).


## Fidelizzazione — fase 1 (ramo `fidelizzazione-design`, NON in produzione)
Progetto: `docs/superpowers/specs/2026-12-21-fidelizzazione-design.md` · piano: `docs/superpowers/plans/2026-12-21-fidelizzazione-fase1.md` · guida per attivare il servizio: `docs/FIDELIZZAZIONE.md`.

**Costruito e PROVATO (con un finto servizio online, Chrome e Safari/WebKit del computer):**
- QR del buono = link alla pagina cliente (`c/#b=CODICE`); i vecchi buoni con il solo codice funzionano ancora; invito a iscriversi sul tagliandino.
- Pagina cliente `c/`: buono (punti, stato), iscrizione (nome + email, consenso conto obbligatorio, consenso offerte facoltativo NON preselezionato), accesso con link via email, conto (punti, buoni, catalogo, "ultimo aggiornamento"), uscita, cancellazione del conto. Provata a 360 px con axe-core.
- Schermata iPad "🌐 Clienti online" (solo admin): collegamento, sincronizzazione, elenco iscritti, "Rimuovi". Credenziali solo sul dispositivo (mai nei backup). Con il servizio spento o lento il gestionale lavora normalmente (convalida in pochi ms).
- Regole di sicurezza `firebase/firestore.rules` provate con l'emulatore Firestore: **41 controlli** (il cliente non può scrivere punti/buoni/catalogo, né leggere conti altrui). `node scripts/regole.mjs`.
- Difetto trovato e corretto: il service worker intercettava anche i servizi esterni (Firebase) e ne teneva copie → ora gestisce solo le pagine dell'app.

**NON provato / da fare prima del lancio:**
- Nessun progetto Firebase vero ancora creato (serve Riccardo: `docs/FIDELIZZAZIONE.md`), quindi: invio reale dell'email di accesso, link aperto da un telefono vero, quota gratuita reale NON provati.
- iPad e telefoni veri NON provati. Informativa privacy `c/privacy.html` è una BOZZA da far verificare.
- Fase 2 (coupon) e fase 3 (email di offerte) non iniziate. Foto del catalogo per i clienti: non incluse in fase 1.

## Fidelizzazione — PUBBLICATA e provata dal vivo (21/12/2026)
- In produzione (ramo main). Progetto Firebase `nd-fidelizzazione` creato da Riccardo (piano Spark gratuito, eur3), regole pubblicate e provate dall'esterno (lettura di un buono sì; elenchi, conti, catalogo e scritture no).
- **Prova completa riuscita con servizi veri**: buono emesso sull'iPhone → QR/link → pagina cliente (5.000 punti) → iscrizione → email di accesso → conto → l'iPhone collega il conto → il computer mostra 0 punti + buono Valido da 5.000.
- Non ancora provati: iPad vero, Android, cancellazione del conto dal vivo, quota gratuita reale.
- Da fare: email di accesso in italiano (Firebase > Authentication > Modelli); pulizia dei dati di prova (Rimuovi iscritto "Prova Riccardo", "Azzera i dati di prova" sull'iPhone); informativa privacy da far verificare; fase 2 coupon; fase 3 email di offerte.
- Copie di sicurezza: rami `backup-prima-fidelizzazione`, `backup-prima-iscrizione-facile`.

## Pulizia dopo le prove (21/12/2026)
- iPhone azzerato ("Azzera i dati di prova"); servizio online ripulito: Firestore vuoto, rimosso l'utente cliente di prova. Resta in Firebase solo l'utente operatore `ipad@esempio.test` (UID usato nelle regole).
- Pubblicata anche la correzione "punti da inserire" per le bozze nell'inventario (cache nd-gest-v19).
- Prossimi passi: iPad vero, premi veri, informativa privacy verificata da un consulente, fase 2 (coupon).

## Fase 2 — Coupon (costruita su ramo `coupon-fase2`, NON ancora in produzione)
- Coupon: titolo, testo, date, un uso per cliente. Creati dalla pagina `c/admin.html` (computer e iPad, con le credenziali dell'operatore). Visibili solo agli iscritti con consenso alle offerte (che il cliente può attivare/ritirare dal suo conto; l'iPad lo viene a sapere entro 30 minuti o con "Sincronizza ora").
- iPad: scansione del QR del coupon (valido/non valido con motivo, nome del cliente), uso atomico una sola volta, anche senza Internet; l'uso arriva online da solo.
- Provato: logica (concorrenza tra finestre), sincronizzazione, scansione con fotocamera finta, pagina cliente (QR decodificato, 360 px, axe), pagina gestione, regole con emulatore (56 controlli), tutto su Chrome e Safari/WebKit.
- Prima dell'uso: ripubblicare le regole in Firebase (guida in docs/FIDELIZZAZIONE.md), poi pubblicare l'app (serve conferma). Non provato su iPad/telefoni veri.

## Prova sul campo con iPad vero (21/12/2026) — coupon e fidelizzazione
- **Provato dal vivo su iPad vero** (installato sulla Home): collegamento al servizio, buono emesso, iscrizione di un cliente dal computer con email vera, conto con buono e coupon, **fotocamera dell'iPad che legge il QR del coupon dallo schermo del computer**, "COUPON VALIDO" con nome del cliente, uso del coupon, rifiuto del secondo uso, coupon "Già usato" sul conto del cliente.
- Problemi incontrati e risolti: password dell'operatore diversa da quella scritta (rifatta, nuovo UID nelle regole, regole ripubblicate); accesso vecchio salvato nel browser dopo la cancellazione di un utente → ora la pagina cliente mostra "Esci e riprova" (da pubblicare).
- Ancora NON provato: iPhone/Android del cliente che scansionano il QR del buono con la fotocamera nativa, stampante termica, informativa privacy verificata, dati veri (premi con punti).
- Dati di prova da pulire prima dell'uso vero: cliente "Prova Riccardo", buono e coupon di prova (Rimuovi + Azzera sull'iPad, elimina coupon dalla pagina di gestione, utente cliente di prova in Firebase).

## Audit finale e potenziamento strumenti (21/12/2026, sera)
- Pubblicata la versione v23: Lighthouse, CSP, diagnostica locale. Audit finale in `docs/AUDIT-FINALE.md`; valutazione strumenti in `docs/VALUTAZIONE-STRUMENTI.md`; sicurezza in `docs/SICUREZZA-OWASP.md`.
- Sito vero: Lighthouse 100/100/100, CSP attiva, regole Firebase verificate dall'esterno (`scripts/sito-vero.mjs`).

## Restyling grafico pubblicato (21/12/2026, notte)
- Pubblicata la nuova grafica "Minimal Premium Dark / Red" (versione v24, commit 60b24c4). Dettagli in `docs/RESTYLING.md`; skill `nd-design-system`.
- Novità d'uso: schermata punti con pulsanti rapidi che si sommano, tastierino anche per i buoni gialli, etichetta gialla evidente per i buoni omaggio, icone uniformi.
- Verificato sul sito vero: archivio dati e copie offline con i nomi di sempre (nessuna perdita di dati), nessuna violazione CSP, regole Firebase intatte.
- Sito di anteprima separato: https://tigrener.github.io/nd-anteprima/ (aggiornabile con `bash scripts/pubblica-anteprima.sh`); copia di sicurezza della versione precedente: ramo `backup-prima-restyling`.

## Avvisi ai clienti (28/12/2026, v29, IN PRODUZIONE dal 28/12/2026, spenti finché non si collega lo script; copia di prima: ramo `backup-prima-avvisi`)
- Un solo "Invia" per email e notifiche sul telefono, regalo di 10 gettoni solo a chi attiva le notifiche (deciso da Riccardo), modalità prova accesa di partenza, registro degli invii, ripresa senza doppioni. Guida: `docs/AVVISI.md`.
- **Provato solo con servizi finti** (Chrome e Safari del computer): pagina di gestione, pagina cliente, script eseguito in simulazione, cifratura con l'esempio ufficiale RFC 8291.
- Regole di sicurezza provate con l'emulatore ufficiale: **76 controlli, 0 falliti** (Java 21; su Windows lanciare `node node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --only firestore --project demo-nd "node prova-regole.mjs"` dentro `firebase/`).
- Regole PUBBLICATE su Firebase il 28/12/2026 e controllate dall'esterno. Per tornare indietro: cronologia di Firebase, versione del 21/12/2026 18:15.
- **NON provato**: script Google vero, email vera, notifica su Android e iPhone veri, passaggio del conto all'icona sulla Home di un iPhone vero.

## Buoni collegati subito e stampa dal Samsung (29/12/2026)
- v30-v33 IN PRODUZIONE: nome giusto nelle email, collegamento dei buoni in pochi secondi (provato con telefoni veri). Backup su Google Drive attivo dall'iPad vero; **ripristino vero non provato**.
- v34 **non pubblicata**: stampa a un tocco dal Samsung (`src/ponte.js`, `stampa-samsung/ponte.py`, guida `docs/STAMPA-SAMSUNG.md`), spenta finché non si attiva. Etichetta di prova uscita dalla Brother vera; il giro completo gestionale → Termux → stampante è provato solo con una stampante finta. **NON provati**: permesso di Chrome su Android, Termux in sottofondo, fotocamera del Samsung.

## v38 (30/12/2026, IN PRODUZIONE)
- **Tasto Home** in ogni schermata del gestionale, accanto a "Indietro", sempre nello stesso punto e sempre visibile: un tocco e si torna all'inizio (chiesto al banco il 30/12, primo giorno con un cliente vero). Prova: `tests/casa.mjs`.
- Pagina cliente: se le notifiche sono bloccate spiega come sbloccarle e ricorda il regalo.
- Prove: Chrome tutte; Safari tutte tranne `coupon-ipad` e `migrazione` (sul PC manca un pezzo del programma di prova, su Chrome passano). **NON provato** sul Samsung vero.
- Da sistemare: su telefono la schermata Inventario scorre di lato di 12 px (c'era già).

### Nella stessa v38: pagina clienti al neon e 51 premi
- **Pagina clienti rifatta** (stile scelto dal proprietario: la giostra vera, pesche da un lato e coin pusher dall'altro). `c/catalogo.js` macchine, mensole, scheda del premio e ingresso · `c/neon.css` aspetto · `c/base.js` pezzi comuni · `c/vetrina/` foto ritagliate, sfondi e caratteri Barlow (licenza libera OFL). `c/stile.css` resta solo per `c/admin.html`.
- **Percorso**: QR del buono → ingresso con i punti e subito nome ed email → passo delle notifiche con il regalo → catalogo. Il catalogo non si vede prima dell'iscrizione. In basso la barra «Premi» / «Il mio conto»; regalo e buoni stanno nel conto, con una striscia dorata sopra i premi finché c'è qualcosa da ritirare. Toccando una notifica si apre `c/#conto`.
- **Macchine**: prima quelli che il cliente può già prendere, poi le fasce (2.500, 6.000, 9.000, 20.000, oltre); quelle vuote non si vedono. Come "prossimo premio" non si propone mai un premio per maggiorenni se ce n'è un altro.
- **7 premi nuovi** (4 telefoni Redmi/Realme, monitor LG 27, PC portatile, iPhone 17 Pro Max). Sul tablet: Catalogo premi → "Aggiungi i premi nuovi". Un premio archiviato non ritorna. Punti e aspetto approvati dal proprietario il 30/12/2026.
- **Per aggiungere un premio al catalogo pronto**: riga in `c/premi/lista.json`, foto quadrata in `c/premi/`, foto ritagliata in `c/vetrina/`, altezza in `RITAGLI` (`c/catalogo.js`), voce in `NUOVI` e numero in `PRONTI` (`src/app.js`). `tests/vetrina.mjs` controlla che le foto ci siano. Un premio aggiunto a mano dal tablet si vede lo stesso, con la sua foto in cornice.
- **NON provato**: Samsung vero, telefoni veri dei clienti, servizio online vero.

## v39 (30/12/2026): QR generico per iscriversi senza buono
- **Cartello con un QR uguale per tutti** (`c/#iscriviti`): nome, email, notifiche e si vede subito il catalogo. Chi ha già il conto entra direttamente. Dalla pagina `c/` c'è anche "Non ho un conto: iscriviti".
- **Regalo di benvenuto** (regola del proprietario): con un buono collegato vale subito; senza buono dalle 6 del mattino dopo (una serata che passa mezzanotte conta come un giorno solo). La regola vera è sul tablet (`#couponVerdict` in `src/core.js`, `dalGiornoDopo` in `src/link.js`) e usa la data d'iscrizione scritta dal servizio, non quella del telefono. La pagina del cliente dice la data e mostra il QR solo da quel momento.
- **Il tablet conosce questi clienti solo quando mostrano il coupon** (`conosci` in `src/sync.js`): legge il profilo e crea la scheda. La prima volta serve Internet. Se poi il cliente riceve un buono a nome di una scheda già esistente, il conto passa a quella e la scheda vuota si archivia.
- Nessuna regola di Firebase cambiata.
- **Limite noto**: chi inventa email diverse può prendere il regalo più volte, dal giorno dopo.
- **NON provato**: Samsung vero, telefoni veri, servizio online vero, cartello stampato.
