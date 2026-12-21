# Night and Day Claudi — Gestionale: riepilogo completo (21/12/2026)

> Documento pensato per essere letto da un'altra IA (o da una persona) che non ha seguito il lavoro. Non contiene password, codici o dati personali.

## 1. Chi, cosa, perché
- **Attività:** "Night and Day Claudi", attrazione itinerante di giochi a premi (fonte di reddito principale della famiglia). Gestione: il proprietario (principiante in informatica) con la famiglia. Zona di riferimento: Novara.
- **Richiesta originale:** un gestionale professionale per **punti dei clienti, buoni con QR, catalogo premi e inventario**, usato soprattutto su **un iPad fisso in giostra**, che **funzioni anche senza Internet**, a **costo aggiuntivo 0 €**, modulare, con fidelizzazione opzionale (GDPR), sicurezza e backup.
- **Regole di business già fissate:** 1.000 punti = 1 € ma **mai mostrare prezzi/euro** (il catalogo ha solo punti); le "fish gialle / buoni omaggio" (1 = 5 € spesi) sono un contatore **interno**, mai visibili ai clienti; ogni "giocata" è un **riquadro** indipendente con il suo buono; il buono si incassa **una sola volta**.
- **Come si lavora:** il proprietario parla italiano semplice, un passo alla volta, sempre dal suo computer con Claude Code; foto/screenshot per le verifiche. Pubblicare in produzione richiede la sua conferma esplicita.

## 2. Architettura (in breve)
- **App del gestionale:** PWA in JavaScript puro (nessuna dipendenza di esecuzione, nessun CDN), dati in **IndexedDB**, **service worker** per l'uso offline, PIN con PBKDF2, ruoli (amministratore/operatori). Pubblicata su **GitHub Pages** (repo pubblico `tigrener/nd-gestionale`; ramo `main` = produzione; un push su main pubblica subito).
- **Concorrenza tra finestre:** ogni scrittura controlla una revisione dei dati (controllo ottimistico), quindi un buono non si incassa due volte nemmeno con due schede aperte. Provato anche con 9.000 operazioni casuali.
- **Backup:** copie automatiche sull'iPad (ultime 30), backup su **Google Drive** tramite un Apps Script, file di backup manuale, recupero del PIN con codice di recupero.
- **Fidelizzazione (conto cliente online):** progetto **Firebase gratuito (Spark)**: Authentication con link via email (senza password) + Firestore, solo via REST (nessun SDK). **Solo l'iPad scrive** punti/buoni/catalogo/usi dei coupon online; il cliente può scrivere solo il proprio profilo/consensi, la richiesta di collegare un buono e la richiesta di cancellazione. L'online è uno **specchio in sola lettura**: l'iPad resta l'autorità e funziona uguale senza rete.
- **Regole di sicurezza** (`firebase/firestore.rules`) provate con l'**emulatore Firestore**: 56 controlli (es. il cliente non può cambiare punti, buoni o coupon, né leggere conti altrui).

