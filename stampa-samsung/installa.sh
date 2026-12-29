# Prepara il Samsung per stampare i buoni (Termux). Si puo' rilanciare: aggiorna e non fa doppioni.
set -e
mkdir -p "$HOME/nd"
curl -fsSL https://tigrener.github.io/nd-gestionale/stampa-samsung/ponte.py -o "$HOME/nd/ponte.nuovo"
python -m py_compile "$HOME/nd/ponte.nuovo"
mv "$HOME/nd/ponte.nuovo" "$HOME/nd/ponte.py"
touch "$HOME/.bashrc"
# ogni volta che si apre Termux la stampa parte da sola
grep -q "nd/ponte.py" "$HOME/.bashrc" || echo 'command -v termux-wake-lock >/dev/null && termux-wake-lock; python "$HOME/nd/ponte.py"' >> "$HOME/.bashrc"
echo "FATTO. Chiudi Termux (scrivi exit e premi Invio) e riaprilo: deve comparire STAMPA DEI BUONI ACCESA."
