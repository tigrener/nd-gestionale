# Stampa a un tocco dal Samsung

Il gestionale si usa in **Chrome sul Samsung** accanto alla stampante. Il buono passa a un programmino in **Termux** sullo stesso Samsung, che lo manda alla Brother QL-810W via Wi-Fi. Gratis, funziona anche senza Internet. L'iPad continua a stampare come prima.

## Preparare il Samsung (una volta sola)
1. **Termux** dal Play Store. Aprirlo e incollare: `yes | pkg install python`, poi Invio.
2. Incollare: `curl -fsSL https://tigrener.github.io/nd-gestionale/stampa-samsung/installa.sh | bash`, poi Invio.
3. Scrivere `exit`, Invio, e riaprire Termux: deve comparire **STAMPA DEI BUONI ACCESA**.
4. Impostazioni del Samsung → App → Termux → Batteria → **Senza restrizioni** (altrimenti il Samsung lo chiude).
5. In Chrome, nel gestionale: **Impostazioni → Stampa senza altri tocchi → Prova e accendi**. Se Chrome chiede un permesso: **Consenti**.

## Ogni giorno
Aprire **Termux** una volta, poi il gestionale in Chrome. Se il Samsung si riavvia, riaprire Termux.

## Se non stampa
- "Termux non risponde": aprire Termux. "Non trovo la stampante": accenderla e controllare il Wi-Fi.
- Se il buono non parte si apre la stampa normale. Se compare "Guarda la stampante", controllare prima se il buono è uscito.
- "Buono mandato" vuol dire arrivato alla stampante: carta finita o coperchio aperto si vedono solo sulla stampante.

## Passaggio dall'iPad al Samsung
**Un solo apparecchio alla volta** emette e incassa i buoni ed è collegato a "Clienti online". Prima di cambiare: copia dei dati dall'iPad, ripristino sul Samsung, scollegare l'iPad, collegare il Samsung.
