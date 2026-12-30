# Avvisi ai clienti: email + notifiche

Una sola schermata: **c/admin.html → 📣 Avvisi ai clienti**. Scrivi titolo e messaggio, guardi l'anteprima, premi **Invia**: partono email e notifiche insieme. Costo: 0 €.

## Come funziona
- **Chi riceve**: solo chi ha accettato (email e notifiche sono due scelte separate). Finché è accesa la **modalità prova** arriva tutto solo all'email scritta nelle impostazioni.
- **Email**: le spedisce lo script `backend/avvisi.gs` dalla Gmail di chi lo installa. Limite di Google per le Gmail normali: circa 100 destinatari al giorno. Se finisce, il giorno dopo si tocca "Continua l'invio": nessuno riceve due volte.
- **Notifiche**: su Android basta un tocco. Su iPhone (iOS 16.4 o più recente) il cliente deve prima aggiungere la pagina alla schermata Home; la pagina glielo spiega.
- **Regalo**: è il coupon `benvenuto`, solo per chi attiva le **notifiche** sul telefono (chi accetta solo le email non lo vede e l'iPad lo rifiuta). Vale una volta per conto (non per persona: chi usa un'altra email può riprovarci). Con un buono collegato vale subito, senza buono dal giorno dopo l'iscrizione.
- **Chi si toglie** dal link nell'email viene escluso subito; il profilo si aggiorna quando si apre la schermata degli avvisi.

## Ordine di attivazione (ogni passo aspetta il precedente)
1. **Regole**: console Firebase → Firestore → Regole: incollare `firebase/firestore.rules` con l'UID dell'operatore al posto di `__OPERATORE_UID__`, poi Pubblica. Le pagine vecchie continuano a funzionare con le regole nuove.
2. **Script**: https://script.google.com → Nuovo progetto → incollare `backend/avvisi.gs` → Esegui il deployment → **App web**, "Esegui come: **me**", "Chi ha accesso: **chiunque**" → autorizzare → copiare l'indirizzo che finisce con `/exec`. "Chiunque" serve per ricevere le richieste: lo script risponde solo a chi è entrato come operatore.
3. **Pubblicare l'app** (solo con l'ok del proprietario, skill `release-sicura`).
4. **Impostazioni** nella schermata degli avvisi: indirizzo dello script + email per le prove. La modalità prova resta accesa.
5. **Prova vera** su un Android e un iPhone, poi accendere il regalo, poi spegnere la modalità prova.

## Dove stanno i dati (Firestore)
`privato/avvisi` chiave privata e impostazioni (solo operatore) · `impostazioni/avvisi` chiave pubblica e testo del regalo · `dispositivi` telefoni · `invii` registro · `consensi` cambi appena fatti, l'iPad li legge entro 2 minuti (o subito, quando si scansiona il coupon) e li toglie.

## Passaggio alla Gmail della giostra
Installare lo stesso script da quella Gmail e cambiare l'indirizzo nelle impostazioni. Nella nuova Gmail: Impostazioni → Inoltro → verso la casella personale, così se ne controlla una sola.

## Nota tecnica
Su iPhone l'icona sulla Home non vede l'accesso fatto in Safari: per 10 minuti la pagina tiene un cookie (`nd_passa`, solo cartella `/c/`, solo https) che l'icona legge e cancella. Se non funziona, il cliente incolla il link dell'email.
