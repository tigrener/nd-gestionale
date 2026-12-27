# Da fare quando torna l'iPad (in sospeso dal 22/12/2026)

Ordine consigliato. Non serve la stampante per i punti 1-4.

1. **Prima di tutto, una copia**: Impostazioni → scarica il backup in un file e salvalo fuori dall'iPad.
2. **Backup su Google Drive**: segui `docs/BACKUP.md`, punto 4. Lo script esiste già (backup del 20/12 presenti su Drive): servono indirizzo e codice.
   Controlla che nella cartella "ND Gestionale - Backup" compaia un file con la data di oggi.
3. **Prova di ripristino**: scarica quel file sul PC, `node scripts/backup-check.mjs file.json`, poi ripristinalo in un browser del PC (mai sull'iPad con i dati veri).
4. **Senza internet**: modalità aereo → apri l'app dalla Home, emetti un buono di prova, convalidalo; riaccendi internet e controlla che il backup parta.
5. **Buoni QR**: leggi un buono con la fotocamera di un iPhone e di un Android.
6. **Premi e inventario**: conta i pezzi veri e confrontali con l'app.
7. **Stampante** (Brother QL-810Wc, nastro 62 mm): il 27/12/2026 provati dal vero stampa dall'iPad, lettura del QR, convalida e "già utilizzato" con il vecchio tagliandino. **Da provare** il nuovo buono a tutta etichetta (v28, PDF 62×100 mm dal pulsante "Stampa buono") e la carta non adesiva.
8. **Privacy**: far verificare `docs/PRIVACY-PER-CONSULENTE.md` prima di dare i QR ai clienti.

## Miglioramenti del backup da decidere (trovati leggendo il codice, NON applicati)
- Lo script tiene gli ultimi **60 file**, ma l'app può inviarne uno ogni 2 minuti: in una serata piena 60 copie coprono circa 2 ore.
  Proposta: tenere anche una copia al giorno per 30 giorni.
- iPhone e iPad usano la stessa cartella e lo stesso nome (data e minuto): se inviano nello stesso minuto, uno sostituisce l'altro.
  Proposta: aggiungere al nome un codice del dispositivo.
