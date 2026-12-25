# Tijdperkoorlog 1v1

Lokale versie van het spel, met online 1v1 via je eigen wifi. Tegen de computer spelen kan ook.

## Wat je nodig hebt

- **Node.js 26 of nieuwer**: download het op [nodejs.org](https://nodejs.org) (de LTS-versie). Gebruik je nvm? Dan is `nvm install` in deze map genoeg.

## Starten

- **Mac**: dubbelklik op `start.command`. Zegt de Mac dat hij het niet mag openen? Klik dan met rechts op het bestand en kies *Open*.
- **Windows**: dubbelklik op `start.bat`.
- **Terminal**: `node server.js` of `npm start` in deze map.

De plaatjes en geluiden zitten in dit project (map `assets/`), dus er wordt niets gedownload. Na het starten zie je in het venster iets als:

```
Op deze computer:      http://localhost:8000
Voor je huisgenoot:    http://192.168.1.23:8000   (zelfde wifi)
```

Open het eerste adres in je browser. Het spel start meteen.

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
- Aanvallen loont een beetje: een dode op de helft van de tegenstander levert 1,4× goud en XP op, een dode op je eigen helft 0,85×. Bewust mild, zodat wie achterstaat nog kan terugkomen.
- Special: 1,25× zo lang wachten tot je hem weer kunt gebruiken.

## Regels: 1v1 + school (experimenteel)

Derde keuze in het hoofdmenu. Dit is de 1v1-balans met een school, onderzoek, barbaren en militie:

- **Start:** je begint met 400 goud. De school kost 250 (stijgt per generatie minder hard dan eenheden), dus je kunt meteen bouwen en houdt geld over om een overval af te slaan.
- **Bouwtijd:** de school wordt 35 seconden gebouwd. Staan er vijanden vlak bij je basis (laatste 20% van het veld), dan ligt de bouw stil.
- **Onderzoek:** per type eenheid aanval (meer schade) of verdediging (meer levens), elk maximaal 3 niveaus. De bonus schaalt mee met de prijs: melee +6%, range +8%, tank +9% per niveau. Onderzoek kost XP. De school gaat tot niveau 4; elk volgend niveau kost 2,5 keer zoveel als het vorige. Elk schoolniveau geeft meer XP per seconde en 1 extra onderzoek per generatie (niveau 1 geeft er 2). Onderzochte eenheden kosten 10% meer goud per niveau (minstens 1 goud). De school kun je ook verkopen (helft van de laatste prijs terug, onderzoek blijft).
- **Barbaren:** heb je geen enkele eenheid in het veld, dan telt linksboven een balk 7 seconden af. Staat er dan nog steeds niets, dan verschijnen er 2 grijze melee-eenheden van jouw generatie vlak voor je basis. Het zijn gewone eenheden die je moet verslaan met je eigen eenheden; torens schieten niet op ze en ze leveren geen goud op. Zodra je een eenheid in het veld hebt, begint de klok opnieuw.
- **Militie:** heb je te weinig goud voor de goedkoopste eenheid, dan wordt de klok groen ("Militie helpt over …s") in plaats van grijs. Loopt hij af, dan krijg je 2 gratis melee-eenheden bij je basis, herkenbaar aan hun bruine kleur en het label "Militie". Of het militie of barbaren wordt, ligt vast zodra de klok begint. Er komt pas een nieuwe groep barbaren als de vorige verslagen is.
- **Werkplaats:** vanaf schoolniveau 3 kun je in het onderzoeksmenu een werkplaats kopen (2 niveaus). Elk niveau leidt eenheden 50% sneller op en maakt de rij 2 plekken langer. Zo levert een goudoverschot laat in het spel nog iets op. De prijs schaalt mee met de generatie en verdubbelt per niveau.
- **Range:** doet in deze regelset 10% minder schade.
- **Schoolpaneel:** onder de special, met de prijs van het volgende niveau. Het onderzoek van elke speler staat bij zijn basis, onder de levens.

**Tegen de computer:** bij beide 1v1-regelsets speelt de computer met dezelfde bot als in het balanslab, inclusief special en akkers. Per potje kiest hij een strategie uit de optimale mix; welke dat is, zie je in het pauzemenu.

## Bediening

- Muis tegen de linker- of rechterrand (onderste deel van het scherm), pijltjestoetsen of scrollwiel: camera bewegen.
- `M`: geluid aan of uit.
- `Esc` of de knop rechtsonder: menu met *Verder spelen* en *Naar hoofdmenu*.
- De muziek in het hoofdmenu komt uit `music/theme.mp3`. Vervang dat bestand om een ander nummer te gebruiken.

## Aanpassen

De broncode staat in `src/`. Na een wijziging: `python3 src/build.py` maakt `index.html` opnieuw. Een andere poort kies je met `PORT=9000 node server.js` (Windows: `set PORT=9000 && node server.js`).

## Over de plaatjes

De plaatjes en geluiden komen uit de remake [apiotrowski255/age-of-war](https://github.com/apiotrowski255/age-of-war), die ze uit het originele Flash-spel heeft gehaald. De muziek is *Glorious Morning* van Waterflame. In `assets/pack/` staan de sprites als kant-en-klare WebP-atlassen (halve grootte, bijgesneden) en in `assets/audio/` de geluiden. Alleen wat het spel gebruikt zit erin. De spelregels zijn nagebouwd uit diezelfde remake.
