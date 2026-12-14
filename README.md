# Tijdperkoorlog 1v1

Lokale versie van het spel, met online 1v1 via je eigen wifi. Tegen de computer spelen kan ook.

## Wat je nodig hebt

- **Node.js 18 of nieuwer**: download het op [nodejs.org](https://nodejs.org) (de LTS-versie).
- **Git** is handig maar niet verplicht.

## Starten

- **Mac**: dubbelklik op `start.command`. Zegt de Mac dat hij het niet mag openen? Klik dan met rechts op het bestand en kies *Open*.
- **Windows**: dubbelklik op `start.bat`.
- **Terminal**: `node server.js` of `npm start` in deze map.

Bij de **eerste start** haalt de server de plaatjes en geluiden op uit de GitHub-repo [apiotrowski255/age-of-war](https://github.com/apiotrowski255/age-of-war). Dat is ongeveer 130 MB. Ze komen in de map `age-of-war/` naast dit bestand.

Daarna zie je in het venster iets als:

```
Op deze computer:      http://localhost:8000
Voor je huisgenoot:    http://192.168.1.23:8000   (zelfde wifi)
```

Open het eerste adres in je browser. De eerste keer laadt de browser de plaatjes in, wat ongeveer een minuut duurt. Daarna start het spel meteen.

## 1v1 met je huisgenoot

1. Laat de server draaien.
2. Jij opent `http://localhost:8000` en klikt op **Host online potje**. Je krijgt een code.
3. Je huisgenoot opent het tweede adres (met je IP-adres) op een laptop in hetzelfde wifi-netwerk. Hij vult de code in bij **Doe mee**.

Vraagt je Mac of Windows of Node verbindingen mag ontvangen? Kies *Toestaan*, anders kan je huisgenoot er niet bij. Het spel draait op de laptop van de host, dus laat dat tabblad open.

## Regels: Origineel of 1v1-balans

In het hoofdmenu kies je de regels. De host bepaalt welke regels gelden in een online potje. **1v1-balans** is doorgerekend met duizenden gesimuleerde potjes en eenheid-duels, met de nadruk op spelplezier:

- Steen-papier-schaar: melee doet 1,5× schade aan range, range 1,5× aan de tank, de tank 1,5× aan melee.
- Geen extra bonus voor combinaties. Melee voorop met range erachter is in de meeste generaties vanzelf sterker dan één type alleen.
- Levens en schade zijn per eenheid en per generatie bijgesteld, zodat elk type een rol heeft. Voorbeeld: de ridder-tank doet nu 40% minder schade, de dino 40% meer.
- Generatie 1 gaat sneller: 250 startgeld, 30% meer goud voor doden, eenheden lopen 15% sneller en trainen 30% sneller.
- Special: de meteorenregen doet de helft van de schade, de pijlenregen 70%.
- Torens: 1,5× zo duur, maar met de originele schade.
- Aanvallen loont een beetje: een dode op de helft van de tegenstander levert 1,4× goud en XP op, een dode op je eigen helft 0,85×. Bewust mild, zodat wie achterstaat nog kan terugkomen. De vlag in het midden markeert de helften.
- Special: 1,25× zo lang wachten tot je hem weer kunt gebruiken.
- **Capture the flag** (optie in het menu, experimenteel): de eerste eenheid die de vlag raakt neemt hem mee. Sneuvelt die, dan valt de vlag daar neer. Jouw land loopt tot de vlag, en land levert een klein beetje goud per seconde op.

## Bediening

- Muis tegen de linker- of rechterrand (onderste deel van het scherm), pijltjestoetsen of scrollwiel: camera bewegen.
- `M`: geluid aan of uit.
- `Esc` of de knop rechtsonder: menu met *Verder spelen* en *Naar hoofdmenu*.
- De muziek in het hoofdmenu komt uit `music/theme.mp3`. Vervang dat bestand om een ander nummer te gebruiken.

## Aanpassen

De broncode staat in `src/`. Na een wijziging: `python3 src/build.py` maakt `index.html` opnieuw. Een andere poort kies je met `PORT=9000 node server.js` (Windows: `set PORT=9000 && node server.js`).

## Over de plaatjes

De plaatjes en geluiden zitten niet in dit project. Ze worden bij de eerste start opgehaald uit de openbare repo van de maker van de remake. De spelregels zijn nagebouwd uit diezelfde remake.

## Balanslab (tools/balans)

De spelregels in `src/sim.js` draaien ook zonder browser, zodat je balansvarianten kunt doorrekenen met bots.

```bash
cd tools/balans
node -e "const {play}=require('./bots.js');console.log(play('push','wait'))"     # één potje
BOTSET=range,tank,mix,hybrid,counter,turtle,wait,push NOISE=1 PARAMS='{"atkRew":1.4,"defRew":0.85}' ./runrr.sh 6 uit.json
python3 fsumm.py uit.json     # winkansen, terugkomkans, spreiding van de duur, rendement van torens, enz.
```

- `harness.js` laadt `src/sim.js` en `src/manifest.json`.
- `bots.js` bevat de botstijlen: rush, range, tank, mix, hybrid, counter, turtle, wait en push.
- `levers.js` vertaalt `PARAMS` naar regelknoppen (`BAL` in `sim.js`).
- `duel.js` zet eenheden met hetzelfde goudbudget tegen elkaar op het veld.

`tools/godot` bevat de scripts die `src/manifest.json` uit de scènes van de Godot-remake halen.