## 3. Cosa è stato fatto (e provato)
| Area | Stato |
|---|---|
| Punti, riquadri indipendenti, saldo, storico di ogni operazione | ✅ fatto e provato |
| Buoni premio con QR, convalida atomica una sola volta, annullo con motivo | ✅ |
| Scansione QR con la fotocamera (jsQR) | ✅ provata anche su **iPad vero** |
| Tagliandino orizzontale per stampa normale/PDF (logo, punti in lettere, QR, invito a iscriversi) | ✅ (stampante termica non ancora) |
| Catalogo premi (solo punti), foto, filtri, bozza di 37 premi dai video della giostra | ✅ (premi veri da inserire) |
| Inventario: carico/scarico/reso/correzione, consegna che scala da sola, scorte basse | ✅ |
| Offline reale (server spento) su Chrome e Safari | ✅ |
| Aggiornamento dei dati dalla versione storica senza perdite | ✅ provato |
| Backup locali + Google Drive + avvisi | ✅ provato con Drive vero da iPhone (**non ancora collegato sull'iPad**) |
| **Fidelizzazione fase 1:** QR del buono = link, iscrizione (nome + email, 2 consensi separati), accesso con link via email, conto con punti/buoni/catalogo, cancellazione del conto | ✅ provata **dal vivo** con servizi veri |
| **Fidelizzazione fase 2: coupon** (titolo, testo, date, un uso per cliente): creazione da pagina di gestione (computer o iPad), QR nel conto del cliente, scansione e uso sull'iPad (anche offline), "Già usato" sul conto | ✅ provata **dal vivo su iPad vero** |
| Sicurezza/qualità: ESLint, audit automatico (segreti, euro/fish mai ai clienti, permessi, offline), axe-core (accessibilità), prove su Chrome + Safari/WebKit | ✅ 173 prove di logica + 56 regole + ~20 prove nel browser, tutte verdi |
| 6 "skill" di controllo per Claude Code (audit, test offline, sicurezza buoni, backup, inventario, rilascio sicuro) | ✅ |

Difetti reali trovati e corretti lungo il percorso (esempi): incasso doppio con due finestre; pagina bianca dopo un aggiornamento bloccato da una scheda vecchia; "Load failed" su rete mobile (ora 3 tentativi); service worker che teneva in cache anche le risposte di Firebase; accesso salvato di un utente cancellato che lasciava la pagina senza pulsanti.

## 4. Cosa MANCA (in ordine di importanza)
1. **Backup su Drive sull'iPad:** sull'iPad vero oggi c'è scritto "Ultimo backup al sicuro in un file: mai". Va inserito indirizzo del servizio + codice segreto (dall'iPhone/Note, mai in chat) prima di usare dati veri.
2. **Premi veri:** inserire punti e quantità (partendo dalla bozza dei 37 premi), foto definitive; poi ricontrollare il catalogo mostrato ai clienti (oggi senza foto).
3. **Informativa privacy / GDPR:** la bozza è in `c/privacy.html` (titolare Night and Day Claudi, zona Novara); **va fatta verificare da un consulente** (nome o ragione sociale, eventuale P. IVA) **prima** di dare i QR ai clienti veri.
4. **Prova con un telefono cliente vero** (fotocamera nativa su QR del buono, Android compreso); finora provato con computer + iPhone/iPad.
5. **Stampante termica:** da scegliere insieme (oggi stampa normale/PDF).
6. **Utenti della famiglia:** creare gli operatori (ognuno sceglie il proprio PIN); verificare l'uso da più dispositivi (oggi un iPad fisso; uso da telefono = estensione futura).
7. **Fase 3 – email di offerte** ai clienti che hanno dato il consenso (servizio gratuito tipo Brevo, link di disiscrizione, gestione dei ritiri); oggi non iniziata.
8. **Piccole migliorie:** email di accesso in italiano ma con mittente/nome tecnico ("nd-fidelizzazione") e data in inglese (limiti gratuiti di Firebase); foto nei coupon; pulizie estetiche.
9. **Igiene della sicurezza personale:** il proprietario ha un adesivo con dati SPID sul computer visibile nelle foto → toglierlo e cambiare la password; tenere password dell'operatore e codice di recupero in un posto sicuro (mai in chat).

## 5. Rischi e punti di attenzione
- **Un solo iPad:** se si rompe/si perde, i dati veri esistono solo nei backup → completare il punto 1.
- **Quota gratuita Firebase** (50.000 letture e 20.000 scritture al giorno): sufficiente per centinaia di clienti; se superata, la parte online si ferma fino al giorno dopo (nessun costo), il gestionale continua.
- **Dipendenza dal consulente** per la privacy; nessuna consulenza legale è stata fatta.
- **Non provato:** stampante termica, Android, molti clienti reali contemporanei, uso prolungato in giostra.

## 6. Come ripartire (per chi continua)
- Codice: `github.com/tigrener/nd-gestionale` (pubblico: nessun segreto, email personali o dati clienti). Lavorare su rami; **main = produzione** (conferma del proprietario).
- Comandi: `node scripts/run-all.mjs` (tutte le prove), `node scripts/audit.mjs`, `node scripts/regole.mjs` (emulatore), `node scripts/release-check.mjs`. Dettagli in `CLAUDE.md`, `docs/STATO.md`, `docs/FIDELIZZAZIONE.md`, `docs/BACKUP.md`.
- Documenti di progetto: `docs/superpowers/specs/2026-12-21-fidelizzazione-design.md` e i piani in `docs/superpowers/plans/`.
- Copie di sicurezza della produzione: rami `backup-prima-*` (non cancellarli).
